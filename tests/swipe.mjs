// Swipe row of the divisions on a phone: which card shows and how far the progress bar fills.
// Phones normally get the pinned sideways scroll like laptops (tested by manners.mjs, part 1); the swipe row
// is for visitors who turned on "reduce motion" and for windows under 340px tall, so this test turns on reduce motion.
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
await page.goto(new URL('departements/', url).href, { waitUntil: 'load' });   // the divisions page
await page.evaluate(() => document.querySelector('#divisions').scrollIntoView());
await page.waitForTimeout(800);
const out = [];
for (let i = 0; i < 5; i++) {
  const r = await page.evaluate(() => {
    const t = document.querySelector('#div-track');
    const shown = [...t.children].map((c, i) => { const b = c.getBoundingClientRect(); return Math.min(b.right, innerWidth) - Math.max(b.left, 0) > b.width / 2 ? i + 1 : null; }).filter(Boolean);
    const bar = document.querySelector('.divisions__progress span');
    return `scrollLeft ${Math.round(t.scrollLeft)} cards[${shown}] bar ${bar.style.transform || getComputedStyle(bar).transform}`;
  });
  out.push(r);
  await page.evaluate(() => { const t = document.querySelector('#div-track'); t.scrollBy({ left: (document.documentElement.dir === 'rtl' ? -1 : 1) * t.firstElementChild.offsetWidth, behavior: 'instant' }); });
  await page.waitForTimeout(700);
}
console.log(out.join('\n'));
await browser.close();
