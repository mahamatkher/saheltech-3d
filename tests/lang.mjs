// Language switch: which page opens for whom, the globe menu in the header, and that a
// visitor's choice is remembered.
// Run: node tests/lang.mjs [http://localhost:5173/]
import { chromium } from 'playwright-core';
const root = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const where = (page) => { const u = new URL(page.url()); return u.pathname.replace(new URL(root).pathname, '/') + u.hash; };
const show = (name, got, want) => console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name}: ${got}${got === want ? '' : ` (expected ${want})`}`);
const isOpen = (page) => page.evaluate(() => document.querySelector('header .lang').open);

// a phone set to French, then a phone set to Arabic (as many phones in Chad are)
for (const [locale, want] of [['fr-TD', '/'], ['ar-TD', '/ar/']]) {
  const ctx = await browser.newContext({ locale, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(root + '#contact', { waitUntil: 'load' });
  show(`first visit, phone in ${locale}`, where(page), want + '#contact');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(1300);

  // the globe button: its name, then the list it opens
  const name = await page.getAttribute('header .lang__btn', 'aria-label');
  await page.click('header .lang__btn');
  await page.waitForTimeout(450);
  show('globe button opens the list', await isOpen(page), true);
  const items = await page.$$eval('header .lang__list a', (as) => as.map((a) => a.textContent + (a.hasAttribute('aria-current') ? ' (current)' : '')).join(', '));
  console.log(`     globe "${name}": ${items}`);
  await page.screenshot({ path: `shots/lang-menu-${want === '/' ? 'fr' : 'ar'}-phone.png`, clip: { x: 0, y: 0, width: 390, height: 260 } });
  // the current language only closes the list
  await page.click('header .lang__list a[aria-current]');
  show('current language closes the list, stays here', `${await isOpen(page)} ${where(page)}`, `false ${want}#contact`);
  // Escape and a tap elsewhere close it too
  await page.click('header .lang__btn');
  await page.keyboard.press('Escape');
  show('Escape closes the list', await isOpen(page), false);
  await page.click('header .lang__btn');
  await page.mouse.click(200, 600);
  show('tap outside closes the list', await isOpen(page), false);

  // switch with the globe menu, then come back to the home address
  const other = want === '/' ? '/ar/' : '/';
  await page.click('header .lang__btn');
  await Promise.all([page.waitForURL((u) => u.pathname.endsWith(other === '/' ? new URL(root).pathname : 'ar/')), page.click('header .lang__list a:not([aria-current])')]);
  show('after choosing the other language', where(page), other);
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

// desktop, with a mouse: the open list, for a look
for (const path of ['', 'ar/']) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: path ? 'ar' : 'fr' });
  await page.goto(root + path, { waitUntil: 'load' });
  await page.waitForTimeout(1300);
  await page.click('header .lang__btn');
  await page.waitForTimeout(450);
  await page.hover('header .lang__list a:not([aria-current])');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `shots/lang-menu-${path ? 'ar' : 'fr'}-desktop.png`, clip: path ? { x: 0, y: 0, width: 560, height: 250 } : { x: 880, y: 0, width: 560, height: 250 } });
  await page.close();
}
console.log('screenshots: shots/lang-menu-*.png');
await browser.close();
