const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  await page.goto('http://localhost:3000');
  await page.waitForTimeout(2000);

  // Type and submit
  const textarea = page.locator('textarea').first();
  await textarea.fill('Create a user profile card component');
  await textarea.press('Enter');

  console.log('Waiting for generation...');
  await page.waitForTimeout(45000);

  // Take screenshot
  await page.screenshot({ path: 'C:/Users/USER/AppData/Local/Temp/uigen-updated.png', fullPage: false });

  // Get the code
  const code = await page.evaluate(() => {
    const lines = document.querySelectorAll('.monaco-editor .view-line');
    return Array.from(lines).map(l => l.textContent).join('\n');
  });

  console.log('\n=== GENERATED CODE ===');
  console.log(code || 'No code found in editor');

  await browser.close();
  console.log('\nScreenshot saved to uigen-updated.png');
})();
