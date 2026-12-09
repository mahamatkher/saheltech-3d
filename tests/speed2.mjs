import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const block of [false, true]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  if (block) await page.route('**/scene.js', (r) => r.abort());
  await page.goto('http://localhost:5173/', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  console.log(block ? 'without 3D' : 'with 3D', await page.evaluate(() => Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0)), 'ms first paint', await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); const d = g && g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'n/a'; }));
  await page.close();
}
await browser.close();
