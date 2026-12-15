// Divisions section on phones: pinned sideways scroll, and card text must fit.
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5173/';
const tag = new URL(url).pathname.replace(/\W+/g, '') || 'fr';   // screenshots per language: shots/div-fr-..., shots/div-ar-...
const sizes = [['320x568', 320, 568], ['375x667', 375, 667], ['390x844', 390, 844], ['430x932', 430, 932], ['768x1024', 768, 1024], ['1440x900', 1440, 900]];
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [n, w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800 });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const top = await page.evaluate(() => document.querySelector('#divisions').getBoundingClientRect().top + scrollY);
  // how far the page moves the cards while pinned (the row's scrollWidth would also count tilted cards sticking out)
  const dist = await page.evaluate(() => {
    const s = document.querySelector('#divisions'), t = document.querySelector('#div-track');
    return s.classList.contains('is-pinned') ? s.offsetHeight - s.querySelector('.divisions__pin').offsetHeight : t.scrollWidth - innerWidth;
  });
  const out = [];
  for (const [k, f] of [['a', 0.02], ['b', 0.4], ['c', 0.75], ['d', 1]]) {
    await page.evaluate((y) => scrollTo(0, y), top + dist * f);
    await page.waitForTimeout(1400);
    const r = await page.evaluate(() => {
      const pinTop = document.querySelector('.divisions__pin').getBoundingClientRect().top;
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
      return { pinned: Math.abs(pinTop) < 2, overflow: over, cardBottomVsScreen: Math.round(bottom - innerHeight), shown };
    });
    out.push(`${k}:${r.pinned ? 'pinned' : 'NOT-pinned'} ${r.overflow.join(',') || 'fits'} bottom${r.cardBottomVsScreen} cards[${r.shown}]`);
    await page.screenshot({ path: `shots/div-${tag}-${n}-${k}.png` });
  }
  console.log(n, out.join(' | '));
  await page.close();
}
await browser.close();
