import { defineConfig, devices } from "@playwright/test";

// Smoke tests against a production build. `npm run test:e2e` builds first,
// then this config serves the built files on a port that won't clash with `next dev`.
const PORT = 3123;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `node scripts/serve-out.mjs ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    // Never reuse a server already on this port: it could be serving an old build,
    // which would make these tests pass or fail for the wrong reasons.
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
