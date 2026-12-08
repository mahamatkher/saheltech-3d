import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [n, w, h] of [['phone', 390, 844], ['desk', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto('http://localhost:5173/', { waitUntil: 'commit' });
  await page.waitForTimeout(700); await page.screenshot({ path: `shots/loader-${n}-a.png` });
  await page.waitForTimeout(1000); await page.screenshot({ path: `shots/loader-${n}-b.png` });
  await page.waitForSelector('#loader', { state: 'detached', timeout: 10000 });
  await page.close();
}
await browser.close();
