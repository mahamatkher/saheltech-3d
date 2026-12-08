// Screenshot every section on many device sizes and report layout problems.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const url = process.argv[2] || 'http://localhost:5173/';
const only = process.argv[3];
const devices = [
  ['phone-320', 320, 568, true], ['phone-375', 375, 667, true], ['phone-430', 430, 932, true],
  ['phone-land', 844, 390, true], ['tablet-768', 768, 1024, true], ['tablet-land', 1024, 768, true],
  ['laptop-1280', 1280, 720, false], ['desk-1920', 1920, 1080, false], ['desk-2560', 2560, 1440, false],
];
mkdirSync('shots/resp', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [name, width, height, touch] of devices) {
  if (only && !name.includes(only)) continue;
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch && width < 1100, hasTouch: touch });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('#loader', { state: 'detached', timeout: 15000 });
  await page.waitForTimeout(2200);
  const problems = await page.evaluate(() => {
    const W = innerWidth, out = [];
    const skip = (el) => el.closest('.marquee, .divisions__track, .menu, .svc-float, .cursor, .hp, .loader');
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
  console.log(name, JSON.stringify(problems), errs.length ? 'ERR ' + errs.join(';') : '');
  const shot = async (tag) => page.screenshot({ path: `shots/resp/${name}-${tag}.png` });
  await shot('0hero');
  for (const sel of ['#about', '#services', '#divisions', '#approach', '.mission', '#contact', '.footer']) {
    const y = await page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, sel);
    await page.evaluate((yy) => scrollTo(0, yy), y + (sel === '#divisions' ? height * 0.8 : 0));
    await page.waitForTimeout(1300);
    await shot(sel.replace(/[#.]/, '1'));
  }
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(500); await page.mouse.wheel(0, -10); await page.waitForTimeout(900);
  await page.click('#menu-btn'); await page.waitForTimeout(1500); await shot('9menu');
  await page.close();
}
await browser.close();
