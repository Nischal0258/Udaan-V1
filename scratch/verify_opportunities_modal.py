import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={'width': 1280, 'height': 800})
        page = await context.new_page()
        
        try:
            print("Navigating to http://localhost:3000/opportunities...")
            await page.goto("http://localhost:3000/opportunities", timeout=15000)
            await page.wait_for_load_state("networkidle")
            
            # Take screenshot before click
            await page.screenshot(path="scratch/opportunities_page.png")
            print("Captured opportunities_page.png")
            
            # Click on the first opportunity card
            cards = await page.query_selector_all(".group.cursor-pointer")
            if cards:
                print(f"Found {len(cards)} opportunity cards. Clicking the first card...")
                await cards[0].click()
                await page.wait_for_timeout(1000)
                
                # Take screenshot of the modal
                await page.screenshot(path="scratch/modal_view.png")
                print("Captured modal_view.png")
            else:
                print("No cards found on page.")
                
        except Exception as e:
            print(f"Error during verification: {e}")
        finally:
            await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
