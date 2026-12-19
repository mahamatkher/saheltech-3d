// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// The site in Firefox and in WebKit (the engine of Safari on iPhone, iPad and Mac), French and Arabic:
// laptop window, phone-sized window, iPhone 13 and iPhone SE (WebKit with Safari's phone settings).
// For each, through the pages (home, services and a service's page, divisions and a division's page,
// how we work, contact): no errors and nothing blocked by the pages' Content Security Policy, nothing
// wider than the window, fonts and photos load; on the home page the dunes drawing and the social icons show; the navbar's list of
// services opens and closes (laptop), or the menu and its list of services (phones); the service cards
// all show once scrolled to; the form checks its fields and sends (FormSubmit is mocked: no real email);
// and the globe opens the same page in the other language.
// Playwright's own Firefox and WebKit are needed. On this Windows PC, Windows Smart App Control
// blocks their Windows builds, so this test runs in WSL (Ubuntu): tests/wsl-browsers.sh sets
// everything up there and runs it. Screenshots go to shots/engines-*.png
// Run (in WSL, after tests/wsl-browsers.sh): . ~/pwdeps/env.sh && node tests/engines.mjs [http://localhost:5190/] [firefox|webkit]
import { firefox, webkit, devices } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const root = process.argv[2] || 'http://localhost:5190/';
const LANGS = [['fr', ''], ['ar', 'ar/']];
const SENT = { fr: 'meilleurs délais', ar: 'أقرب وقت ممكن' };
mkdirSync('shots', { recursive: true });
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); return ok; };
const laptop = ['laptop 1440x900', { viewport: { width: 1440, height: 900 } }];
const ENGINES = [
  // Firefox has no phone mode in Playwright: a phone-sized window with touch
  ['Firefox', firefox, {}, [laptop, ['phone-sized 390x844', { viewport: { width: 390, height: 844 }, hasTouch: true }]]],
  ['WebKit', webkit, process.env.WEBKIT_RUN ? { executablePath: process.env.WEBKIT_RUN } : {}, [laptop, ['iPhone 13', devices['iPhone 13']], ['iPhone SE', devices['iPhone SE']]]],
];

// optional second argument: firefox or webkit, to test one engine
const onlyEngine = (process.argv[3] || '').toLowerCase();
for (const [name, type, launchOptions, sizes] of ENGINES) {
  if (onlyEngine && name.toLowerCase() !== onlyEngine) continue;
  let browser;
  try { browser = await type.launch(launchOptions); } catch (e) { check(false, `${name}: could not start (${e.message.split('\n')[0].slice(0, 120)})`); continue; }
  console.log(`\n== ${name} ${browser.version()}`);
  for (const [device, options] of sizes) for (const [lang, path] of LANGS) {
    const label = `${name} ${lang} ${device}`;
    const ctx = await browser.newContext(options);
    // anything the pages' Content Security Policy blocks is collected by the page and read before leaving it.
    // While a screenshot is taken (window.__shooting), WebKit's screenshot adds a style of Playwright's own,
    // which the policy refuses as it should: that refusal is the test's, not the site's, and is left out.
    await ctx.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => { if (!(window.__shooting && e.violatedDirective.startsWith('style-src'))) window.__csp.push(`${e.violatedDirective} ${e.blockedURI || ''}`.trim()); }); });
    const page = await ctx.newPage();
    const errs = []; let step = 'loading';
    page.on('pageerror', (e) => errs.push(`${e.message} (while ${step})`));
    let shooting = false;
    page.on('console', (m) => { if (m.type() === 'error' && !(shooting && /^Refused to apply a stylesheet/.test(m.text()))) errs.push(`${m.text()} (while ${step})`); });
    await page.route('https://formsubmit.co/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ success: 'true' }) }));
    const blocked = async () => (await page.evaluate(() => window.__csp || []).catch(() => [])).forEach((c) => errs.push(`blocked by the Content Security Policy: ${c} (while ${step})`));
    // open a page (first noting what the page being left had blocked)
    const open = async (slug) => {
      if (page.url().startsWith('http')) await blocked();
      step = `loading ${slug || 'home'}`;
      await page.goto(root + path + slug, { waitUntil: 'load', timeout: 60000 });
      await page.evaluate(() => document.fonts.ready);
    };
    // scroll through the whole page, as a visitor would (photos load when they come near); note its width and fonts
    let over = 0; const fonts = new Set();
    const scrollThrough = async (slug) => {
      step = `scrolling through ${slug || 'home'}`;
      const vh = await page.evaluate(() => innerHeight), H = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= H; y += vh * 0.7) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(120); }
      await page.waitForTimeout(1500);
      const st = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')) }));
      over = Math.max(over, st.over); st.fonts.forEach((f) => fonts.add(f));
    };
    // every photo shown on the page has arrived (and in which format)
    const photos = () => page.waitForFunction(() => {
      const shown = [...document.querySelectorAll('picture img')].filter((i) => i.getClientRects().length);
      const r = shown.map((i) => ({ ok: i.complete && i.naturalWidth > 0, fmt: (i.currentSrc.match(/\.(avif|webp)/) || [])[1] }));
      return r.length && r.every((i) => i.ok) ? r : false;
    }, null, { timeout: 8000 }).then((h) => h.jsonValue(), () => null);
    const photoText = (imgs) => (imgs ? `${imgs.length}/${imgs.length} photos shown (${[...new Set(imgs.map((i) => i.fmt))].join('+')})` : 'some photos did not arrive within 8 s');

    // ---- home: the dunes drawing, then the menu
    await open('');
    const dunes = await page.evaluate(async () => {
      const url = (getComputedStyle(document.querySelector('.hero__dunes')).backgroundImage.match(/url\("?([^")]+)/) || [])[1];
      if (!url) return false;
      const img = new Image(); img.src = url;
      return img.decode().then(() => url.split('/').pop(), () => false);
    });
    const doc = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
    check(doc.lang === lang && doc.dir === (lang === 'ar' ? 'rtl' : 'ltr'), `${label}: page is ${doc.lang} ${doc.dir}`);
    check(dunes, `${label}: dunes drawing shown${dunes ? ` (${dunes})` : ''}`);
    await scrollThrough('');
    // the footer's social icons come from one shared file (assets/img/social.svg): each one is drawn
    const icons = await page.waitForFunction(() => {
      const uses = [...document.querySelectorAll('.social svg use')];
      const drawn = uses.filter((u) => { try { const r = u.getBBox(); return r.width > 5 && r.height > 5; } catch { return false; } }).length;
      return uses.length && drawn === uses.length ? `${drawn}/${uses.length}` : false;
    }, null, { timeout: 8000 }).then((h) => h.jsonValue(), () => null);
    check(icons, `${label}: social icons drawn from the shared file${icons ? ` (${icons})` : ''}`);
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(700);
    if (await page.isVisible('#menu-btn')) {
      // phones: the menu, with its list of services
      step = 'opening and closing the menu';
      await page.click('#menu-btn'); await page.waitForTimeout(1000);
      const open1 = await page.evaluate(() => document.body.classList.contains('menu-open') && !document.querySelector('#menu').hidden);
      await page.click('.menu__list > li:nth-child(2) .menu__toggle'); await page.waitForTimeout(500);
      const list = await page.evaluate(() => [...document.querySelectorAll('#menu-services a')].filter((a) => a.getBoundingClientRect().height > 0).length);
      await page.keyboard.press('Escape'); await page.waitForTimeout(1100);
      const closed = await page.evaluate(() => !document.body.classList.contains('menu-open') && document.querySelector('#menu').hidden);
      check(open1 && list === 6 && closed, `${label}: menu opens, shows its list of ${list} services, and closes`);
    } else {
      // laptop: the navbar's arrow opens the list of services; Escape closes it
      step = "opening and closing the navbar's list";
      await page.click('.nav__item:nth-child(2) .nav__toggle'); await page.waitForTimeout(600);
      const open1 = await page.evaluate(() => { const l = document.querySelector('#nav-services'), cs = getComputedStyle(l); return cs.visibility === 'visible' && +cs.opacity > 0.9 && l.querySelectorAll('a').length; });
      await page.mouse.move(5, 600); await page.keyboard.press('Escape'); await page.waitForTimeout(600);
      const closed = await page.evaluate(() => getComputedStyle(document.querySelector('#nav-services')).visibility === 'hidden');
      check(open1 === 6 && closed, `${label}: the navbar's arrow opens the list of services (${open1} pages) and Escape closes it`);
    }

    // ---- services: the six cards show once scrolled to; a service's page and its photo
    await open('services/');
    await scrollThrough('services/');
    const cards = await page.evaluate(() => [...document.querySelectorAll('.scard')].filter((c) => +getComputedStyle(c).opacity > 0.98).length);
    check(cards === 6, `${label}: services page: ${cards}/6 cards shown after scrolling through`);
    await open('services/sites-web-applications/');
    await scrollThrough('services/sites-web-applications/');
    const svcPhoto = await photos();
    check(!!svcPhoto && svcPhoto.length === 1, `${label}: a service's page: ${photoText(svcPhoto)}`);
    shooting = true; await page.evaluate(() => { scrollTo(0, 0); window.__shooting = true; }); await page.waitForTimeout(600);
    await page.screenshot({ path: `shots/engines-${name.toLowerCase()}-${lang}-${device.split(' ')[0].toLowerCase()}${device.includes('SE') ? '-se' : ''}.png` });
    await page.waitForTimeout(400);
    await page.evaluate(() => { window.__shooting = false; }); shooting = false;

    // ---- divisions, and a division's page with its photo
    await open('departements/');
    await scrollThrough('departements/');
    await open('departements/technologie/');
    await scrollThrough('departements/technologie/');
    const divPhoto = await photos();
    check(!!divPhoto && divPhoto.length === 1, `${label}: a division's page: ${photoText(divPhoto)}`);

    // ---- how we work: nothing more than looking at it
    await open('methode/');
    await scrollThrough('methode/');

    // ---- contact page: an empty send shows the errors; a filled one sends (mocked) and thanks the visitor
    await open('contact/');
    await scrollThrough('contact/');
    step = 'using the form';
    await page.evaluate(() => document.querySelector('#contact-form').scrollIntoView()); await page.waitForTimeout(900);
    await page.click('#contact-form button[type=submit]');
    const errors = await page.$$eval('.field__err', (e) => e.filter((x) => x.textContent.trim()).length);
    await page.fill('#f-name', 'Test Person'); await page.fill('#f-email', 'test@example.com');
    await page.locator('.topics label', { has: page.locator('input[value=web]') }).click();   // the visible topic, as a visitor taps it
    const topic = await page.isChecked('input[value=web]');
    await page.fill('#f-msg', 'We need a new company website.');
    await page.click('#contact-form button[type=submit]');
    const sent = await page.waitForFunction((w) => document.querySelector('#form-status').textContent.includes(w), SENT[lang], { timeout: 8000 }).then(() => true, () => false);
    check(errors === 4 && topic && sent, `${label}: form shows ${errors} errors when empty; a tapped topic ${topic ? 'is' : 'is NOT'} selected; it sends and says "${SENT[lang]}"`);

    // the globe opens the same page (contact) in the other language
    step = 'switching language';
    await blocked();
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(700);
    const want = lang === 'fr' ? /\/ar\/contact\/$/ : /^(?!.*\/ar\/).*\/contact\/$/;
    await Promise.all([page.waitForURL((u) => want.test(u.pathname), { timeout: 15000 }).catch(() => {}), page.click('a.lang__btn')]);
    await page.waitForLoadState('load');
    const other = await page.evaluate(() => ({ lang: document.documentElement.lang, path: location.pathname }));
    check(other.lang === (lang === 'fr' ? 'ar' : 'fr') && want.test(other.path), `${label}: the globe opens the ${lang === 'fr' ? 'Arabic' : 'French'} contact page (${other.path})`);
    await blocked();

    const wantFonts = lang === 'ar' ? ['Jakarta', 'Serif', 'Readex'] : ['Jakarta', 'Serif'];
    check(over <= 0, `${label}: nothing wider than the window on the 7 pages (${over}px)`);
    check(wantFonts.every((f) => fonts.has(f)), `${label}: fonts loaded (${[...fonts].join(', ')})`);
    check(!errs.length, `${label}: no errors and nothing blocked during all of the above${errs.length ? ': ' + [...new Set(errs)].join(' | ').slice(0, 500) : ''}`);
    await ctx.close();
  }
  await browser.close();
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
