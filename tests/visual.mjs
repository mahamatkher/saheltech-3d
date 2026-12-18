// Full-page screenshots of the five pages with motion and the 3D turned off, so two versions of the
// site can be compared pixel by pixel (proves a change left the look untouched).
// Usage: node tests/visual.mjs <output folder> [url]   (saves <folder>/<desktop|phone>-<page>.png)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots/visual';
const url = process.argv[3] || 'http://localhost:5173/';
const PAGES = [['home', ''], ['services', 'services/'], ['divisions', 'departements/'], ['approach', 'methode/'], ['contact', 'contact/']];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [name, w, h, mobile] of [['desktop', 1440, 900, false], ['phone', 390, 844, true]]) {
  // bypassCSP: the test adds its own style (below), which the pages' Content Security Policy would block
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce', deviceScaleFactor: 1, bypassCSP: true });
  for (const [k, slug] of PAGES) {
    const page = await ctx.newPage();
    await page.goto(new URL(slug, url).href, { waitUntil: 'load' });
    await page.addStyleTag({ content: '#dunes { visibility: hidden !important; }' });
    // scroll through once so lazy images load, then back to the top
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += h / 2) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(60); }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${out}/${name}-${k}.png`, fullPage: true });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(`saved ${out}/<desktop|phone>-<${PAGES.map(([k]) => k).join('|')}>.png`);
