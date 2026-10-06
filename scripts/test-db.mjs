// Runs supabase/tests/security.sql against a throwaway copy of the production schema.
//
//   npm run test:db
//
// Needs Docker. Starts the same Postgres image Supabase runs (version pinned below),
// loads supabase/schema.sql, runs the suite, and fails on any FAIL line or SQL error.
// The container is always removed afterwards.
//
// supabase/schema.sql is a snapshot. After applying a new migration, refresh it with:
//   npx supabase db dump --linked --schema public,storage -f supabase/schema.sql
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Keep in sync with the project's Postgres version (Supabase dashboard → Settings → Infrastructure).
const IMAGE = "public.ecr.aws/supabase/postgres:17.6.1.084";
const CONTAINER = `townhall-dbtest-${process.pid}`;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Lives in the auth schema, which the schema snapshot does not include.
const AUTH_SETUP = `CREATE OR REPLACE TRIGGER "on_auth_user_created" AFTER INSERT ON "auth"."users"
  FOR EACH ROW EXECUTE FUNCTION "public"."handle_new_user"();`;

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
    ["schema", ["-q", "-f", "/tmp/schema.sql"]],
    ["auth trigger", ["-q", "-c", AUTH_SETUP]],
  ]) {
    const r = psql("supabase_admin", args);
    if (r.status !== 0) throw new Error(`loading ${label} failed:\n${r.stderr}`);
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
