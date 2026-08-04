const { chromium } = require('@playwright/test');

async function debugPage() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  console.log("Navigating to login page...");
  await page.goto("http://localhost:3000/login");
  await page.waitForTimeout(1000);

  console.log("Filling login credentials...");
  await page.fill('input[type="text"]', "test@example.com");
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(500);

  await page.fill('input[type="password"]', "password123");
  await page.click('button:has-text("Verify & Sign In")');
  await page.waitForTimeout(2000);

  console.log("After sign in URL:", page.url());

  console.log("Navigating to /opportunities...");
  await page.goto("http://localhost:3000/opportunities");
  await page.waitForTimeout(3000);

  const text = await page.evaluate(() => document.body.innerText);
  console.log("=== Opportunities Page Text ===");
  console.log(text.slice(0, 800));

  await page.screenshot({ path: "scratch/authenticated_opportunities.png" });
  console.log("Saved scratch/authenticated_opportunities.png");

  const cards = await page.$$('.group.cursor-pointer');
  if (cards.length > 0) {
    console.log(`Found ${cards.length} cards! Clicking first card...`);
    await cards[0].click();
    await page.waitForTimeout(1500);

    await page.screenshot({ path: "scratch/modal_open.png" });
    console.log("Saved scratch/modal_open.png");
  }

  await browser.close();
}

debugPage();
