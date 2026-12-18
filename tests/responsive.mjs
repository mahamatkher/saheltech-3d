// Screenshot every part of the five pages on many device sizes and report layout problems: anything
// reaching outside the window, and tap targets under 24 px tall on touch screens.
// Run: node tests/responsive.mjs [http://localhost:5173/] [only devices whose name contains this]
// Screenshots go to shots/resp/
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const url = process.argv[2] || 'http://localhost:5173/';
const only = process.argv[3];
const devices = [
  ['phone-320', 320, 568, true], ['phone-375', 375, 667, true], ['phone-430', 430, 932, true],
  ['phone-land', 844, 390, true], ['tablet-768', 768, 1024, true], ['tablet-land', 1024, 768, true],
  ['laptop-1280', 1280, 720, false], ['desk-1920', 1920, 1080, false], ['desk-2560', 2560, 1440, false],
];
const PAGES = [['home', ''], ['services', 'services/'], ['divisions', 'departements/'], ['approach', 'methode/'], ['contact', 'contact/']];
mkdirSync('shots/resp', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [name, width, height, touch] of devices) {
  if (only && !name.includes(only)) continue;
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch && width < 1100, hasTouch: touch });
  for (const [k, slug] of PAGES) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(new URL(slug, url).href, { waitUntil: 'load' });
    await page.waitForSelector('#loader', { state: 'detached', timeout: 15000 });
    await page.waitForTimeout(1600);
    const problems = await page.evaluate(() => {
      const W = innerWidth, out = [];
      const skip = (el) => el.closest('.marquee, .divisions__track, .menu, .hp');
      for (const el of document.querySelectorAll('body *')) {
        if (skip(el)) continue;
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (r.right > W + 1 || r.left < -1) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} [${Math.round(r.left)}..${Math.round(r.right)}]`);
      }
      // small tap targets on touch screens
      const small = [...document.querySelectorAll('a, button, label')].filter((e) => !skip(e) || e.closest('.menu')).map((e) => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.width && r.height < 24 && getComputedStyle(e).display !== 'inline').map(([e]) => e.textContent.trim().slice(0, 20));
      return { overflow: document.documentElement.scrollWidth - W, wide: out.slice(0, 8), smallTaps: small.slice(0, 6) };
    });
    console.log(`${name} ${k}`, JSON.stringify(problems), errs.length ? 'ERR ' + errs.join(';') : '');
    const shot = (tag) => page.screenshot({ path: `shots/resp/${name}-${k}-${tag}.png` });
    await shot('0top');
    // each part of the page after the first, then a look inside the long ones (services pile, pinned divisions)
    const parts = await page.evaluate(() => [...document.querySelectorAll('main > section, .next, .footer')].map((e) => ({ y: e.getBoundingClientRect().top + scrollY, h: e.offsetHeight, name: e.classList[0] })));
    let n = 1;
    for (const [i, p] of parts.entries()) {
      const stops = i ? [p.y] : [];
      if (p.name === 'services' || p.name === 'divisions') stops.push(p.y + Math.min(p.h * 0.5, height * 1.2));
      for (const y of stops) {
        await page.evaluate((yy) => scrollTo(0, yy), Math.round(y));
        await page.waitForTimeout(1000);
        await shot(`${n++}${p.name}`);
      }
    }
    if (!slug) {   // the menu (the same on every page)
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(500); await page.mouse.wheel(0, -10); await page.waitForTimeout(900);
      await page.click('#menu-btn'); await page.waitForTimeout(1500); await shot('9menu');
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
