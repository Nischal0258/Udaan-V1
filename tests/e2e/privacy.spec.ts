/**
 * E2E: privacy and DPDPA endpoints.
 *
 * Test pre-requisites:
 *   1. Dev server running on http://localhost:3000.
 *   2. Migrations applied.
 *   3. The dev OTP fallback is active (MSG91_AUTH_KEY unset).
 *
 * What this test covers:
 *   1. The public /privacy and /terms pages are reachable without auth.
 *   2. The authenticated /settings/privacy page redirects anonymous users
 *      to /signup.
 *   3. The /api/dpdpa/* endpoints return 401 to anonymous callers.
 *   4. The /api/profile/consents endpoint returns 401 to anonymous callers.
 *   5. The /admin/audit-log page redirects anonymous users to /signup.
 *   6. The /api/admin/audit-log endpoint returns 401 to anonymous callers.
 *
 * Note: this test does NOT sign in. The full signed-in flow is exercised
 * by the unit tests in tests/unit/dpdpa.test.ts and the auth E2E.
 */
import { test, expect } from "@playwright/test";

test.describe("Privacy and DPDPA — public surface", () => {
  test("the /privacy page is reachable without auth", async ({ page }) => {
    const res = await page.goto("/privacy");
    expect(res?.status()).toBeLessThan(400);
    await expect(page.getByRole("heading", { name: /privacy policy/i }).first()).toBeVisible();
  });

  test("the /terms page is reachable without auth", async ({ page }) => {
    const res = await page.goto("/terms");
    expect(res?.status()).toBeLessThan(400);
    await expect(page.getByRole("heading", { name: /terms of service/i }).first()).toBeVisible();
  });
});

test.describe("Privacy and DPDPA — anonymous redirect", () => {
  test("/settings/privacy redirects anonymous users to /signup", async ({ page }) => {
    await page.goto("/settings/privacy");
    await expect(page).toHaveURL(/\/signup/);
  });

  test("/admin/audit-log redirects anonymous users to /signup", async ({ page }) => {
    await page.goto("/admin/audit-log");
    await expect(page).toHaveURL(/\/signup/);
  });
});

test.describe("Privacy and DPDPA — API surface", () => {
  test("GET /api/dpdpa/export returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.get("/api/dpdpa/export");
    expect(res.status()).toBe(401);
  });

  test("POST /api/dpdpa/correct returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.post("/api/dpdpa/correct", {
      data: { corrections: [{ field: "full_name", value: "Test" }], policyVersion: "1.0.0" },
    });
    expect(res.status()).toBe(401);
  });

  test("POST /api/dpdpa/delete returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.post("/api/dpdpa/delete", {
      data: { acknowledgedGracePeriod: true, reason: "no_longer_needed" },
    });
    expect(res.status()).toBe(401);
  });

  test("POST /api/dpdpa/consent/withdraw returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.post("/api/dpdpa/consent/withdraw", {
      data: { purposes: ["marketing_emails"], policyVersion: "1.0.0" },
    });
    expect(res.status()).toBe(401);
  });

  test("POST /api/dpdpa/grievance returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.post("/api/dpdpa/grievance", {
      data: {
        subject: "Anonymous grievance",
        body: "This should not be accepted without a session.",
        category: "other",
      },
    });
    expect(res.status()).toBe(401);
  });

  test("GET /api/dpdpa/grievance returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.get("/api/dpdpa/grievance");
    expect(res.status()).toBe(401);
  });

  test("GET /api/dpdpa/nominee returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.get("/api/dpdpa/nominee");
    expect(res.status()).toBe(401);
  });

  test("POST /api/dpdpa/nominee returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.post("/api/dpdpa/nominee", {
      data: { fullName: "Test Nominee", relationship: "parent", permissions: ["data_export"] },
    });
    expect(res.status()).toBe(401);
  });

  test("GET /api/profile/consents returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.get("/api/profile/consents");
    expect(res.status()).toBe(401);
  });

  test("GET /api/admin/audit-log returns 401 to anonymous callers", async ({ request }) => {
    const res = await request.get("/api/admin/audit-log");
    expect(res.status()).toBe(401);
  });
});
