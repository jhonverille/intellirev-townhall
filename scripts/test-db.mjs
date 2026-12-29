// Runs supabase/tests/security.sql against a throwaway copy of the production schema.
//
//   npm run test:db
//
// Needs Docker. Starts the same Postgres image Supabase runs (version pinned below),
// loads supabase/schema.sql, applies any migration newer than that snapshot, runs the suite,
// and fails on any FAIL line or SQL error. The container is always removed afterwards.
//
// supabase/schema.sql is a snapshot. After applying a new migration, refresh it with:
//   npx supabase db dump --remote --schema public,storage -f supabase/schema.sql
// and set SNAPSHOT_VERSION below to that migration's number.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Keep in sync with the project's Postgres version (Supabase dashboard → Settings → Infrastructure).
const IMAGE = "public.ecr.aws/supabase/postgres:17.6.1.084";
// Last migration already included in supabase/schema.sql. Later ones are applied on top,
// so a migration is tested before it reaches the live project.
const SNAPSHOT_VERSION = "20261229120000";
const CONTAINER = `townhall-dbtest-${process.pid}`;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Lives in the auth schema, which the schema snapshot does not include.
const AUTH_SETUP = `CREATE OR REPLACE TRIGGER "on_auth_user_created" AFTER INSERT ON "auth"."users"
  FOR EACH ROW EXECUTE FUNCTION "public"."handle_new_user"();`;

// Supabase's Realtime service creates this publication; the image does not include it. The schema
// snapshot also leaves out which tables are in it: on live that is notifications, since 20261223180000.
const REALTIME_SETUP = `DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN CREATE PUBLICATION supabase_realtime; END IF;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  ALTER PUBLICATION supabase_realtime OWNER TO postgres;
END $$;`;

// Event triggers belong to no schema, so the snapshot has the function but not the trigger.
// Same as in 20261229120000_guard_new_tables.sql.
const NEW_TABLE_GUARD = `CREATE EVENT TRIGGER ensure_rls ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO') EXECUTE FUNCTION public.rls_auto_enable();`;

// The image grants the API roles full rights on every new table. The snapshot only lists the
// rights that exist, so without this, anything revoked on the live project would come back here.
const NO_DEFAULT_GRANTS = `ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public"
  REVOKE ALL ON TABLES FROM "anon", "authenticated", "service_role";`;

function docker(args, { allowFail = false } = {}) {
  const r = spawnSync("docker", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error(`docker not available: ${r.error.message}`);
  if (r.status !== 0 && !allowFail) {
    throw new Error(`docker ${args.slice(0, 3).join(" ")} failed:\n${r.stderr || r.stdout}`);
  }
  return r;
}

const psql = (user, extra) =>
  docker(["exec", CONTAINER, "psql", "-U", user, "-h", "localhost", "-d", "postgres", "-v", "ON_ERROR_STOP=1", ...extra], { allowFail: true });

function waitForDb() {
  // The image runs its init scripts (roles, auth schema) and restarts once, so poll for
  // auth.uid() rather than just a live socket.
  for (let i = 0; i < 90; i++) {
    const r = psql("postgres", ["-tAc", "select to_regprocedure('auth.uid()') is not null"]);
    if (r.status === 0 && r.stdout.trim() === "t") return;
    spawnSync(process.execPath, ["-e", "setTimeout(() => {}, 1000)"]);
  }
  throw new Error("database did not become ready within 90s");
}

let exitCode = 1;
try {
  console.log(`Starting ${IMAGE} ...`);
  docker(["run", "-d", "--name", CONTAINER, "-e", "POSTGRES_PASSWORD=postgres", IMAGE]);
  waitForDb();

  docker(["cp", path.join(root, "supabase", "schema.sql"), `${CONTAINER}:/tmp/schema.sql`]);
  docker(["cp", path.join(root, "supabase", "tests", "security.sql"), `${CONTAINER}:/tmp/security.sql`]);

  console.log("Loading supabase/schema.sql ...");
  for (const [label, args] of [
    ["default grants", ["-q", "-c", NO_DEFAULT_GRANTS]],
    ["schema", ["-q", "-f", "/tmp/schema.sql"]],
    ["auth trigger", ["-q", "-c", AUTH_SETUP]],
    ["realtime publication", ["-q", "-c", REALTIME_SETUP]],
  ]) {
    const r = psql("supabase_admin", args);
    if (r.status !== 0) throw new Error(`loading ${label} failed:\n${r.stderr}`);
  }
  // As postgres, its owner on live.
  const guard = psql("postgres", ["-q", "-c", NEW_TABLE_GUARD]);
  if (guard.status !== 0) throw new Error(`loading new table guard failed:\n${guard.stderr}`);

  const migrations = path.join(root, "supabase", "migrations");
  const pending = readdirSync(migrations).filter((f) => f.endsWith(".sql") && f.split("_")[0] > SNAPSHOT_VERSION).sort();
  for (const file of pending) {
    console.log(`Applying ${file} ...`);
    docker(["cp", path.join(migrations, file), `${CONTAINER}:/tmp/migration.sql`]);
    // As postgres in one transaction, the way `supabase db push` runs it.
    const m = psql("postgres", ["-q", "-1", "-f", "/tmp/migration.sql"]);
    if (m.status !== 0) throw new Error(`${file} failed:\n${m.stderr}`);
  }

  console.log("Running supabase/tests/security.sql ...\n");
  const r = psql("postgres", ["-f", "/tmp/security.sql"]);
  const lines = `${r.stdout}\n${r.stderr}`
    .split(/\r?\n/)
    .map((l) => l.replace(/^psql:\S+ NOTICE:\s+/, "").trim())
    .filter((l) => /^(PASS|FAIL)\b/.test(l));
  lines.forEach((l) => console.log(l));

  const failed = lines.filter((l) => l.startsWith("FAIL"));
  const passed = lines.length - failed.length;
  if (r.status !== 0) {
    console.error(`\nSQL error while running the suite:\n${r.stderr}`);
  } else if (failed.length > 0 || passed === 0) {
    console.error(`\n${failed.length} failed, ${passed} passed`);
  } else {
    console.log(`\nAll ${passed} checks passed`);
    exitCode = 0;
  }
} catch (err) {
  console.error(err.message);
} finally {
  docker(["rm", "-f", CONTAINER], { allowFail: true });
}
process.exit(exitCode);
