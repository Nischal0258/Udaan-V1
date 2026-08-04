const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });
  
  const page = await context.newPage();
  
  try {
    console.log('Navigating to Fuel Framer template...');
    await page.goto('https://fuel.framer.website/', { waitUntil: 'networkidle' });
    
    // Extract computed styles and text content
    const pageData = await page.evaluate(() => {
      const getComputedToken = (el, prop) => window.getComputedStyle(el).getPropertyValue(prop);
      
      const elements = Array.from(document.querySelectorAll('h1, h2, h3, p, a, button, section, div, span'));
      
      let colors = new Set();
      let bgColors = new Set();
      let fontFamilies = new Set();
      let textContents = [];
      
      elements.forEach(el => {
        const style = window.getComputedStyle(el);
        if(style.color && style.color !== 'rgba(0, 0, 0, 0)') colors.add(style.color);
        if(style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)') bgColors.add(style.backgroundColor);
        if(style.fontFamily) fontFamilies.add(style.fontFamily);
        
        // collect some text for structure
        if (['H1', 'H2', 'H3', 'P'].includes(el.tagName) && el.innerText.trim().length > 0) {
           textContents.push({ tag: el.tagName, text: el.innerText.trim().substring(0, 50) });
        }
      });

      return {
        colors: Array.from(colors),
        bgColors: Array.from(bgColors),
        fontFamilies: Array.from(fontFamilies),
        structure: textContents.slice(0, 20) // sample of text to understand content
      };
    });
    
    console.log('--- Extracted Design Data ---');
    console.log(JSON.stringify(pageData, null, 2));
    
    // Save screenshot
    await page.screenshot({ path: 'C:/Users/Dell/.gemini/antigravity/brain/d4c5cf9b-fb2f-4b99-99b9-4291782309da/fuel_screenshot.png', fullPage: true });
    console.log('Screenshot saved to fuel_screenshot.png');
    
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await browser.close();
  }
})();
