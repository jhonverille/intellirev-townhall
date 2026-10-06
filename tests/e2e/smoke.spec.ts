import { test, expect } from "@playwright/test";

// Logged-out smoke tests. They cover the things that went wrong in the
// 2026-10-05 security review and must never come back. Logged-in flows are
// covered by the database suite (`npm run test:db`), which tests the rules the
// UI relies on directly.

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
  // The recovery email lands here, before any session exists, so the middleware
  // must not bounce it to /login. Without a valid link it explains the problem.
  await page.goto("/reset-password");
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await expect(page.getByText("This reset link is invalid or has expired.")).toBeVisible({ timeout: 10_000 });
});

test("middleware cannot be skipped with the x-middleware-subrequest header", async ({ request, baseURL }) => {
  // CVE-2025-29927 (fixed in Next 14.2.25): this header made Next skip middleware.
  const res = await request.get(`${baseURL}/admin`, {
    headers: { "x-middleware-subrequest": "middleware:middleware:middleware:middleware:middleware" },
    maxRedirects: 0,
  });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toMatch(/\/login$/);
});

test("image optimizer endpoint is disabled", async ({ request, baseURL }) => {
  // next.config.mjs sets images.unoptimized; /_next/image has open advisories on 14.x.
  const res = await request.get(`${baseURL}/_next/image?url=%2Ffavicon.ico&w=64&q=75`, { maxRedirects: 0 });
  expect(res.status()).toBe(404);
});
