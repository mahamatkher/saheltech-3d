// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// The site in Firefox and in WebKit (the engine of Safari on iPhone, iPad and Mac), French and Arabic:
// laptop window, phone-sized window, iPhone 13 and iPhone SE (WebKit with Safari's phone settings).
// For each, through the five pages: no errors and nothing blocked by the pages' Content Security
// Policy, nothing wider than the window, fonts and photos load; on the home page the 3D dunes start
// and the menu opens and closes; the divisions are pinned and slide sideways with their text fitting;
// the services cards stick (and on the laptop each service photo comes up into its frame with its
// card); the form checks its fields and sends (FormSubmit is mocked: no real email); and the globe
// opens the same page in the other language.
// Playwright's own Firefox and WebKit are needed. On this Windows PC, Windows Smart App Control
// blocks their Windows builds, so this test runs in WSL (Ubuntu): tests/wsl-browsers.sh sets
// everything up there and runs it. Screenshots go to shots/engines-*.png
// Run (in WSL, after tests/wsl-browsers.sh): . ~/pwdeps/env.sh && node tests/engines.mjs [http://localhost:5190/]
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

// where the divisions are: pinned or not, how far the cards moved, which card shows most, how faded the cards partly in view are,
// and whether every card's text fits
const divState = (page) => page.evaluate(() => {
  const s = document.querySelector('#divisions'), pin = s.querySelector('.divisions__pin');
  const m = getComputedStyle(document.querySelector('#div-track')).transform;
  const cards = [...document.querySelectorAll('.dcard')];
  const vis = cards.map((c) => { const r = c.getBoundingClientRect(); return Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) / r.width; });
  const card = vis.indexOf(Math.max(...vis));
  return {
    // (on phones the pin sticks above the top by the heading's height: its top is then minus that)
    pinned: s.classList.contains('is-pinned'), pinOff: Math.round(pin.getBoundingClientRect().top - (parseFloat(getComputedStyle(pin).top) || 0)), x: m === 'none' ? 0 : Math.round(new DOMMatrix(m).m41), card: card + 1,
    partOpacity: cards.filter((c, i) => vis[i] > 0.02 && vis[i] < 0.98).map((c) => +(+getComputedStyle(c).opacity).toFixed(2)),
    fits: [...document.querySelectorAll('.dcard:not(.dcard--end) .dcard__body')].every((b) => b.scrollHeight <= b.clientHeight + 1) && pin.getBoundingClientRect().bottom <= innerHeight + 1,
  };
});

for (const [name, type, launchOptions, sizes] of ENGINES) {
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
    // open one of the five pages (first noting what the page being left had blocked)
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
      const shown = [...document.querySelectorAll('picture img')].filter((i) => i.getClientRects().length && getComputedStyle(i.closest('.svc-media') || i).display !== 'none');
      const r = shown.map((i) => ({ ok: i.complete && i.naturalWidth > 0, fmt: (i.currentSrc.match(/\.(avif|webp)/) || [])[1] }));
      return r.length && r.every((i) => i.ok) ? r : false;
    }, null, { timeout: 8000 }).then((h) => h.jsonValue(), () => null);
    const photoText = (imgs) => (imgs ? `${imgs.length}/${imgs.length} photos shown (${[...new Set(imgs.map((i) => i.fmt))].join('+')})` : 'some photos did not arrive within 8 s');

    // ---- home: the 3D dunes, then the menu
    await open('');
    const dunes = await page.waitForFunction(() => document.querySelector('#dunes').classList.contains('is-ready'), null, { timeout: 10000 }).then(() => true, () => false);
    const doc = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
    check(doc.lang === lang && doc.dir === (lang === 'ar' ? 'rtl' : 'ltr'), `${label}: page is ${doc.lang} ${doc.dir}`);
    check(dunes, `${label}: 3D dunes started`);
    await scrollThrough('');
    step = 'opening and closing the menu';
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(700);
    await page.click('#menu-btn'); await page.waitForTimeout(1000);
    const open1 = await page.evaluate(() => document.body.classList.contains('menu-open') && !document.querySelector('#menu').hidden);
    await page.keyboard.press('Escape'); await page.waitForTimeout(1100);
    const closed = await page.evaluate(() => !document.body.classList.contains('menu-open') && document.querySelector('#menu').hidden);
    check(open1 && closed, `${label}: menu opens and closes`);

    // ---- divisions page: pinned, sliding sideways in order, text fitting, the next card fading in
    await open('departements/');
    await scrollThrough('departements/');
    const divPhotos = await photos();
    check(!!divPhotos, `${label}: divisions page: ${photoText(divPhotos)}`);
    // where the section starts, how far above the top its pin sticks (phones: the heading's height), and how much
    // scrolling the pinned cards take
    const { top, lift, length } = await page.evaluate(() => {
      const s = document.querySelector('#divisions'), pin = s.querySelector('.divisions__pin');
      return { top: s.getBoundingClientRect().top + scrollY, lift: -parseFloat(getComputedStyle(pin).top) || 0, length: s.offsetHeight - pin.offsetHeight };
    });
    step = 'scrolling through the divisions';
    const seq = [];
    for (const f of [0.05, 0.45, 0.85]) {
      await page.evaluate((y) => scrollTo(0, y), Math.round(top + lift + length * f));
      // wait until the cards reach the place this scroll position calls for: they glide there, and headless WebKit
      // draws only about 7 to 14 frames a second (a real Safari 60 to 120), so this can take a few seconds
      // (where they belong: the share of the scrolling done since the pin stuck, times the row's sideways distance)
      await page.waitForFunction((rtl) => {
        const s = document.querySelector('#divisions'), t = document.querySelector('#div-track'), pin = s.querySelector('.divisions__pin');
        const lift = -parseFloat(getComputedStyle(pin).top) || 0, length = s.offsetHeight - pin.offsetHeight;
        const m = getComputedStyle(t).transform, x = m === 'none' ? 0 : new DOMMatrix(m).m41;
        const done = Math.min(1, Math.max(0, (-s.getBoundingClientRect().top - lift) / (length || 1)));
        const want = (rtl ? 1 : -1) * done * Math.max(0, t.offsetWidth - innerWidth);
        return Math.abs(x - want) <= Math.max(4, Math.abs(want) * 0.02);
      }, lang === 'ar', { timeout: 12000, polling: 200 }).catch(() => {});
      seq.push(await divState(page));
      if (f === 0.45) {
        shooting = true; await page.evaluate(() => { window.__shooting = true; });
        await page.screenshot({ path: `shots/engines-${name.toLowerCase()}-${lang}-${device.split(' ')[0].toLowerCase()}${device.includes('SE') ? '-se' : ''}.png` });
        await page.waitForTimeout(400);
        await page.evaluate(() => { window.__shooting = false; }); shooting = false;
      }
    }
    const moved = seq.every((s, i) => i === 0 || Math.abs(s.x) > Math.abs(seq[i - 1].x)) && seq.every((s, i) => i === 0 || s.card >= seq[i - 1].card);
    check(seq.every((s) => s.pinned && Math.abs(s.pinOff) <= 1) && moved, `${label}: divisions pinned and sliding sideways (cards ${seq.map((s) => s.card).join(' > ')}, ${lang === 'ar' ? 'to the right' : 'to the left'}: ${seq.map((s) => s.x).join(' > ')} px)`);
    check(seq.every((s) => s.fits), `${label}: every division card's text fits`);
    // a card coming in from off screen is faded while partly in view (cards on screen before the row moves never are)
    const fade = Math.min(1, ...seq.flatMap((s) => s.partOpacity));
    check(fade < 1, `${label}: a card coming in from off screen fades in as it slides in (cards partly in view: ${seq.map((s) => s.partOpacity.join('/') || '-').join(' > ')})`);

    // ---- services page: the first card sticks while the page scrolls on (measured 300 and 450 px into the pile,
    // where it is stuck on every screen; short phones stick the pile higher, even partly above the top)
    await open('services/');
    await scrollThrough('services/');
    // the photos are in the frame beside the cards, shown on wide screens only
    if (device.startsWith('laptop')) { const p = await photos(); check(!!p, `${label}: services page: ${photoText(p)}`); }
    step = 'checking the services cards';
    const svc = await page.evaluate(async () => {
      const first = document.querySelector('.scard'), st = first.closest('.svc-stack').getBoundingClientRect().top + scrollY;
      scrollTo(0, st + 300); await new Promise((r) => setTimeout(r, 500)); const a = first.getBoundingClientRect().top;
      scrollTo(0, st + 450); await new Promise((r) => setTimeout(r, 500)); const b = first.getBoundingClientRect().top;
      return { a: Math.round(a), b: Math.round(b), pos: getComputedStyle(first).position };
    });
    check(svc.pos === 'sticky' && Math.abs(svc.a - svc.b) <= 2, `${label}: services cards stick (first card at ${svc.a} px, still ${svc.b} px after scrolling 150 px more)`);
    // each card is as tall as its own text; once the whole pile has stuck, nothing of the cards under the top one
    // shows below it (main.js trims them)
    step = 'checking the services pile';
    const pile = await page.evaluate(async () => {
      const cards = [...document.querySelectorAll('.scard')], last = cards[cards.length - 1], y0 = scrollY;
      const extra = cards.map((c) => { const t = c.querySelector('.scard__text'), ch = c.querySelector('.chips'); return Math.round(ch.offsetTop - t.offsetTop - t.offsetHeight - (parseFloat(getComputedStyle(c).rowGap) || 0)); });
      const r = last.getBoundingClientRect(), t = getComputedStyle(last).transform;
      const place = (r.top + r.bottom) / 2 - last.offsetHeight / 2 - (t === 'none' ? 0 : new DOMMatrix(t).m42) + scrollY;
      scrollTo(0, Math.round(place - parseFloat(getComputedStyle(last).top) + 2)); await new Promise((res) => setTimeout(res, 1500));
      const lr = last.getBoundingClientRect(), bottom = (lr.top + lr.bottom) / 2 + last.offsetHeight / 2;
      const bar = document.querySelector('#actionbar'), limit = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : innerHeight;
      const under = [];
      for (const fx of [0.12, 0.5, 0.88]) {
        const y = bottom + 12; if (y >= limit - 2) continue;
        const hit = document.elementFromPoint(lr.left + lr.width * fx, y), k = hit && hit.closest('.scard') ? cards.indexOf(hit.closest('.scard')) : -1;
        if (k >= 0 && k < cards.length - 1) under.push(k + 1);
      }
      scrollTo(0, y0); await new Promise((res) => setTimeout(res, 800));   // back where the next check expects the page
      return { extra, under };
    });
    check(pile.extra.every((g) => Math.abs(g) <= 4) && !pile.under.length, `${label}: service cards as tall as their text (extra space ${pile.extra.join('/')} px), nothing under the top card shows below it${pile.under.length ? ` (card ${pile.under.join(', ')} shows)` : ''}`);
    // laptop: the photos come up into the frame with their cards. Card 3 halfway between where cards appear (88%
    // down the window) and where it sticks: its photo should be half below its place, and the counter on 03 or 02
    if (device.startsWith('laptop')) {
      step = 'checking the services photos';
      await page.evaluate(() => {
        const c = document.querySelectorAll('.scard')[2], r = c.getBoundingClientRect(), t = getComputedStyle(c).transform;
        const place = (r.top + r.bottom) / 2 - c.offsetHeight / 2 - (t === 'none' ? 0 : new DOMMatrix(t).m42);
        const from = innerHeight * 0.88, stick = parseFloat(getComputedStyle(c).top);
        scrollTo(0, Math.round(scrollY + place - (from + stick) / 2));
      });
      const photo = await page.waitForFunction(() => {
        const pic = document.querySelectorAll('.svc-media picture')[2], fh = document.querySelector('.svc-media__frame').offsetHeight;
        const t = getComputedStyle(pic).transform, below = t === 'none' ? 0 : new DOMMatrix(t).m42 / fh;
        const count = document.querySelector('#svc-count').textContent;
        return Math.abs(below - 0.5) <= 0.06 && /^0[23]$/.test(count) ? { below: Math.round(below * 100), count } : false;
      }, null, { timeout: 8000, polling: 200 }).then((h) => h.jsonValue(), () => null);
      check(!!photo, `${label}: services photo 3 comes up with its card (${photo ? `${photo.below}% below its place halfway, counter ${photo.count}` : 'not where its card calls for'})`);
    }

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
    check(over <= 0, `${label}: nothing wider than the window on the 5 pages (${over}px)`);
    check(wantFonts.every((f) => fonts.has(f)), `${label}: fonts loaded (${[...fonts].join(', ')})`);
    check(!errs.length, `${label}: no errors and nothing blocked during all of the above${errs.length ? ': ' + [...new Set(errs)].join(' | ').slice(0, 500) : ''}`);
    await ctx.close();
  }
  await browser.close();
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
