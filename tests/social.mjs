// Social icons: which are links and which say "coming soon" (set in src/social.mjs), plus a look.
// Run: node tests/social.mjs [http://localhost:5173/]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });   // screenshots go there (not kept in git)
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.goto(process.argv[2] || 'http://localhost:5173/', { waitUntil: 'load' });
await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(1500);
const el = await page.$('.social');
await el.screenshot({ path: 'shots/social.png' });
await page.hover('.social a[href]'); await page.waitForTimeout(600);
await el.screenshot({ path: 'shots/social-hover.png' });
console.log(await page.$$eval('.social > li > *', (els) => els.map((e) => `${e.getAttribute('aria-label')}: ${e.matches('a[href]') ? 'link' : 'soon'}`).join(' | ')));
await browser.close();
