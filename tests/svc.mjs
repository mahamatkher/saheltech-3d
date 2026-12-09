import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const failed = [];
page.on('requestfailed', (r) => failed.push(r.url()));
page.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
await page.goto(process.argv[2] || 'http://localhost:5173/');
await page.waitForSelector('#loader', { state: 'detached', timeout: 10000 });
await page.evaluate(() => document.querySelector('#svc').scrollIntoView({ block: 'center' }));
await page.waitForTimeout(1800);
const rows = await page.$$('.svc__row');
for (const i of [0, 3, 4]) {
  const b = await rows[i].boundingBox();
  await page.mouse.move(b.x + 300, b.y + b.height / 2, { steps: 8 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/svc-${i}.png` });
}
console.log('img src:', await page.getAttribute('#svc-float-img', 'src'), 'failed:', failed);
await browser.close();
