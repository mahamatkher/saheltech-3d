// Language switch: which page opens for whom, the globe in the header (one tap opens the same page in
// the other language), that a visitor's choice is remembered, and that links to the parts of the old
// one-page site (#services, #about...) open those parts' own pages.
// Run: node tests/lang.mjs [http://localhost:5173/]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });   // screenshots go there (not kept in git)
const root = process.argv[2] || 'http://localhost:5173/';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath: chrome, headless: true });
const where = (page) => { const u = new URL(page.url()); return u.pathname.replace(new URL(root).pathname, '/') + u.hash; };
let failed = 0;
const show = (name, got, want) => { if (got !== want) failed++; console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name}: ${got}${got === want ? '' : ` (expected ${want})`}`); };
const otherOf = (p) => (p.startsWith('/ar/') ? p.slice(3) : '/ar' + p);   // same page, other language
const atPath = (p) => (u) => u.pathname === new URL(p.slice(1), root).pathname;
// tap the globe and wait for the other page, then a moment more in case anything sends us back
async function tapGlobe(page) {
  const from = where(page).replace(/#.*/, '');
  await Promise.all([page.waitForURL(atPath(otherOf(from))), page.tap('header .lang__btn')]);
  await page.waitForLoadState('load');
  await page.waitForTimeout(600);
  return where(page);
}

// a phone set to French, then a phone set to Arabic (as many phones in Chad are)
for (const [locale, want] of [['fr-TD', '/'], ['ar-TD', '/ar/']]) {
  const ctx = await browser.newContext({ locale, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  // first visit through an old link to the contact part of the one-page site: the contact page opens
  await page.goto(root + '#contact', { waitUntil: 'load' });
  await page.waitForURL(atPath(want + 'contact/'), { timeout: 5000 }).catch(() => {});
  show(`first visit (old link #contact), phone in ${locale}`, where(page), want + 'contact/');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(1300);

  // the globe: a plain link to the other language, named in that language
  const g = await page.$eval('header .lang__btn', (a) => ({ tag: a.tagName, name: a.getAttribute('aria-label'), lang: a.lang, href: a.getAttribute('href'), size: Math.round(a.getBoundingClientRect().width) }));
  console.log(`     globe: <${g.tag.toLowerCase()}> "${g.name}" (lang ${g.lang}) -> ${g.href}, ${g.size} px`);
  show('globe is a link to the other language', `${g.tag} ${g.lang}`, `A ${want === '/' ? 'ar' : 'fr'}`);
  await page.screenshot({ path: `shots/lang-globe-${want === '/' ? 'fr' : 'ar'}-phone.png`, clip: { x: 0, y: 0, width: 390, height: 110 } });

  // one tap switches (to the same page); the home address then opens the chosen language; and back again
  show('one tap on the globe opens', await tapGlobe(page), otherOf(want + 'contact/'));
  await page.goto(root, { waitUntil: 'load' });
  show('home address again (choice remembered)', where(page), otherOf(want));
  await page.waitForTimeout(1300);
  show('one tap on the globe opens', await tapGlobe(page), want);
  await page.goto(root, { waitUntil: 'load' });
  show('home address again (choice remembered)', where(page), want);

  // the menu: its button text and its language link are in the page's language
  const lang = await page.evaluate(() => document.documentElement.lang);
  await page.click('#menu-btn');
  await page.waitForTimeout(400);
  const btn = await page.textContent('#menu-btn .menu-btn__text');
  const link = await page.textContent('.menu [data-lang]');
  console.log(`     menu (${lang}): button "${btn}", language link "${link}"`);
  await ctx.close();
}

// old links to the parts of the one-page site open their pages
{
  const ctx = await browser.newContext({ locale: 'fr-TD' });
  const page = await ctx.newPage();
  for (const [from, to] of [['#services', '/services/'], ['#divisions', '/departements/'], ['#approach', '/methode/'], ['#contact', '/contact/'], ['#about', '/a-propos/'],
    ['ar/#services', '/ar/services/'], ['ar/#divisions', '/ar/departements/'], ['ar/#approach', '/ar/methode/'], ['ar/#contact', '/ar/contact/'], ['ar/#about', '/ar/a-propos/']]) {
    await page.goto(root + from, { waitUntil: 'load' });
    await page.waitForURL((u) => u.pathname + u.hash === new URL(to.slice(1), root).pathname + (to.match(/#.*/) || [''])[0], { timeout: 5000 }).catch(() => {});
    show(`old link ${from}`, where(page), to);
  }
  await ctx.close();
}

// a tap before the page's script has arrived (slow connection): the switch must still hold.
// The script is blocked here, which is also what a visitor without JavaScript gets.
{
  const ctx = await browser.newContext({ locale: 'ar-TD', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('**/assets/js/*.js*', (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(root, { waitUntil: 'load' });
  show('no script yet, phone in ar-TD: first visit', where(page), '/ar/');
  show('no script yet: one tap on the globe opens', await tapGlobe(page), '/');
  show('no script yet: choice remembered', await page.evaluate(() => localStorage.getItem('lang')), 'fr');
  await ctx.close();
}

// the Back button after switching never sends the visitor forward again
// (back/forward cache off, so the page really reloads as on many phones)
{
  const b2 = await chromium.launch({ executablePath: chrome, headless: true, args: ['--disable-features=BackForwardCache'] });
  const page = await b2.newPage({ locale: 'fr-TD', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(root, { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await tapGlobe(page);
  await page.goBack({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  show('Back after switching to Arabic', where(page), '/');
  await b2.close();
}

// desktop, with a mouse: the globe's tooltip names the language it opens; and the keyboard (on the
// services page, a service's page and a division's page: the globe opens the same page in the other language)
for (const path of ['services/', 'ar/services/', 'services/paiement-numerique/', 'ar/departements/voyages/']) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: path.startsWith('ar/') ? 'ar' : 'fr' });
  await page.goto(root + path, { waitUntil: 'load' });
  await page.waitForTimeout(1300);
  await page.hover('header .lang__btn');
  await page.waitForTimeout(700);
  const tip = await page.evaluate(() => {
    const g = document.querySelector('header .lang__btn');
    return `"${g.getAttribute('title') || ''}" lang=${g.lang || '-'}, page pointer: ${document.querySelector('#cursor') ? 'drawn ring' : "the computer's own"}`;
  });
  const ar = path.startsWith('ar/');
  show(`${path} desktop hover: tooltip`, tip, ar ? '"Français" lang=fr, page pointer: the computer\'s own' : '"العربية" lang=ar, page pointer: the computer\'s own');
  const box = await page.$eval('header .lang__btn', (a) => { const r = a.getBoundingClientRect(); return { x: r.x, y: r.y }; });
  await page.screenshot({ path: `shots/lang-globe-${ar ? 'ar' : 'fr'}-desktop.png`, clip: { x: Math.max(0, box.x - 60), y: 0, width: 220, height: 150 } });
  // keyboard: Tab to the globe and press Enter
  await page.mouse.move(700, 600);
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); });
  let tabs = 0;
  while (tabs++ < 20 && !(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('lang__btn')))) await page.keyboard.press('Tab');
  await Promise.all([page.waitForURL(atPath(otherOf('/' + path))), page.keyboard.press('Enter')]);
  await page.waitForTimeout(600);
  show(`${path} keyboard: Tab x${tabs - 1} then Enter opens`, where(page), otherOf('/' + path));
  await page.close();
}
console.log('screenshots: shots/lang-globe-*.png');
await browser.close();
if (failed) { console.log(`${failed} check(s) failed`); process.exit(1); }
