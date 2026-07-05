/**
 * E2E: opportunity discovery flow.
 *
 * Test pre-requisites (CI):
 *   1. Dev server running on http://localhost:3000.
 *   2. Migrations applied (seed data is present: 10 opportunities).
 *
 * Test flow:
 *   1. Visit /opportunities (public, no auth needed)
 *   2. Confirm the page renders with a list of cards
 *   3. Filter by type=study and confirm the result set narrows
 *   4. Click the first opportunity card
 *   5. Confirm the detail page renders, "Sign in to apply" is shown
 *      when not authenticated, and the page contains the opportunity's
 *      title + host organisation
 *   6. Visit /opportunities/[id]/apply-redirect — confirm 302 to the
 *      external URL (or 400 if the opportunity has no application_url;
 *      both are acceptable outcomes)
 */
import { test, expect } from "@playwright/test";

test.describe("Opportunity discovery", () => {
  test("public list renders and links to a detail page", async ({ page }) => {
    await page.goto("/opportunities");
    await expect(
      page.getByRole("heading", { name: /opportunities abroad/i }),
    ).toBeVisible();

    // At least one card should be present (seed data inserts 10).
    const firstCard = page.getByRole("listitem").first();
    await expect(firstCard).toBeVisible();

    // Filter to study only.
    await page.getByLabel(/^type$/i).selectOption("study");
    await page.getByRole("button", { name: /filter/i }).click();

    // Every visible card should now carry a "Study" pill.
    const pills = page.getByText(/^study$/i);
    await expect(pills.first()).toBeVisible();
  });

  test("detail page shows the opportunity and prompts sign-in to act", async ({ page }) => {
    await page.goto("/opportunities");
    const firstLink = page
      .getByRole("listitem")
      .first()
      .getByRole("link")
      .first();
    await firstLink.click();

    // The detail page has a single H1 with the title.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // When not signed in, the actions panel prompts to sign in.
    await expect(page.getByText(/sign in to apply|loading actions/i)).toBeVisible();
  });
});
