// Services: the cards pile up as you scroll. On 9 screen sizes, French and Arabic, it scrolls through
// the stack and checks that:
// - every card sticks a little lower than the one before (the edges of the pile show),
// - the card on top is whole on screen once it sticks: not cut by the bottom of the window or hidden
//   under the phone action bar,
// - on wide screens the photo beside the stack is the one of the card on top, the frame lines up
//   with the stack, and the photos load. With motion, each photo comes up into the frame with its
//   card: it is as far below its place as its card is from where it sticks (in shares of the way
//   from where cards appear),
//   and the counter shows the number of the photo filling the frame,
// - nothing fails to load and there are no errors.
// Run: node tests/svc.mjs [http://localhost:5173/] [folder for screenshots of problems]
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:5173/';
const shots = process.argv[3] || '';
const sizes = [
  ['desktop 1920x947', 1920, 947], ['laptop 1440x900', 1440, 900], ['laptop 1366x657', 1366, 657], ['laptop 1280x610', 1280, 610],
  ['tablet sideways 1024x768', 1024, 768, 1], ['tablet 768x1024', 768, 1024, 1], ['phone 390x844', 390, 844, 1], ['phone 360x740', 360, 740, 1],
  ['phone sideways 844x390', 844, 390, 1],
];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let problems = 0;
for (const lang of ['', 'ar/']) {
  for (const [name, w, h, touch] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', (r) => errors.push('failed: ' + r.url()));
    page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    await page.goto(base + lang, { waitUntil: 'load' });
    await page.waitForSelector('#loader', { state: 'detached', timeout: 15000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    // where the stack is, and the scroll position at which the last card sticks (the cards are
    // still in their places in the page at the top, so their boxes give those places)
    const box = await page.evaluate(() => {
      const r = document.querySelector('.svc-stack').getBoundingClientRect();
      const c = [...document.querySelectorAll('.scard')].pop(), cr = c.getBoundingClientRect();
      const place = (cr.top + cr.bottom) / 2 - c.offsetHeight / 2 + scrollY;
      return { top: r.top + scrollY, height: r.height, lastSticks: place - parseFloat(getComputedStyle(c).top) };
    });
    const found = new Set();
    let pileSeen = false;
    // from the stack's top reaching the middle of the window to its end, in steps of a sixth of the
    // window, and just after the last card sticks (the whole pile then shows)
    const ys = [];
    for (let y = box.top - h / 2; y <= box.top + box.height; y += h / 6) ys.push(y);
    ys.push(box.lastSticks + 2);
    for (const y of ys) {
      await page.evaluate((yy) => window.scrollTo(0, yy), Math.round(y));
      await page.waitForTimeout(260);
      const r = await page.evaluate(() => {
        const vh = window.innerHeight, out = [];
        const bar = document.querySelector('#actionbar');
        const barOn = bar && getComputedStyle(bar).position === 'fixed' && bar.classList.contains('is-on');
        const limit = barOn ? bar.getBoundingClientRect().top : vh;
        const cards = [...document.querySelectorAll('.scard')].map((c) => {
          // a card leans around its middle: its own box is the middle minus half its height
          const rr = c.getBoundingClientRect(), mid = (rr.top + rr.bottom) / 2, top = mid - c.offsetHeight / 2;
          // and it rises 30px as it appears (.rv): its place is where it is without that
          const t = getComputedStyle(c).transform, rise = t === 'none' ? 0 : new DOMMatrixReadOnly(t).m42;
          return { top, place: top - rise, bottom: top + c.offsetHeight, stick: parseFloat(getComputedStyle(c).top), h: c.offsetHeight };
        });
        const stuck = cards.map((c) => Math.abs(c.top - c.stick) < 1.5);
        const last = stuck.lastIndexOf(true);
        if (last >= 0) {
          const c = cards[last];
          // the room a card has under its place in the stack: if it is taller, it must show its bottom
          if (c.bottom > limit + 1) out.push(`card ${last + 1} sticks with its bottom ${Math.round(c.bottom - limit)}px ${barOn ? 'under the action bar' : 'below the window'}`);
          if (c.top < -1 && c.h < limit - 40) out.push(`card ${last + 1} sticks ${Math.round(-c.top)}px above the window although it would fit`);
          for (let i = 1; i <= last; i++) if (stuck[i - 1] && cards[i].top <= cards[i - 1].top) out.push(`card ${i + 1} sticks no lower than card ${i} (no edge of the pile shows)`);
        }
        const imgs = [...document.querySelectorAll('.svc-media img')];
        const frame = document.querySelector('.svc-media__frame');
        const wide = frame.getBoundingClientRect().width > 0;
        let photo = -1, onTop = -1;
        if (wide) {
          if (frame.parentElement.classList.contains('is-moving')) {
            // each photo comes up from below the frame with its card: it is (1 - p) of the frame's height below
            // its place, p being how far the card has come from the bottom of the window to where it sticks
            const pics = imgs.map((im) => im.parentElement);
            const below = (el) => { const t = getComputedStyle(el).transform; return t === 'none' ? 0 : new DOMMatrixReadOnly(t).m42 / frame.offsetHeight; };
            onTop = 0;
            cards.forEach((c, i) => {
              if (!i) return;
              // (the way starts where cards appear: 88% down the window)
              const p = Math.min(1, Math.max(0, (vh * 0.88 - c.place) / Math.max(1, vh * 0.88 - c.stick))), off = below(pics[i]);
              if (Math.abs(off - (1 - p)) > 0.03) out.push(`photo ${i + 1} is ${Math.round(off * 100)}% below its place while its card has come ${Math.round(p * 100)}% of the way`);
              if (p >= 0.5) onTop = i;
            });
            // the photo in the middle of the frame, and the counter
            photo = 0; pics.forEach((pic, i) => { if (below(pic) <= 0.5) photo = i; });
            const counter = parseInt(document.querySelector('#svc-count').textContent, 10) - 1;
            if (counter !== photo) out.push(`the counter says ${counter + 1} while photo ${photo + 1} fills the frame`);
          } else {
            photo = imgs.findIndex((im) => im.classList.contains('is-on'));
            onTop = 0; cards.forEach((c, i) => { if (c.top < vh * 0.6) onTop = i; });
          }
          const shown = imgs[photo];
          if (shown && shown.complete && !shown.naturalWidth) out.push(`photo ${photo + 1} did not load`);
          if (stuck[5]) {
            const f = frame.parentElement.getBoundingClientRect();
            const top = Math.min(...cards.map((c) => c.top)), bottom = Math.max(...cards.map((c) => c.bottom));
            if (Math.abs(f.top - top) > 2 || Math.abs(f.bottom - bottom) > 2) out.push(`photo frame ${Math.round(f.top)}..${Math.round(f.bottom)} does not line up with the stack ${Math.round(top)}..${Math.round(bottom)}`);
          }
        }
        return { out, last, photo, onTop, wide, pile: stuck.every(Boolean) };
      });
      if (r.wide && r.onTop >= 0 && r.photo !== r.onTop) {
        // the photo changes on the next frame after the scroll: look again once
        await page.waitForTimeout(300);
        const again = await page.evaluate(() => {
          const imgs = [...document.querySelectorAll('.svc-media img')];
          if (!document.querySelector('.svc-media').classList.contains('is-moving')) return imgs.findIndex((im) => im.classList.contains('is-on'));
          const fh = document.querySelector('.svc-media__frame').offsetHeight;
          let k = 0; imgs.forEach((im, i) => { const t = getComputedStyle(im.parentElement).transform; if ((t === 'none' ? 0 : new DOMMatrixReadOnly(t).m42) / fh <= 0.5) k = i; });
          return k;
        });
        if (again !== r.onTop) r.out.push(`photo ${again + 1} shows while card ${r.onTop + 1} is on top`);
      }
      if (r.pile) pileSeen = true;
      for (const p of r.out) {
        if (found.has(p)) continue;
        found.add(p);
        if (shots) await page.screenshot({ path: `${shots}/svc-${lang ? 'ar' : 'fr'}-${w}x${h}-${found.size}.png` });
      }
    }
    if (!pileSeen) found.add('the six cards never all stick at once (the full pile never shows)');
    for (const e of errors) found.add('error: ' + e);
    problems += found.size;
    console.log(`${lang ? 'AR' : 'FR'} ${name}: ${found.size ? [...found].join('; ') : 'ok'}`);
    await ctx.close();
  }
}
console.log(problems ? `${problems} problem(s)` : 'services stack ok on every size');
await b.close();
process.exitCode = problems ? 1 : 0;
