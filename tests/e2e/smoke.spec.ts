import { test, expect, type Page } from "@playwright/test";

// Smoke tests of the built files. They cover the things that went wrong in the
// 2026-10-05 security review and must never come back, and who gets sent to the
// sign-in page. What each person can read or change is up to the database, which
// has its own suite (`npm run test:db`).

test("login page renders without a role picker or shared credentials", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Forgot password?" })).toBeVisible();

  // Switch to the sign-up form: it used to offer "Admin / HR" as a role.
  // The page is statically prerendered, so a click can land before React has
  // hydrated and attached the toggle's handler; retry until the form switches.
  await expect(async () => {
    await page.getByRole("button", { name: "Sign Up" }).click();
    await expect(page.getByPlaceholder("John Doe")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByText("Workspace Role")).toHaveCount(0);
  await expect(page.getByText("Admin / HR")).toHaveCount(0);
  await expect(page.locator("select")).toHaveCount(0);

  // The page used to show a test account's email and password to every visitor.
  const html = await page.content();
  expect(html).not.toContain("password123");
  expect(html).not.toContain("test.townhall@");
  expect(html).not.toContain("Test Account Active");
});

test("logged-out visitors are redirected from protected pages", async ({ page }) => {
  for (const path of ["/", "/admin"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
});

test("password reset page is reachable while logged out", async ({ page }) => {
  // The recovery email lands here, before any session exists, so it must not
  // bounce to /login. Without a valid link it explains the problem.
  await page.goto("/reset-password");
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await expect(page.getByText("This reset link is invalid or has expired.")).toBeVisible({ timeout: 10_000 });
});

test("an unknown address shows the not-found page", async ({ page }) => {
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

// A made-up person and a made-up Supabase: every request is answered here, so
// these never reach a real project, whatever the build points at.
const PERSON = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "someone@example.test", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };

async function fakeSupabase(page: Page, state: { isActive: boolean; isEnded: boolean }) {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const access_token = [part({ alg: "HS256", typ: "JWT" }), part({ sub: PERSON.id, role: "authenticated", exp: expires_at }), "made-up"].join(".");
  await page.routeWebSocket(/\/realtime\/v1\//, () => {});
  await page.route(/\/(auth|rest|storage)\/v1\//, (route) => {
    const url = route.request().url();
    const reply = (json: unknown, status = 200) => route.fulfill({ status, headers: cors, json });
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 200, headers: cors });
    if (url.includes("/auth/v1/token")) return reply({ access_token, refresh_token: "made-up", token_type: "bearer", expires_in: 3600, expires_at, user: PERSON });
    if (url.includes("/auth/v1/user")) return state.isEnded ? reply({ code: 403, error_code: "session_not_found", msg: "Session not found" }, 403) : reply(PERSON);
    if (url.includes("/rpc/is_active_user")) return reply(state.isActive);
    return reply([]);
  });
}

async function signIn(page: Page) {
  await page.goto("/login");
  await expect(async () => {
    await page.getByPlaceholder("name@company.com").fill(PERSON.email);
    await page.getByPlaceholder("••••••••").fill("made-up-password");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByRole("button", { name: /^Notifications/ })).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 25_000 });
}

test("someone still signed in skips the sign-in page", async ({ page }) => {
  await fakeSupabase(page, { isActive: true, isEnded: false });
  await signIn(page);
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /^Notifications/ })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("an account that is switched off is signed out and told why", async ({ page }) => {
  const state = { isActive: true, isEnded: false };
  await fakeSupabase(page, state);
  await signIn(page);
  state.isActive = false;
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?reason=inactive$/);
  await expect(page.getByText("Your account isn't active.")).toBeVisible();
});

test("a session that was ended elsewhere goes back to the sign-in page", async ({ page }) => {
  const state = { isActive: true, isEnded: false };
  await fakeSupabase(page, state);
  await signIn(page);
  state.isEnded = true;
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
});
