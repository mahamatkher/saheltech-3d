import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5173/';
import { existsSync } from 'node:fs';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'] });
const errors = [];
async function run(name, viewport, mobile = false) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${name}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`[${name}] requestfailed: ${r.url()}`));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('#loader', { state: 'detached', timeout: 10000 });
  await page.waitForTimeout(2200);
  const webgl = await page.evaluate(() => !document.querySelector('#dunes').classList.contains('no-webgl'));
  console.log(name, 'webgl:', webgl);
  await page.mouse.move(viewport.width * 0.45, viewport.height * 0.55);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/${name}-1-hero.png` });
  if (!mobile) {
    await page.mouse.down(); await page.waitForTimeout(1800);
    await page.screenshot({ path: `shots/${name}-2-hold.png` });
    await page.mouse.up();
  }
  const H = viewport.height;
  const stops = { about: '#about', services: '#services', divisions: '#divisions', approach: '#approach', contact: '#contact' };
  for (const [k, sel] of Object.entries(stops)) {
    const y = await page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + window.scrollY, sel);
    await page.evaluate((yy) => window.scrollTo(0, yy), y + (k === 'divisions' ? H * 1.2 : H * 0.15));
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `shots/${name}-3-${k}.png` });
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `shots/${name}-4-footer.png` });
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400); await page.mouse.wheel(0, -50); await page.waitForTimeout(1200);
  await page.click('#menu-btn'); await page.waitForTimeout(1400);
  await page.screenshot({ path: `shots/${name}-5-menu.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(name, 'horizontal overflow px:', overflow);
  await page.close();
}
await run('desktop', { width: 1440, height: 900 });
await run('mobile', { width: 390, height: 844 }, true);
await browser.close();
console.log(errors.length ? errors.join('\n') : 'No console errors.');
