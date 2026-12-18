// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// The site tested in different ways, beyond screen sizes, in French and Arabic:
//  1. a finger swiping through the three divisions on phones (pinned, moving sideways, as on laptops),
//     on a phone processor four times slower than this computer
//  2. a slow 3G connection with that slow processor
//  3. data saver switched on
//  4. "reduce motion" switched on
//  5. JavaScript switched off
//  6. keyboard only
//  7. browser zoom at 200 %
//  8. other browsers: Microsoft Edge, Firefox and Safari's engine (WebKit)
//  9. the header: hidden while scrolling down, back with a white bar on scroll up, none over the menu,
//     and nothing Shift+Tab reaches ends up under it
// Each part opens the page that has what it tests (the divisions page for the pinned cards, the
// services page for the photos, all five pages with JavaScript off...).
// Run: node tests/manners.mjs [http://localhost:5173/] [only some parts, e.g. 1,8]
// Screenshots go to shots/manners-*.png
import { chromium, firefox, webkit } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const root = process.argv[2] || 'http://localhost:5173/';
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const part = (n, title) => { const on = !only || only.includes(n); if (on) console.log(`\n== ${n}. ${title}`); return on; };
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const LANGS = [['fr', ''], ['ar', 'ar/']];
// the five pages (each language): home, services, divisions, how we work, contact
const PAGES = ['', 'services/', 'departements/', 'methode/', 'contact/'];
const DIV = 'departements/', SVC = 'services/';
mkdirSync('shots', { recursive: true });
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); return ok; };
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const chrome = await chromium.launch({ executablePath: CHROME, headless: true });

// where the divisions are: pinned or not, how far the cards moved, which card shows most, the progress bar
const divState = (page) => page.evaluate(() => {
  const s = document.querySelector('#divisions'), pin = s.querySelector('.divisions__pin');
  const m = getComputedStyle(document.querySelector('#div-track')).transform;
  const vis = [...document.querySelectorAll('.dcard')].map((c) => { const r = c.getBoundingClientRect(); return Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) / r.width; });
  const bm = getComputedStyle(document.querySelector('#div-progress')).transform;
  // pinOff: how far the pin is from where it sticks (phones: above the top by the heading's height); 0 while held
  return { pinned: s.classList.contains('is-pinned'), pinTop: Math.round(pin.getBoundingClientRect().top), pinOff: Math.round(pin.getBoundingClientRect().top - (parseFloat(getComputedStyle(pin).top) || 0)), x: m === 'none' ? 0 : Math.round(new DOMMatrix(m).m41), card: vis.indexOf(Math.max(...vis)) + 1, bar: bm === 'none' ? 0 : +new DOMMatrix(bm).a.toFixed(2) };
});
// where the divisions section starts, how far above the top its pin sticks (phones: the heading's height),
// and how much scrolling the pinned cards take
// (measured by the page in its first frames: wait until the section is pinned)
const divScroll = async (page) => {
  await page.waitForFunction(() => document.querySelector('#divisions').classList.contains('is-pinned'), null, { timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(300);
  return page.evaluate(() => {
    const s = document.querySelector('#divisions'), pin = s.querySelector('.divisions__pin');
    return { top: s.getBoundingClientRect().top + scrollY, lift: -parseFloat(getComputedStyle(pin).top) || 0, length: s.offsetHeight - pin.offsetHeight };
  });
};
// a finger drag up the screen (touch down, move in steps, lift), like a real swipe. Chrome's ready-made
// scroll gesture (Input.synthesizeScrollGesture) does not scroll pages in headless mode, so it is not used.
const swipe = async (cdp, page, x, y, dist, steps = 12) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: Math.round(y - (dist * i) / steps) }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const errorsOf = (page) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text())); return errs; };

// ---------- 1. finger swipes through the divisions ----------
if (part(1, 'finger swipes through the three divisions on phones (processor 4x slower)')) {
  for (const [lang, path] of LANGS) for (const [w, h] of [[360, 740], [390, 844]]) {
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + DIV, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => scrollTo(0, document.querySelector('#divisions').getBoundingClientRect().top + scrollY - innerHeight * 0.6));
    await page.waitForTimeout(700);
    await page.evaluate(() => { window.__f = []; let last = performance.now(); const f = (t) => { window.__f.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const seq = [];
    for (let i = 0; i < 40; i++) {
      await swipe(cdp, page, Math.round(w / 2), Math.round(h * 0.75), Math.round(h * 0.25));
      await page.waitForTimeout(700);
      const st = await divState(page); seq.push(st);
      if (seq.length === 6) await page.screenshot({ path: `shots/manners-swipe-${lang}-${w}.png` });
      if (st.pinTop < -h) break;
    }
    // then back up: the cards return in reverse order
    const back = [];
    for (let i = 0; i < 40; i++) {
      await swipe(cdp, page, Math.round(w / 2), Math.round(h * 0.3), -Math.round(h * 0.25));
      await page.waitForTimeout(700);
      const st = await divState(page); back.push(st);
      if (st.pinTop > h * 0.3) break;
    }
    const frames = await page.evaluate(() => window.__f.slice(2).sort((a, b) => a - b));
    const p95 = frames[Math.floor(frames.length * 0.95)] || 0, slow = frames.filter((f) => f > 50).length;
    const held = seq.filter((s) => s.pinned && Math.abs(s.pinOff) <= 1);
    const order = seq.map((s) => s.card);   // the card most in view at each swipe: as the section arrives, while held, as it leaves
    const inOrder = order.every((c, i) => i === 0 || c >= order[i - 1]);
    const label = `${lang} ${w}x${h}`;
    check(held.length >= 3, `${label}: section held on screen for ${held.length} swipes while the cards moved sideways`);
    check(inOrder && [1, 2, 3, 4].every((c) => order.includes(c)), `${label}: cards came in order ${[...new Set(order)].join(' > ')} (4 = "${lang === 'fr' ? 'Un interlocuteur' : 'جهة تواصل واحدة'}" card)`);
    const bars = held.map((s) => s.bar), after = seq[seq.length - 1].bar;
    check(bars.every((b, i) => i === 0 || b >= bars[i - 1]) && after >= 0.98, `${label}: progress bar grew with the cards (${bars.join(' > ')}) and was full after the section (${after})`);
    check(seq[seq.length - 1].pinTop < 0, `${label}: the page carried on to the next section after the last card`);
    const backOrder = back.map((s) => s.card);
    check(back.some((s) => s.pinned && Math.abs(s.pinOff) <= 1) && backOrder.every((c, i) => i === 0 || c <= backOrder[i - 1]) && [4, 3, 2, 1].every((c) => backOrder.includes(c)) && back[back.length - 1].bar <= 0.02,
      `${label}: swiping back up returned the cards in reverse (${[...new Set(backOrder)].join(' > ')}) and emptied the bar`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    console.log(`     after each swipe (section top px / card in view / bar): ${seq.map((s) => `${s.pinTop}/${s.card}/${s.bar}`).join('  ')}`);
    console.log(`     smoothness: ${frames.length} frames, 95% under ${p95.toFixed(0)} ms, ${slow} frames over 50 ms`);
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
if (part(3, 'data saver on (phones and browsers that ask for less data): home (3D) and services (photos)')) {
  for (const [lang, path] of LANGS) for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) for (const slug of ['', SVC]) {
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true, effectiveType: '4g', addEventListener() {}, removeEventListener() {} } }));
    const page = await ctx.newPage(); const errs = errorsOf(page);
    const got = []; page.on('requestfinished', async (r) => { try { const s = await r.sizes(); got.push({ u: r.url(), n: s.responseBodySize + s.responseHeadersSize }); } catch {} });
    await page.goto(root + path + slug, { waitUntil: 'load' }); await page.waitForTimeout(2500);
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= H; y += h * 0.6) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(150); }
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => { const c = document.querySelector('.hero__canvas'); return { lite: document.documentElement.classList.contains('lite'), canvas: c ? getComputedStyle(c).display : 'none' }; });
    const label = `${lang} ${slug || 'home'} ${w}x${h}`;
    check(st.lite && st.canvas === 'none', `${label}: light mode on${slug ? '' : ', 3D dunes off'}`);
    check(!got.some((g) => /scene\.js/.test(g.u)) && !got.some((g) => /svc-/.test(g.u)), `${label}: no 3D script and no service photos downloaded`);
    console.log(`     ${label}: whole page scrolled: ${kb(got.reduce((a, g) => a + g.n, 0))} in ${got.length} files`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------- 4. reduce motion ----------
if (part(4, '"reduce motion" on: no pinning; the division cards scroll sideways on their own')) {
  for (const [lang, path] of LANGS) for (const [w, h, touch] of [[1440, 900, false], [390, 844, true], [320, 568, true]]) {
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + DIV, { waitUntil: 'load' }); await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelector('#divisions').scrollIntoView());
    await page.waitForTimeout(600);
    const st = await page.evaluate(async () => {
      const t = document.querySelector('#div-track'), cs = getComputedStyle(t);
      const seen = [];
      for (const c of document.querySelectorAll('.dcard')) {   // bring each card into view inside the row, as a swipe would
        t.scrollLeft += c.getBoundingClientRect().left - (innerWidth - c.offsetWidth) / 2;
        await new Promise((r) => setTimeout(r, 300));
        const r = c.getBoundingClientRect();
        seen.push(r.left >= -2 && r.right <= innerWidth + 2);
      }
      const cut = [...document.querySelectorAll('.dcard:not(.dcard--end) .dcard__body')].filter((b) => b.scrollHeight > b.clientHeight + 1).length;
      return { pinned: document.querySelector('#divisions').classList.contains('is-pinned'), overflow: cs.overflowX, scrolls: t.scrollWidth > t.clientWidth, seen, cut };
    });
    await page.screenshot({ path: `shots/manners-reduced-${lang}-${w}.png` });
    const label = `${lang} ${w}x${h}`;
    check(!st.pinned && st.overflow === 'auto' && st.scrolls, `${label}: not pinned, the row of cards scrolls sideways`);
    check(st.seen.every(Boolean), `${label}: every card can be brought fully into view (${st.seen.filter(Boolean).length}/${st.seen.length})`);
    check(!st.cut, `${label}: every card's text fits (${st.cut} cut)`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------- 5. JavaScript off ----------
if (part(5, 'JavaScript switched off: everything still readable, on the five pages')) {
  for (const [lang, path] of LANGS) for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await chrome.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    const hidden = [];
    let cardsReach = false;
    for (const slug of PAGES) {
      await page.goto(root + path + slug, { waitUntil: 'load' }); await page.waitForTimeout(1800);
      hidden.push(...(await page.evaluate(() => {
        const sel = '.hero__title, .hero__lead, .statement__text, .fact, .h2, .crumbs, .explore__list a, .scard__name, .scard__text, .dcard h2, .dcard p, .dcard li, .step h2, .step p, .mission__text, .contact__dl, .form .field, .topics label, .next__link, .footer__grid';
        return [...document.querySelectorAll(sel)].filter((e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o < 0.9 || e.getBoundingClientRect().height < 4 || getComputedStyle(e).visibility !== 'visible'; }).map((e) => e.className || e.tagName);
      })).map((x) => `${slug || 'home'}: ${x}`));
      if (slug === DIV) cardsReach = await page.evaluate(() => { const t = document.querySelector('#div-track'); return t.scrollWidth <= t.clientWidth + 2 || getComputedStyle(t).overflowX === 'auto'; });
    }
    check(!hidden.length, `${lang} ${w}x${h}: all text visible on the ${PAGES.length} pages${hidden.length ? ' - hidden: ' + [...new Set(hidden)].join(', ') : ''}`);
    check(cardsReach, `${lang} ${w}x${h}: division cards reachable (row scrolls sideways)`);
    await ctx.close();
  }
}

// ---------- 6. keyboard only ----------
if (part(6, 'keyboard only (Tab through the home page and the contact page)')) {
  for (const [lang0, path] of LANGS) for (const slug of ['', 'contact/']) {
    const lang = `${lang0} ${slug || 'home'}`;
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
    let over = 0;
    for (const slug of [...PAGES.filter((p) => p !== DIV), DIV]) {   // the divisions page last: its cards are checked next
      await page.goto(root + path + slug, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200);
      over = Math.max(over, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    }
    const { top, lift, length } = await divScroll(page);
    const fits = [];
    for (const f of [0.05, 0.4, 0.75]) {
      await page.evaluate((y) => scrollTo(0, y), Math.round(top + lift + length * f)); await page.waitForTimeout(900);
      fits.push(await page.evaluate(() => [...document.querySelectorAll('.dcard:not(.dcard--end) .dcard__body')].every((b) => b.scrollHeight <= b.clientHeight + 1) && document.querySelector('.divisions__pin').getBoundingClientRect().bottom <= innerHeight + 1));
    }
    const st = await divState(page);
    await page.screenshot({ path: `shots/manners-zoom-${lang}-${w}.png` });
    check(over <= 0, `${lang} ${w}x${h}: nothing wider than the window on the ${PAGES.length} pages (${over}px)`);
    check(st.pinned && fits.every(Boolean), `${lang} ${w}x${h}: divisions pinned and every card's text fits`);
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
    for (const [lang, path] of LANGS) for (const [w, h] of [[1440, 900], [390, 844]]) for (const slug of ['', SVC, DIV]) {
      const ctx = await br.newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage(); const errs = errorsOf(page);
      await page.goto(root + path + slug, { waitUntil: 'load', timeout: 60000 }); await page.waitForTimeout(1500);
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= H; y += h * 0.7) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(120); }
      await page.waitForTimeout(1500);
      const st = await page.evaluate(async () => {
        await document.fonts.ready;
        const imgs = [...document.querySelectorAll('picture img')].filter((i) => i.getBoundingClientRect().width > 0 || getComputedStyle(i.closest('.svc-media') || document.body).display !== 'none');
        const shown = imgs.filter((i) => i.offsetParent !== null || i.closest('.svc-media__frame'));
        return {
          over: document.documentElement.scrollWidth - innerWidth,
          fonts: ['Serif', 'Jakarta'].every((f) => document.fonts.check(`16px ${f}`)) && [...document.fonts].some((f) => f.status === 'loaded'),
          imgs: shown.map((i) => ({ ok: i.complete && i.naturalWidth > 0, fmt: (i.currentSrc.match(/\.(avif|webp)/) || [])[1] })),
        };
      });
      let div = null;
      if (slug === DIV) {
        const { top, lift, length } = await divScroll(page);
        await page.evaluate((y) => scrollTo(0, y), Math.round(top + lift + length * 0.45)); await page.waitForTimeout(1500);
        div = await divState(page);
      }
      // errors so far: a screenshot in WebKit adds a style of Playwright's own, which the pages' Content
      // Security Policy refuses (as it should), so the screenshot comes after this
      const errsSeen = [...errs];
      await page.screenshot({ path: `shots/manners-${name.toLowerCase()}-${lang}-${slug.replace('/', '') || 'home'}-${w}.png` });
      const fmts = [...new Set(st.imgs.map((i) => i.fmt))].join('+') || 'none';
      const label = `${name} ${lang} ${slug || 'home'} ${w}x${h}`;
      check(st.over <= 0, `${label}: nothing wider than the window`);
      // photos: the divisions always; the services on wide screens only (phones and tablets show none)
      if (slug === DIV || (slug === SVC && w > 1000)) check(st.imgs.length > 0 && st.imgs.every((i) => i.ok), `${label}: ${st.imgs.filter((i) => i.ok).length}/${st.imgs.length} photos shown (${fmts})`);
      check(st.fonts, `${label}: fonts loaded`);
      if (div) check(div.pinned && Math.abs(div.pinOff) <= 1 && div.x !== 0, `${label}: divisions pinned and moved sideways (card ${div.card} in view, bar ${div.bar})`);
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
      // the wheel, down into the services (the services page), then a little back up
      const target = await page.evaluate(() => document.querySelector('.svc-stack').getBoundingClientRect().top + scrollY + 900);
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
      await page.click('#menu-btn'); await page.waitForTimeout(1200);
      const open = await hdr(page);
      await page.click('#menu-btn'); await page.waitForTimeout(300);
      const closing = await hdr(page);
      await page.waitForTimeout(1300);
      const closed = await hdr(page);
      check(!open.bar && !closing.bar && closed.bar, `${label}: no bar over the menu while it is open or closing, the bar back once it has closed`);
      if (!mobile) {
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
    // a laptop too short for the divisions' heading to start below the header: over the pinned cards the
    // header stays hidden, also on scroll up (as on phones), and comes back above the section
    const label = `${lang} 1280x610`;
    const ctx = await chrome.newContext({ viewport: { width: 1280, height: 610 } });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + DIV, { waitUntil: 'load' }); await page.waitForTimeout(1500);
    const wheelTo = async (target) => {
      let at = await page.evaluate(() => scrollY);
      while (Math.abs(target - at) > 100) { await page.mouse.wheel(0, Math.max(-200, Math.min(200, target - at))); await page.waitForTimeout(30); at = await page.evaluate(() => scrollY); }
    };
    await page.mouse.move(640, 300);
    const sec = await page.evaluate(() => { const d = document.querySelector('#divisions'); return { top: d.getBoundingClientRect().top + scrollY, h: d.offsetHeight }; });
    await wheelTo(sec.top + sec.h * 0.4); await page.waitForTimeout(600);
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(40); }
    await page.waitForTimeout(900);
    const over = await hdr(page);
    const headTop = await page.evaluate(() => Math.round(document.querySelector('.divisions__head').getBoundingClientRect().top));
    await wheelTo(Math.max(0, sec.top - 400)); await page.waitForTimeout(900);
    const above = await hdr(page);
    check(over.hidden && !above.hidden, `${label}: over the pinned divisions the header stays hidden on scroll up (their heading starts at ${headTop}px, under the 96px header), back above the section`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}

await chrome.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
