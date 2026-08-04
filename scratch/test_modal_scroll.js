const { chromium } = require('@playwright/test');

async function testModalScroll() {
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

  console.log("Navigating to /opportunities...");
  await page.goto("http://localhost:3000/opportunities");
  await page.waitForTimeout(3000);

  const cards = await page.$$('.group.cursor-pointer');
  if (cards.length > 0) {
    console.log(`Found ${cards.length} cards! Clicking first card...`);
    await cards[0].click();
    await page.waitForTimeout(1500);

    console.log("Scrolling the document body down by 500px...");
    await page.evaluate(() => window.scrollBy(0, 500));
    await page.waitForTimeout(1000);

    await page.screenshot({ path: "scratch/modal_scrolled_test.png" });
    console.log("Saved scratch/modal_scrolled_test.png - check if modal moved!");
  } else {
    console.log("No cards found!");
  }

  await browser.close();
}

testModalScroll();
