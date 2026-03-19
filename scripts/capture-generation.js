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

  // Wait longer for full generation (mock provider takes time)
  console.log('Waiting 40 seconds for generation...');
  await page.waitForTimeout(40000);

  // Take screenshot
  await page.screenshot({ path: 'C:/Users/USER/AppData/Local/Temp/uigen-final.png', fullPage: false });

  // Try multiple selectors for the editor
  const content = await page.evaluate(() => {
    // Try monaco editor
    const monaco = document.querySelector('.monaco-editor');
    if (monaco) return { type: 'monaco', text: monaco.innerText };

    // Try any pre/code
    const code = document.querySelector('pre, code');
    if (code) return { type: 'code', text: code.innerText };

    // Return body text
    return { type: 'body', text: document.body.innerText.substring(0, 5000) };
  });

  console.log('\n=== CONTENT (' + content.type + ') ===');
  console.log(content.text);

  await browser.close();
})();
