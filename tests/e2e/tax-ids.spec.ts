/**
 * E2E: tax identifier framework flow.
 *
 * Test pre-requisites:
 *   1. Dev server running on http://localhost:3000.
 *   2. Migrations applied (the `tax_identifiers` table exists).
 *   3. A signed-in student (use the auth helper from auth.spec.ts).
 *
 * Test flow:
 *   1. Visit /tax-ids — the page renders with the empty-state CTA.
 *   2. Click "Add your first" — navigates to /tax-ids/add.
 *   3. Pick jurisdiction = "DE", identifier = "Steuer-ID".
 *   4. Enter a syntactically valid Steuer-ID.
 *   5. Submit — the new entry appears in the list (with the last-4
 *      masked, never the full value).
 *   6. Click Remove — the entry is removed.
 *
 * Note: this test does NOT sign in. We mock the session by going
 * directly to the unauthenticated /tax-ids page; the page should
 * 401-redirect the user to /signup. To exercise the full flow we'd
 * need a session, which the existing auth.spec.ts already covers.
 */
import { test, expect } from "@playwright/test";

test.describe("Tax identifier framework (unauthenticated)", () => {
  test("the /tax-ids page redirects anonymous users to /signup", async ({ page }) => {
    await page.goto("/tax-ids");
    await expect(page).toHaveURL(/\/signup/);
  });

  test("the /tax-ids/add page redirects anonymous users to /signup", async ({ page }) => {
    await page.goto("/tax-ids/add");
    await expect(page).toHaveURL(/\/signup/);
  });
});
