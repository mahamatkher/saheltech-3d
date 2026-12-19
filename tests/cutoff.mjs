// Looks for text cut off anywhere on every page (letters reaching outside a box that hides overflow), on six
// screen sizes in both languages, also with the menu and its lists open (phones) or the navbar's drop-down lists
// open (wider screens). It measures the letters themselves, so tight headline line spacing does not count as a cut.
// Run: node tests/cutoff.mjs [http://localhost:5173/] [fr|ar]
import { chromium } from 'playwright-core';
import { SLUGS, nameOf } from './site-pages.mjs';
const base = process.argv[2] || 'http://localhost:5173/';
const sizes = [[1366, 657], [1920, 947], [768, 1024, 1], [390, 844, 1], [360, 740, 1], [844, 390, 1]];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });

const measure = (inside) => {
  const out = [];
  const scope = inside ? document.querySelector(inside) : document.body;
  const hides = (cs) => /hidden|clip/.test(cs.overflowX + cs.overflowY);
  for (const box of scope.querySelectorAll('*')) {
    const cs = getComputedStyle(box);
    if (!hides(cs) || box.clientHeight < 2 || box.clientWidth < 2) continue;
    if (!box.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    if (box.closest('.marquee, .subnav__list, .hero__canvas')) continue; // scroll sideways by design
    if (box.matches('.scard__text')) continue; // a service card shows the first four lines of the text by design (all of it is on the service's page)
    const br = box.getBoundingClientRect();
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      const rects = [...range.getClientRects()];
      if (!rects.length) continue;
      const name = box.tagName.toLowerCase() + (box.id ? '#' + box.id : '') + (typeof box.className === 'string' && box.className ? '.' + box.className.trim().split(/\s+/).join('.') : '');
      const side = Math.max(...rects.map((r) => Math.max(br.left - r.left, r.right - br.right)));
      if (cs.overflowX !== 'visible' && side > 1.5) { out.push(`${name} cuts "${n.textContent.trim().slice(0, 40)}" sideways by ${Math.round(side)}px`); continue; }
      const vert = Math.max(...rects.map((r) => Math.max(br.top - r.top, r.bottom - br.bottom)));
      if (vert <= 1.5) continue;
      // the text box pokes out: measure the letters themselves (one line of text: masks, menu items, footer word)
      // baselines of the first and last line, from zero-size probes put before and after the text
      const fcs = getComputedStyle(el);
      const mk = () => { const p = document.createElement('span'); p.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; return p; };
      const p1 = mk(), p2 = mk();
      n.parentNode.insertBefore(p1, n); n.parentNode.insertBefore(p2, n.nextSibling);
      const firstBase = p1.getBoundingClientRect().bottom, lastBase = p2.getBoundingClientRect().bottom;
      p1.remove(); p2.remove();
      const cv = document.createElement('canvas').getContext('2d');
      cv.font = `${fcs.fontStyle} ${fcs.fontWeight} ${fcs.fontSize} ${fcs.fontFamily}`;
      cv.direction = fcs.direction;
      const m = cv.measureText(n.textContent.trim());
      const top = br.top - (firstBase - m.actualBoundingBoxAscent), bottom = (lastBase + m.actualBoundingBoxDescent) - br.bottom;
      if (top > 0.5) out.push(`${name} cuts the TOP of "${n.textContent.trim().slice(0, 40)}" by ${top.toFixed(1)}px`);
      if (bottom > 0.5) out.push(`${name} cuts the BOTTOM of "${n.textContent.trim().slice(0, 40)}" by ${bottom.toFixed(1)}px`);
    }
  }
  return [...new Set(out)];
};

const PAGES = SLUGS;
// optional second argument: fr or ar, to check one language (each takes about five minutes)
const LANGS = { fr: [''], ar: ['ar/'] }[process.argv[3]] || ['', 'ar/'];
for (const lang of LANGS) {
  for (const [w, h, touch] of sizes) {
    // bypassCSP: the test adds its own style (below), which the pages' Content Security Policy would block
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch, bypassCSP: true });
    const report = [];
    for (const slug of PAGES) {
      const page = await ctx.newPage(), where = nameOf(slug);
      await page.goto(base + lang + slug, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      // scroll down the whole page so every reveal has run
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < total; y += Math.round(h * 0.6)) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(120); }
      await page.waitForTimeout(1500);
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; } .line > span, .split .w, [data-reveal] { transform: none !important; }' });
      await page.waitForTimeout(200);
      // the whole page as it is
      report.push(...(await page.evaluate(measure)).map((x) => `${where}: ${x}`));
      // the menu with its two lists open (phones), or each of the navbar's lists (wider screens): the same on
      // every page, so checked on the home page
      if (!slug) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(300);
        if (await page.isVisible('#menu-btn')) {
          await page.click('#menu-btn'); await page.waitForTimeout(1200);
          for (const t of await page.$$('.menu__toggle')) await t.click();
          await page.waitForTimeout(300);
          report.push(...(await page.evaluate(measure, '.menu')).map((x) => 'menu open: ' + x));
        } else {
          for (const t of await page.$$('.nav__toggle')) {
            await t.click(); await page.waitForTimeout(300);
            report.push(...(await page.evaluate(measure, '.nav')).map((x) => 'navbar list open: ' + x));
          }
        }
      }
      await page.close();
    }
    console.log(`${lang ? 'AR' : 'FR'} ${w}x${h}: ${report.length ? '\n   ' + report.join('\n   ') : `nothing cut on the ${PAGES.length} pages`}`);
    await ctx.close();
  }
}
await b.close();
