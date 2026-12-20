// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// The site tested in different ways, beyond screen sizes, in French and Arabic:
//  1. phones, with a finger, on a processor four times slower than this computer: the bar of a section's
//     pages (sideways), the menu and its lists, a page opened from the menu
//  2. a slow 3G connection with that slow processor
//  3. data saver switched on
//  4. "reduce motion" switched on
//  5. JavaScript switched off
//  6. keyboard only
//  7. browser zoom at 200 %
//  8. other browsers: Microsoft Edge, Firefox and Safari's engine (WebKit)
//  9. the header: hidden while scrolling down, back with a white bar on scroll up, none over the menu,
//     and nothing Shift+Tab reaches ends up under it
// Each part opens the pages that have what it tests (a service's page for its photo, every page with
// JavaScript off...). The navbar's own test is tests/nav.mjs.
// Run: node tests/manners.mjs [http://localhost:5173/] [only some parts, e.g. 1,8]
// Screenshots go to shots/manners-*.png
import { chromium, firefox, webkit } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { SLUGS, nameOf } from './site-pages.mjs';
const root = process.argv[2] || 'http://localhost:5173/';
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const part = (n, title) => { const on = !only || only.includes(n); if (on) console.log(`\n== ${n}. ${title}`); return on; };
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const LANGS = [['fr', ''], ['ar', 'ar/']];
// the services page, a service's page, a division's page
const SVC = 'services/', SVC_PAGE = 'services/sites-web-applications/', DIV_PAGE = 'departements/technologie/';
mkdirSync('shots', { recursive: true });
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); return ok; };
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const chrome = await chromium.launch({ executablePath: CHROME, headless: true });

// a finger drag (touch down, move in steps, lift), like a real swipe: dx sideways, dy up the screen. Chrome's
// ready-made scroll gesture (Input.synthesizeScrollGesture) does not scroll pages in headless mode, so it is not used.
const swipe = async (cdp, page, x, y, dx, dy, steps = 12) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(x - (dx * i) / steps), y: Math.round(y - (dy * i) / steps) }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const errorsOf = (page) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text())); return errs; };

// ---------- 1. phones, with a finger ----------
if (part(1, "phones, with a finger (processor 4x slower): the bar of a section's pages, the menu and its lists")) {
  for (const [lang, path] of LANGS) for (const [w, h] of [[360, 740], [390, 844]]) {
    const label = `${lang} ${w}x${h}`;
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + 'services/videosurveillance-securite/', { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    // the bar of the services pages: longer than the screen, it scrolls sideways, with the open page's link in view
    const bar = () => page.evaluate(() => {
      const l = document.querySelector('.subnav__list'), r = l.querySelector('[aria-current="page"]').getBoundingClientRect(), b = l.getBoundingClientRect();
      return { wide: l.scrollWidth > l.clientWidth, inView: r.left >= b.left - 1 && r.right <= b.right + 1, x: Math.round(l.scrollLeft), y: Math.round(scrollY), mid: Math.round(b.top + b.height / 2) };
    });
    const b0 = await bar();
    check(b0.wide && b0.inView, `${label}: the bar of the services pages scrolls sideways, with the open page's link in view`);
    // a swipe towards its end (left in French, right in Arabic) moves the bar, not the page
    await swipe(cdp, page, Math.round(w / 2), b0.mid, (lang === 'ar' ? -1 : 1) * Math.round(w * 0.4), 0);
    await page.waitForTimeout(700);
    const b1 = await bar();
    check(b1.x !== b0.x && Math.abs(b1.y - b0.y) <= 2, `${label}: a sideways swipe on the bar moves it (${b0.x} > ${b1.x} px), not the page`);
    // the menu: open, its list of services opened, a service tapped: its page opens, without the menu
    await page.tap('#menu-btn'); await page.waitForTimeout(1300);
    const marked = await page.evaluate(() => document.querySelector('.menu__link[aria-current]')?.textContent.trim().replace(/\s+/g, ' '));
    await page.tap('.menu__list > li:nth-child(2) .menu__toggle'); await page.waitForTimeout(500);
    const links = await page.evaluate(() => [...document.querySelectorAll('#menu-services a')].filter((a) => a.getBoundingClientRect().height > 0).map((a) => a.hasAttribute('aria-current')));
    check(links.length === 6 && links.filter(Boolean).length === 1, `${label}: in the menu, Services is marked ("${marked}") and its list opens: ${links.length} pages, the open one marked`);
    await page.screenshot({ path: `shots/manners-menu-${lang}-${w}.png` });
    await Promise.all([page.waitForURL(/\/services\/voyages-visas\/$/, { timeout: 15000 }).catch(() => {}), page.tap('#menu-services li:last-child a')]);
    await page.waitForLoadState('load'); await page.waitForTimeout(800);
    const after = await page.evaluate(() => ({ path: location.pathname, menu: document.querySelector('#menu').hidden, h1: document.querySelector('h1').textContent.trim().replace(/\s+/g, ' ') }));
    check(/\/services\/voyages-visas\/$/.test(after.path) && after.menu, `${label}: tapping a service in the menu opens its page ("${after.h1}"), with the menu closed`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------- 2. slow 3G with a slow processor ----------
if (part(2, 'slow 3G (400 kbit/s, 400 ms) on a phone with a 4x slower processor, first visit')) {
  for (const [lang, path] of LANGS) {
    const ctx = await chrome.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 51200, uploadThroughput: 51200 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0; cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
    await page.addInitScript(() => { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
    const t0 = Date.now();
    await page.goto(root + path, { waitUntil: 'load', timeout: 180000 });
    const load = Date.now() - t0;
    await page.waitForTimeout(4000);
    const m = await page.evaluate(() => ({ fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0, lcp: window.__lcp || 0, lite: document.documentElement.classList.contains('lite') }));
    console.log(`     ${lang}: text on screen ${(m.fcp / 1000).toFixed(1)} s, largest text/image ${(m.lcp / 1000).toFixed(1)} s, fully loaded ${(load / 1000).toFixed(1)} s, ${kb(bytes)} downloaded before scrolling`);
    check(m.fcp > 0 && m.fcp < 6000, `${lang}: first text within 6 s on slow 3G (${(m.fcp / 1000).toFixed(1)} s)`);
    check(!errs.length, `${lang}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------- 3. data saver ----------
if (part(3, "data saver on (phones and browsers that ask for less data): home (no dunes drawing), services, a service's page (its photo only)")) {
  for (const [lang, path] of LANGS) for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) for (const slug of ['', SVC, SVC_PAGE]) {
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true, effectiveType: '4g', addEventListener() {}, removeEventListener() {} } }));
    const page = await ctx.newPage(); const errs = errorsOf(page);
    const got = []; page.on('requestfinished', async (r) => { try { const s = await r.sizes(); got.push({ u: r.url(), n: s.responseBodySize + s.responseHeadersSize }); } catch {} });
    await page.goto(root + path + slug, { waitUntil: 'load' }); await page.waitForTimeout(2500);
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= H; y += h * 0.6) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(150); }
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => { const d = document.querySelector('.hero__dunes'); return { lite: document.documentElement.classList.contains('lite'), dunes: d ? getComputedStyle(d).backgroundImage : 'none' }; });
    const label = `${lang} ${nameOf(slug)} ${w}x${h}`;
    const photos = got.filter((g) => /\/assets\/img\//.test(g.u)).length;
    check(st.lite && st.dunes === 'none', `${label}: light mode on${slug ? '' : ', no dunes drawing'}`);
    check(!got.some((g) => /dunes-/.test(g.u)) && photos === (slug === SVC_PAGE ? 1 : 0), `${label}: no dunes drawing, ${photos} photo${photos === 1 ? '' : 's'} downloaded`);
    console.log(`     ${label}: whole page scrolled: ${kb(got.reduce((a, g) => a + g.n, 0))} in ${got.length} files`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------- 4. reduce motion ----------
if (part(4, '"reduce motion" on: nothing fades or slides in, the navbar list and the menu appear at once')) {
  for (const [lang, path] of LANGS) for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
    const label = `${lang} ${w}x${h}`;
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + SVC, { waitUntil: 'load' }); await page.waitForTimeout(1200);
    // the cards lower down: shown in place before the page is scrolled to them
    const cards = await page.evaluate(() => [...document.querySelectorAll('.scard')].map((c) => getComputedStyle(c).opacity === '1' && getComputedStyle(c).transform === 'none'));
    check(cards.length === 6 && cards.every(Boolean), `${label}: the six service cards are in place from the start (${cards.filter(Boolean).length}/${cards.length})`);
    // the list or the menu, 80 ms after it is asked for: already fully there
    let there;
    if (touch) {
      await page.tap('#menu-btn'); await page.waitForTimeout(80);
      there = await page.evaluate(() => [...document.querySelectorAll('.menu__link')].every((a) => getComputedStyle(a).transform === 'none'));
    } else {
      await page.hover('.nav__item:nth-child(2) .nav__link'); await page.waitForTimeout(80);
      there = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('#nav-services')); return s.opacity === '1' && s.transform === 'none'; });
    }
    await page.screenshot({ path: `shots/manners-reduced-${lang}-${w}.png` });
    check(there, `${label}: the ${touch ? 'menu' : "navbar's list of services"} shows at once, without sliding in`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------- 5. JavaScript off ----------
if (part(5, `JavaScript switched off: everything still readable, on the ${SLUGS.length} pages`)) {
  for (const [lang, path] of LANGS) for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    const hidden = [];
    // phones show a card's number and name only (the rest is on its page), and the Menu button instead of the navbar
    const sel = ['.hero__title, .hero__lead, .statement__text, .fact, .h2, .crumbs, .explore__list a, .scard__name, .dcard h2, .subnav a, .service__lead, .division__lead, .division__list li, .service__text .chips li, .step h2, .step h3, .step p, .mission__text, .contact__dl, .brief__more, .brief__lead, .brief__duo p, .brief__values li, .brief__card h3, .brief__card p, .brief__dl, .form .field, .topics label, .next__link, .footer__grid',
      w > 743 ? '.nav__link' : '', w > 680 ? '.scard__text, .dcard p, .dcard li' : ''].filter(Boolean).join(', ');
    for (const slug of SLUGS) {
      // (the title block's opening fade takes 1.35 s, also without JavaScript)
      await page.goto(root + path + slug, { waitUntil: 'load' }); await page.waitForTimeout(1800);
      hidden.push(...(await page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => {
        let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity;
        return o < 0.9 || e.getBoundingClientRect().height < 4 || getComputedStyle(e).visibility !== 'visible';
      }).map((e) => e.className || e.tagName), sel)).map((x) => `${nameOf(slug)}: ${x}`));
    }
    check(!hidden.length, `${lang} ${w}x${h}: all text visible on the ${SLUGS.length} pages${hidden.length ? ' - hidden: ' + [...new Set(hidden)].join(', ') : ''}`);
    await ctx.close();
  }
}

// ---------- 6. keyboard only ----------
if (part(6, 'keyboard only (Tab through the home page, the services page and the contact page)')) {
  for (const [lang0, path] of LANGS) for (const slug of ['', SVC, 'contact/']) {
    const lang = `${lang0} ${nameOf(slug)}`;
    const ctx = await chrome.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + slug, { waitUntil: 'load' }); await page.waitForTimeout(1500);
    const bad = [], names = []; let stops = 0;
    for (let i = 0; i < 90; i++) {
      await page.keyboard.press('Tab'); await page.waitForTimeout(450);
      const f = await page.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return null;
        const again = e.hasAttribute('data-kb'); e.setAttribute('data-kb', '');   // marks elements already reached
        const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
        let ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 || cs.boxShadow !== 'none';
        const card = e.closest('.scard, .dcard');   // a card's link rings the whole card
        if (!ring && card) ring = getComputedStyle(card).outlineStyle !== 'none';
        if (!ring && /^(INPUT|TEXTAREA)$/.test(e.tagName)) {   // form fields show focus with a blue underline instead of a ring
          const on = cs.borderBottomColor; e.style.transition = 'none'; e.blur(); const off = getComputedStyle(e).borderBottomColor; e.focus(); e.style.transition = '';
          ring = on !== off;
        }
        return { again, text: (e.getAttribute('aria-label') || e.textContent || e.name || '').trim().replace(/\s+/g, ' ').slice(0, 24), on: r.width > 0 && r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, ring, hidden: !!e.closest('[aria-hidden="true"], .hp') };
      });
      if (!f) continue;
      if (f.again) break;   // back at the start
      stops++; names.push(f.text);
      if (f.hidden) continue;   // the anti-spam field is skipped by tabindex=-1; anything else here would be a bug
      if (!f.on || !f.ring) bad.push(`"${f.text}" ${!f.on ? 'off screen' : 'no focus ring'}`);
    }
    check(stops > 10, `${lang}: ${stops} places reached with Tab: ${names.join(' | ')}`);
    check(!bad.length, `${lang}: every focused item is on screen with a visible focus ring${bad.length ? ' - ' + bad.join('; ') : ''}`);
    check(!errs.length, `${lang}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------- 7. browser zoom 200 % ----------
if (part(7, 'browser zoom 200 % (a 1440x900 laptop shows a 720x450 page, 1366x768 shows 683x384)')) {
  for (const [lang, path] of LANGS) for (const [w, h] of [[720, 450], [683, 384]]) {
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    let over = 0, menu = true;
    for (const slug of SLUGS) {
      await page.goto(root + path + slug, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
      over = Math.max(over, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
      menu = menu && await page.isVisible('#menu-btn');
    }
    await page.screenshot({ path: `shots/manners-zoom-${lang}-${w}.png` });
    check(over <= 0, `${lang} ${w}x${h}: nothing wider than the window on the ${SLUGS.length} pages (${over}px)`);
    check(menu, `${lang} ${w}x${h}: the Menu button shows (the navbar needs 744px)`);
    check(!errs.length, `${lang} ${w}x${h}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------- 8. other browsers ----------
if (part(8, 'other browsers: Microsoft Edge, Firefox, Safari engine (WebKit)')) {
  // Playwright's own Firefox and WebKit builds are not signed: Windows Smart App Control blocks them
  // (Code Integrity events 3033/3077). Then they are reported as skipped, not as a fault of the site.
  const engines = [['Edge', () => chromium.launch({ executablePath: EDGE, headless: true })], ['Firefox', () => firefox.launch({ headless: true, timeout: 30000 })], ['WebKit', () => webkit.launch({ headless: true, timeout: 30000 })]];
  for (const [name, launch] of engines) {
    let br;
    try { br = await launch(); } catch (e) { console.log(`skip ${name}: could not start on this computer (${e.message.split('\n')[0].slice(0, 90)})`); continue; }
    for (const [lang, path] of LANGS) for (const [w, h] of [[1440, 900], [390, 844]]) for (const slug of ['', SVC, SVC_PAGE, DIV_PAGE]) {
      const ctx = await br.newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage(); const errs = errorsOf(page);
      await page.goto(root + path + slug, { waitUntil: 'load', timeout: 60000 }); await page.waitForTimeout(1500);
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= H; y += h * 0.7) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(120); }
      await page.waitForTimeout(1500);
      const st = await page.evaluate(async () => {
        await document.fonts.ready;
        const imgs = [...document.querySelectorAll('picture img')].filter((i) => i.getClientRects().length);
        return {
          over: document.documentElement.scrollWidth - innerWidth,
          fonts: ['Serif', 'Jakarta'].every((f) => document.fonts.check(`16px ${f}`)) && [...document.fonts].some((f) => f.status === 'loaded'),
          imgs: imgs.map((i) => ({ ok: i.complete && i.naturalWidth > 0, fmt: (i.currentSrc.match(/\.(avif|webp)/) || [])[1] })),
        };
      });
      // errors so far: a screenshot in WebKit adds a style of Playwright's own, which the pages' Content
      // Security Policy refuses (as it should), so the screenshot comes after this
      const errsSeen = [...errs];
      await page.screenshot({ path: `shots/manners-${name.toLowerCase()}-${lang}-${nameOf(slug)}-${w}.png` });
      const fmts = [...new Set(st.imgs.map((i) => i.fmt))].join('+') || 'none';
      const label = `${name} ${lang} ${nameOf(slug)} ${w}x${h}`;
      check(st.over <= 0, `${label}: nothing wider than the window`);
      // photos: a service's and a division's page show one each
      if (slug === SVC_PAGE || slug === DIV_PAGE) check(st.imgs.length === 1 && st.imgs.every((i) => i.ok), `${label}: ${st.imgs.filter((i) => i.ok).length}/${st.imgs.length} photo shown (${fmts})`);
      check(st.fonts, `${label}: fonts loaded`);
      check(!errsSeen.length, `${label}: no errors${errsSeen.length ? ': ' + errsSeen.join(' | ') : ''}`);
      await ctx.close();
    }
    await br.close();
  }
}

// ---------- 9. the header ----------
if (part(9, 'the header (scrolling down and up, the menu, Shift+Tab)')) {
  const hdr = (page) => page.evaluate(() => { const h = document.querySelector('#header'); return { hidden: h.classList.contains('is-hidden'), bar: getComputedStyle(h).backgroundColor !== 'rgba(0, 0, 0, 0)', y: Math.round(scrollY) }; });
  for (const [lang, path] of LANGS) {
    for (const [w, h, mobile] of [[390, 844, true], [1440, 900, false]]) {
      const label = `${lang} ${w}x${h}`;
      const ctx = await chrome.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
      const page = await ctx.newPage(); const errs = errorsOf(page);
      await page.goto(root + path + SVC, { waitUntil: 'load' }); await page.waitForTimeout(1500);
      let s = await hdr(page);
      check(!s.hidden && !s.bar, `${label}: at the top the header shows, with no bar`);
      // the wheel, down into the service cards, then a little back up
      const target = await page.evaluate(() => document.querySelector('.sgrid').getBoundingClientRect().top + scrollY + 300);
      await page.mouse.move(w / 2, h / 2);
      for (let at = 0; at < target; at += 200) { await page.mouse.wheel(0, 200); await page.waitForTimeout(30); }
      await page.waitForTimeout(700);
      s = await hdr(page);
      check(s.hidden, `${label}: hidden while scrolling down (at ${s.y}px)`);
      await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await page.waitForTimeout(700);
      s = await hdr(page);
      check(s.hidden, `${label}: still hidden after the page measured itself again without scrolling`);
      for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(40); }
      await page.waitForTimeout(900);
      s = await hdr(page);
      check(!s.hidden && s.bar, `${label}: back on scroll up, with its white bar (the text runs under the bar, not through the logo)`);
      if (mobile) {
        await page.click('#menu-btn'); await page.waitForTimeout(1200);
        const open = await hdr(page);
        await page.click('#menu-btn'); await page.waitForTimeout(300);
        const closing = await hdr(page);
        await page.waitForTimeout(1300);
        const closed = await hdr(page);
        check(!open.bar && !closing.bar && closed.bar, `${label}: no bar over the menu while it is open or closing, the bar back once it has closed`);
      } else {
        // Shift+Tab from the bottom of the page up: the page scrolls up, so the header comes back; what has focus stays below it
        await page.keyboard.press('End'); await page.waitForTimeout(800);
        await page.evaluate(() => { const all = [...document.querySelectorAll('a[href], button, input, textarea')].filter((e) => e.offsetParent && !e.closest('[aria-hidden="true"], .hp, #header, .menu')); all[all.length - 1].focus(); });
        await page.waitForTimeout(500);
        const under = [], tops = []; let n = 0;
        for (let i = 0; i < 30; i++) {
          await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(700);
          const f = await page.evaluate(() => {
            const e = document.activeElement, hd = document.querySelector('#header');
            if (!e || e === document.body || hd.contains(e) || getComputedStyle(e).position === 'fixed') return null;
            const r = e.getBoundingClientRect();
            return { text: (e.getAttribute('aria-label') || e.textContent || e.name || '').trim().replace(/\s+/g, ' ').slice(0, 24), shown: !hd.classList.contains('is-hidden'), top: Math.round(r.top), hb: hd.offsetHeight };
          });
          if (!f) continue;
          n++; tops.push(f.top);
          if (f.shown && f.top < f.hb) under.push(`"${f.text}" top ${f.top}px, header ${f.hb}px`);
        }
        check(n >= 10 && !under.length, `${label}: ${n} items reached with Shift+Tab, none under the header (tops ${Math.min(...tops)} to ${Math.max(...tops)}px)${under.length ? ' - under: ' + under.join('; ') : ''}`);
      }
      check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
      await ctx.close();
    }
  }
}

await chrome.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
