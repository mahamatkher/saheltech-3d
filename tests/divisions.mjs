// Divisions section on phones, tablets and laptops: pinned sideways scroll, card text must fit, and the
// photos keep their height (at least 30% of a card where the photo sits above the text).
// On phones the heading scrolls away before the cards stop: the pin then sticks that far above the top.
// Exit code 1 if a card is not pinned, its text is cut, or a photo is squeezed.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });   // screenshots go there (not kept in git)
const url = process.argv[2] || 'http://localhost:5173/';
const tag = new URL(url).pathname.replace(/\W+/g, '') || 'fr';   // screenshots per language: shots/div-fr-..., shots/div-ar-...
const sizes = [['320x568', 320, 568], ['375x667', 375, 667], ['390x844', 390, 844], ['430x932', 430, 932], ['768x1024', 768, 1024], ['1440x900', 1440, 900]];
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [n, w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800 });
  await page.goto(new URL('departements/', url).href, { waitUntil: 'load' });   // the divisions page
  await page.waitForTimeout(1200);
  const top = await page.evaluate(() => document.querySelector('#divisions').getBoundingClientRect().top + scrollY);
  // how much scrolling the pinned cards take (the row's scrollWidth would also count tilted cards sticking out),
  // and how far above the top the pin sticks (phones: the heading's height)
  const { dist, lift } = await page.evaluate(() => {
    const s = document.querySelector('#divisions'), t = document.querySelector('#div-track'), pin = s.querySelector('.divisions__pin');
    return s.classList.contains('is-pinned') ? { dist: s.offsetHeight - pin.offsetHeight, lift: -parseFloat(getComputedStyle(pin).top) || 0 } : { dist: t.scrollWidth - innerWidth, lift: 0 };
  });
  const out = [];
  for (const [k, f] of [['a', 0.02], ['b', 0.4], ['c', 0.75], ['d', 1]]) {
    await page.evaluate((y) => scrollTo(0, y), top + lift + dist * f);
    await page.waitForTimeout(1400);
    const r = await page.evaluate(() => {
      const pin = document.querySelector('.divisions__pin'), pinTop = pin.getBoundingClientRect().top, stick = parseFloat(getComputedStyle(pin).top) || 0;
      // the photo of each division card: its height, and its share of the card's height when it sits above the text
      const photos = [...document.querySelectorAll('.dcard')].filter((c) => c.querySelector('.dcard__media')).map((c) => {
        const m = c.querySelector('.dcard__media').getBoundingClientRect(), cb = c.getBoundingClientRect();
        return { h: Math.round(m.height), share: m.width > cb.width * 0.8 ? m.height / cb.height : 1 };
      });
      const over = [...document.querySelectorAll('.dcard')].map((c, i) => {
        const b = c.querySelector('.dcard__body') || c;
        return b.scrollHeight - b.clientHeight > 1 ? `card${i + 1}+${b.scrollHeight - b.clientHeight}px` : null;
      }).filter(Boolean);
      const cards = [...document.querySelectorAll('.dcard')].map((c) => c.getBoundingClientRect());
      const bottom = Math.max(...cards.map((c) => c.bottom));
      // which cards are at least half on screen (shows the cards move the right way, also right to left)
      const shown = [...document.querySelectorAll('.divisions__track > *')].map((c, i) => {
        const b = c.getBoundingClientRect(), seen = Math.min(b.right, innerWidth) - Math.max(b.left, 0);
        return seen > b.width / 2 ? i + 1 : null;
      }).filter(Boolean);
      const small = photos.reduce((a, p) => (p.share < a.share ? p : a), { h: 0, share: 2 });
      return { pinned: Math.abs(pinTop - stick) < 2, overflow: over, cardBottomVsScreen: Math.round(bottom - innerHeight), shown, small };
    });
    const squeezed = r.small.share < 0.3;
    if (!r.pinned || r.overflow.length || squeezed) process.exitCode = 1;
    out.push(`${k}:${r.pinned ? 'pinned' : 'NOT-pinned'} ${r.overflow.join(',') || 'fits'} bottom${r.cardBottomVsScreen} cards[${r.shown}] photo ${r.small.h}px${r.small.share < 1 ? ` (${Math.round(r.small.share * 100)}%)` : ''}${squeezed ? ' SQUEEZED' : ''}`);
    await page.screenshot({ path: `shots/div-${tag}-${n}-${k}.png` });
  }
  console.log(n, lift ? `(heading away: ${lift}px)` : '', out.join(' | '));
  await page.close();
}
await browser.close();
