// Language switch: which page opens for whom, and that a visitor's choice is remembered.
// Run: node tests/lang.mjs [http://localhost:5173/]
import { chromium } from 'playwright-core';
const root = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const where = (page) => { const u = new URL(page.url()); return u.pathname.replace(new URL(root).pathname, '/') + u.hash; };
const show = (name, got, want) => console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name}: ${got}${got === want ? '' : ` (expected ${want})`}`);

// a phone set to French, then a phone set to Arabic (as many phones in Chad are)
for (const [locale, want] of [['fr-TD', '/'], ['ar-TD', '/ar/']]) {
  const ctx = await browser.newContext({ locale, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(root + '#contact', { waitUntil: 'load' });
  show(`first visit, phone in ${locale}`, where(page), want + '#contact');

  // switch with the round button in the header, then come back to the home address
  const other = want === '/' ? '/ar/' : '/';
  await Promise.all([page.waitForURL((u) => u.pathname.endsWith(other === '/' ? new URL(root).pathname : 'ar/')), page.click('header [data-lang]')]);
  show('after tapping the language button', where(page), other);
  await page.goto(root, { waitUntil: 'load' });
  show('home address again (choice remembered)', where(page), other);

  // the menu: its button text and its language link are in the page's language
  const lang = await page.evaluate(() => document.documentElement.lang);
  await page.click('#menu-btn');
  await page.waitForTimeout(400);
  const btn = await page.textContent('#menu-btn .menu-btn__text');
  const link = await page.textContent('.menu [data-lang]');
  console.log(`     menu (${lang}): button "${btn}", language link "${link}"`);
  await ctx.close();
}
await browser.close();
