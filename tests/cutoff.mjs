// Looks for text cut off anywhere on the five pages (letters reaching outside a box that hides overflow),
// on six screen sizes in both languages, also with the services pile complete and the menu open. It measures the
// letters themselves, so tight headline line spacing does not count as a cut.
// Run: node tests/cutoff.mjs [http://localhost:5173/]
import { chromium } from 'playwright-core';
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
    if (box.closest('.marquee, .divisions__pin, .hero__canvas')) continue; // scroll sideways by design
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

const PAGES = ['', 'services/', 'departements/', 'methode/', 'contact/'];
for (const lang of ['', 'ar/']) {
  for (const [w, h, touch] of sizes) {
    // bypassCSP: the test adds its own style (below), which the pages' Content Security Policy would block
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch, bypassCSP: true });
    const report = [];
    for (const slug of PAGES) {
      const page = await ctx.newPage(), where = slug.replace('/', '') || 'home';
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
      // the services pile, just after its last card sticks (from the top of the page, the cards are
      // still in their places, so their boxes give the scroll position)
      const pileAt = await page.evaluate(() => {
        const c = [...document.querySelectorAll('.scard')].pop();
        if (!c) return null;
        window.scrollTo(0, 0);
        const r = c.getBoundingClientRect();
        return (r.top + r.bottom) / 2 - c.offsetHeight / 2 + window.scrollY - parseFloat(getComputedStyle(c).top) + 2;
      });
      if (pileAt !== null) {
        await page.evaluate((y) => window.scrollTo(0, y), Math.round(pileAt));
        await page.waitForTimeout(600);
        report.push(...(await page.evaluate(measure, '.services')).map((x) => 'services pile: ' + x));
      }
      // the menu opened (the same on every page: checked on the home page)
      if (!slug) {
        await page.evaluate(() => window.scrollTo(0, 0));
        const mb = await page.$('.menu-btn');
        if (mb) {
          await mb.click(); await page.waitForTimeout(1200);
          report.push(...(await page.evaluate(measure, '.menu')).map((x) => 'menu open: ' + x));
        }
      }
      await page.close();
    }
    console.log(`${lang ? 'AR' : 'FR'} ${w}x${h}: ${report.length ? '\n   ' + report.join('\n   ') : 'nothing cut on the 5 pages'}`);
    await ctx.close();
  }
}
await b.close();
