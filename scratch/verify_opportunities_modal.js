const { chromium } = require('@playwright/test');

async function verifyModal() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  try {
    console.log("Navigating to http://localhost:3000/opportunities...");
    await page.goto("http://localhost:3000/opportunities", { waitUntil: 'networkidle' });
    console.log("Current URL:", page.url());
    
    if (page.url().includes("/login")) {
      console.log("Redirected to /login. Signing in via mock credentials...");
      await page.fill('input[type="text"]', "+919999999999");
      await page.click('button:has-text("Continue")');
      await page.waitForTimeout(500);
      await page.fill('input[type="password"]', "123456");
      await page.click('button:has-text("Verify & Sign In")');
      await page.waitForTimeout(1500);
      console.log("After login URL:", page.url());
      await page.goto("http://localhost:3000/opportunities", { waitUntil: 'networkidle' });
    }
    
    console.log("Waiting for opportunities API data...");
    await page.waitForTimeout(2500);
    
    await page.screenshot({ path: "scratch/opportunities_page.png" });
    console.log("Saved scratch/opportunities_page.png");

    const cards = await page.$$('.group.cursor-pointer');
    if (cards.length > 0) {
      console.log(`Found ${cards.length} cards. Clicking the first card...`);
      await cards[0].click();
      await page.waitForTimeout(1000);

      await page.screenshot({ path: "scratch/modal_view.png" });
      console.log("Saved scratch/modal_view.png");
    } else {
      console.log("No opportunity cards found.");
    }
  } catch (err) {
    console.error("Error during verification:", err);
  } finally {
    await browser.close();
  }
}

verifyModal();
