/**
 * E2E: phone-OTP signup happy path.
 *
 * Test pre-requisites (CI):
 *   1. The dev server is running on http://localhost:3000 (Playwright's
 *      `webServer` config in playwright.config.ts handles this).
 *   2. The Supabase project is reachable and migrations are applied.
 *   3. `MSG91_AUTH_KEY` is NOT set, so the dev OTP fallback is active.
 *
 * Test flow:
 *   1. Visit /signup
 *   2. Enter a phone number
 *   3. Read the dev OTP from the page (it's displayed inline in dev mode)
 *   4. Enter the OTP
 *   5. Enter name, DOB, accept policy
 *   6. Submit
 *   7. Expect the "Account created" success state
 */
import { test, expect } from "@playwright/test";

const TEST_PHONE = "+919876543210";
const TEST_NAME = "Ananya Sharma";
const TEST_DOB = "2000-05-15";

test.describe("Phone OTP signup", () => {
  test("complete signup with a dev OTP", async ({ page }) => {
    await page.goto("/signup");

    // Step 1: phone
    await expect(page.getByRole("heading", { name: /create your account/i })).toBeVisible();
    await page.getByLabel(/phone number/i).fill(TEST_PHONE);
    await page.getByRole("button", { name: /send otp/i }).click();

    // Step 2: OTP (dev mode displays the code on the page)
    await expect(page.getByText(/we sent a 6-digit code/i)).toBeVisible();
    const devOtpMatch = await page.getByText(/OTP is/).first().textContent();
    expect(devOtpMatch).toBeTruthy();
    const otpMatch = devOtpMatch?.match(/\b(\d{6})\b/);
    expect(otpMatch).not.toBeNull();
    const otp = otpMatch![1];
    await page.getByLabel(/one-time code/i).fill(otp);
    await page.getByRole("button", { name: /^verify$/i }).click();

    // Step 3: profile + consent
    await expect(page.getByLabel(/full name/i)).toBeVisible();
    await page.getByLabel(/full name/i).fill(TEST_NAME);
    await page.getByLabel(/date of birth/i).fill(TEST_DOB);
    await page.getByRole("checkbox", { name: /i agree/i }).check();
    await page.getByRole("button", { name: /create account/i }).click();

    // Step 4: success
    await expect(page.getByRole("heading", { name: /account created/i })).toBeVisible();
  });

  test("rejects a too-short OTP", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel(/phone number/i).fill(TEST_PHONE);
    await page.getByRole("button", { name: /send otp/i }).click();
    await expect(page.getByText(/we sent a 6-digit code/i)).toBeVisible();
    await page.getByLabel(/one-time code/i).fill("12");
    await expect(page.getByRole("button", { name: /^verify$/i })).toBeDisabled();
  });

  test("rejects an unknown phone format", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel(/phone number/i).fill("not-a-phone");
    await page.getByRole("button", { name: /send otp/i }).click();
    await expect(page.getByText(/validation failed/i)).toBeVisible();
  });
});
