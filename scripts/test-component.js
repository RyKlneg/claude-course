const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  console.log('Navigating to localhost:3000...');
  await page.goto('http://localhost:3000');
  await page.waitForTimeout(3000);

  // Check for file tree items
  const fileTreeItems = await page.locator('[data-testid="file-tree-item"], .file-tree-item, [role="treeitem"]').all();
  console.log(`Found ${fileTreeItems.length} file tree items`);

  // Get all text content from the page
  const pageText = await page.evaluate(() => document.body.innerText);
  console.log('\n=== PAGE TEXT (first 2000 chars) ===');
  console.log(pageText.substring(0, 2000));

  // Look for any code content
  const codeBlocks = await page.locator('code, pre').all();
  console.log(`\nFound ${codeBlocks.length} code blocks`);

  for (let i = 0; i < Math.min(codeBlocks.length, 5); i++) {
    const text = await codeBlocks[i].textContent();
    console.log(`\n--- Code block ${i} ---`);
    console.log(text.substring(0, 500));
  }

  // Take screenshot
  await page.screenshot({ path: 'C:/Users/USER/AppData/Local/Temp/uigen-check.png', fullPage: true });
  console.log('\nScreenshot saved to uigen-check.png');

  await browser.close();
})();
