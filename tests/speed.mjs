// How fast the page shows: first paint and when the headline becomes visible.
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
{ const warm = await browser.newPage(); await warm.setContent('<canvas></canvas>'); await warm.evaluate(() => document.querySelector('canvas').getContext('webgl2')); await warm.close(); } // a real browser already has its GPU process running
for (const [n, w, h] of [['desktop', 1440, 900], ['phone', 390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.addInitScript(() => {
    const t = setInterval(() => {
      const el = document.querySelector('.hero__title');
      if (el && getComputedStyle(el).visibility === 'visible') { window.__title = performance.now(); clearInterval(t); }
    }, 5);
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({
    firstPaintMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0),
    headlineVisibleMs: Math.round(window.__title || -1),
    loaderPresent: !!document.getElementById('loader'),
  }));
  console.log(n, JSON.stringify(r));
  await page.close();
}
await browser.close();
