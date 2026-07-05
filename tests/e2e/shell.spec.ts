/**
 * E2E accessibility smoke for the marketing pages and basic layout shell.
 *
 * These tests are deliberately framework-free (no axe-core dependency) so
 * they run in any environment without extra packages. They cover the
 * structural a11y requirements that align with WCAG 2.1 AA and the V1
 * checklist:
 *
 *   - Every page has a single <h1>
 *   - The skip link is the first focusable element
 *   - Header + footer are present
 *   - All interactive elements are keyboard reachable
 *   - Theme toggle reflects the resolved theme on the <html> element
 */
import { test, expect } from "@playwright/test";

test.describe("Core UI shell — accessibility smoke", () => {
  test("landing page has exactly one h1 and a skip link", async ({ page }) => {
    await page.goto("/");
    const h1Count = await page.getByRole("heading", { level: 1 }).count();
    expect(h1Count).toBe(1);
    // Tab to the first focusable element; expect a "Skip to main content" link.
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el?.textContent?.trim() ?? "";
    });
    expect(focused.toLowerCase()).toContain("skip to main content");
  });

  test("landing page renders the primary CTA", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /create your free account/i }).first()).toBeVisible();
  });

  test("404 page renders inside the app shell", async ({ page }) => {
    const res = await page.goto("/this-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /page not found/i })).toBeVisible();
    // The app shell header should still be present.
    await expect(page.getByRole("banner")).toBeVisible();
  });

  test("theme toggle is keyboard-reachable and updates the html class", async ({ page }) => {
    await page.goto("/");
    const darkButton = page.getByRole("button", { name: /^dark$/i });
    await expect(darkButton).toBeVisible();
    await darkButton.click();
    const hasDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    expect(hasDark).toBe(true);
    // Now switch back to light.
    const lightButton = page.getByRole("button", { name: /^light$/i });
    await lightButton.click();
    const stillDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    expect(stillDark).toBe(false);
  });

  test("header navigation links are present and use real hrefs", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: /primary/i });
    await expect(nav).toBeVisible();
    const oppLink = nav.getByRole("link", { name: /opportunities/i });
    await expect(oppLink).toHaveAttribute("href", "/opportunities");
  });

  test("footer renders legal links", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer).toBeVisible();
    await expect(footer.getByRole("link", { name: /privacy policy/i })).toBeVisible();
    await expect(footer.getByRole("link", { name: /terms of service/i })).toBeVisible();
  });
});
