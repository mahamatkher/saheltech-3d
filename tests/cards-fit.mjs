// Division cards on 29 screen sizes, French and Arabic: every card's text must fit inside the card,
// and while the section is pinned, the whole section must fit in the window.
// Run: node tests/cards-fit.mjs [http://localhost:5173/] [folder for screenshots of problems]
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:5173/';
const shots = process.argv[3] || '';
const sizes = [
  ['browser 1280x610', 1280, 610], ['browser 1366x657', 1366, 657], ['browser 1536x730', 1536, 730], ['browser 1440x789', 1440, 789], ['browser 1920x947', 1920, 947],
  ['laptop 1280x720', 1280, 720], ['laptop 1366x768', 1366, 768], ['laptop 1440x900', 1440, 900], ['laptop 1536x864', 1536, 864],
  ['desktop 1920x1080', 1920, 1080], ['desktop 2560x1440', 2560, 1440], ['short desktop 1280x600', 1280, 600],
  ['tablet 768x1024', 768, 1024, true], ['tablet 820x1180', 820, 1180, true], ['tablet 1024x768', 1024, 768, true], ['tablet 1180x820', 1180, 820, true], ['tablet 1024x1366', 1024, 1366, true],
  ['phone 320x568', 320, 568, true], ['phone 360x740', 360, 740, true], ['phone 375x667', 375, 667, true], ['phone 390x844', 390, 844, true], ['phone 430x932', 430, 932, true],
  ['phone land 844x390', 844, 390, true], ['phone land 740x360', 740, 360, true], ['phone land 667x375', 667, 375, true],
  // turned sideways with the browser bars showing (iPhone SE Safari, iPhone 14 Safari, Pixel 7 Chrome) and a very short window;
  // below 340px tall the cards are not pinned but swiped (main.js)
  ['phone land bars 667x331', 667, 331, true], ['phone land bars 844x340', 844, 340, true], ['phone land bars 915x308', 915, 308, true], ['phone land 640x300', 640, 300, true],
];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let bad = 0;
for (const lang of ['', 'ar/']) {
  for (const [name, width, height, touch] of sizes) {
    // bypassCSP: the test adds its own style (below), which the pages' Content Security Policy would block
    const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: !!touch, hasTouch: !!touch, bypassCSP: true });
    const page = await ctx.newPage();
    await page.goto(base + lang + 'departements/', { waitUntil: 'load' });   // the divisions page
    await page.evaluate(() => document.fonts.ready);
    // to where the section is held (phones: once its heading has scrolled away, the pin sticks above the top by that
    // much). The page measures that in its first frames: wait for it, and scroll a second time in case it changed.
    await page.waitForFunction(() => document.querySelector('.divisions').classList.contains('is-pinned'), null, { timeout: 3000 }).catch(() => {});
    for (let i = 0; i < 2; i++) {
      await page.waitForTimeout(350);
      await page.evaluate(() => {
        const s = document.querySelector('#divisions, .divisions'), pin = s.querySelector('.divisions__pin');
        const lift = s.classList.contains('is-pinned') ? -parseFloat(getComputedStyle(pin).top) || 0 : 0;
        scrollTo(0, s.getBoundingClientRect().top + scrollY + lift);
      });
    }
    await page.waitForTimeout(500);
    await page.addStyleTag({ content: '.dcard, .dcard * { transform: none !important; transition: none !important; animation: none !important; }' });
    await page.waitForTimeout(100);
    const res = await page.evaluate(() => [...document.querySelectorAll('.dcard')].map((card, i) => {
      const c = card.getBoundingClientRect();
      let over = 0; const cut = new Set();
      for (const el of card.querySelectorAll('*')) {
        if (el.closest('.dcard__media')) continue;
        const r = el.getBoundingClientRect();
        if (!r.height) continue;
        const o = Math.round(r.bottom - c.bottom);
        if (o > 0) { over = Math.max(over, o); cut.add(el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '')); }
      }
      const body = card.querySelector('.dcard__body');
      const gap = body ? Math.round(c.bottom - Math.max(...[...body.children].map((x) => x.getBoundingClientRect().bottom))) : null;
      return { i, h: Math.round(c.height), over, cut: [...cut].slice(0, 4), gap };
    }));
    const pin = await page.evaluate(() => {
      const sec = document.querySelector('.divisions'), pinEl = document.querySelector('.divisions__pin');
      const pr = pinEl.getBoundingClientRect(), pt = parseFloat(getComputedStyle(pinEl).paddingTop);
      const kids = [...pinEl.children].map((k) => k.getBoundingClientRect()).filter((r) => r.height);
      const top = Math.min(...kids.map((r) => r.top)), bottom = Math.max(...kids.map((r) => r.bottom));
      const pinned = sec.classList.contains('is-pinned');
      return { pinned, cut: pinned ? Math.max(0, Math.round(pr.top + pt - top), Math.round(bottom - Math.min(pr.bottom, innerHeight))) : 0 };
    });
    const probs = res.filter((r) => r.over > 0 || (r.gap !== null && r.gap < 12));
    if (pin.cut > 0) probs.push({ i: 0, over: pin.cut, cut: ['pinned section taller than the screen'] });
    if (probs.length) bad++;
    console.log(`${lang ? 'AR' : 'FR'} ${name.padEnd(20)} ${pin.pinned ? 'pinned' : 'swipe '} ${probs.length ? 'CUT ' + probs.map((r) => `card${r.i + 1}: ${r.over}px cut (${r.cut.join(',')})`).join(' | ') : 'ok'}   [card h / space left under the text: ${res.map((r) => r.h + '/' + r.gap).join(' ')}]`);
    if (probs.length && shots) {
      const el = (await page.$$('.dcard'))[probs[0].i];
      await el.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${shots}/div-${lang ? 'ar' : 'fr'}-${width}x${height}.png` });
    }
    await ctx.close();
  }
}
await b.close();
console.log('sizes with cut cards:', bad);
