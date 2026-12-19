// The main check, on a laptop and a phone: the home page with its 3D, then every other page (site/sitemap.xml), with
// screenshots of each part in shots/. It reports console errors and warnings, files that fail to load,
// anything the pages' Content Security Policy blocks, title lines that never show and pages wider than
// the window.
// Run: node tests/check.mjs [http://localhost:5173/]   (and again with /ar/)
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { SLUGS, nameOf } from './site-pages.mjs';
const url = process.argv[2] || 'http://localhost:5173/';
mkdirSync('shots', { recursive: true });   // screenshots go there (not kept in git)
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'] });
const errors = [];
const OTHER_PAGES = SLUGS.filter(Boolean).map((s) => [nameOf(s), s]);

async function open(ctx, tag, path) {
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${tag}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${tag}] pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`[${tag}] requestfailed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`[${tag}] ${r.status()}: ${r.url()}`); });
  await page.goto(new URL(path, url).href, { waitUntil: 'load' });
  await page.waitForSelector('#loader', { state: 'detached', timeout: 10000 });
  return page;
}
// title lines: those lower down slide in once seen (class "in"); the page's own title and the hero
// play their opening animation; then nothing should still be moving or hidden
async function report(page, tag) {
  const r = await page.evaluate(() => {
    const lines = [...document.querySelectorAll('.line > span')];
    const shown = lines.filter((x) => (!x.classList.contains('rv-line') || x.classList.contains('in')) && x.getAnimations().every((a) => a.playState !== 'running'));
    return { shown: shown.length, all: lines.length, overflow: document.documentElement.scrollWidth - innerWidth, csp: window.__csp };
  });
  console.log(tag, `title lines shown: ${r.shown}/${r.all}, wider than the window by ${r.overflow}px`);
  r.csp.forEach((c) => errors.push(`[${tag}] blocked by the Content Security Policy: ${c}`));
  if (r.shown !== r.all) errors.push(`[${tag}] title lines not shown: ${r.all - r.shown}`);
  if (r.overflow > 0) errors.push(`[${tag}] ${r.overflow}px wider than the window`);
}

async function run(name, viewport, mobile = false) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  await ctx.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI || ''} ${e.sample || ''}`.trim()));
  });
  const H = viewport.height;
  // home page: the 3D starts after the opening animation; wait until it is drawing (or has given up)
  let page = await open(ctx, `${name} home`, '');
  const t0 = Date.now();
  await page.waitForFunction(() => { const c = document.querySelector('#dunes').classList; return c.contains('is-ready') || c.contains('no-webgl'); }, null, { timeout: 15000 }).catch(() => {});
  console.log(name, '3D ready', ((Date.now() - t0) / 1000).toFixed(1), 's after load');
  await page.waitForTimeout(1300);
  const webgl = await page.evaluate(() => { const c = document.querySelector('#dunes').classList; return c.contains('no-webgl') ? 'failed' : c.contains('is-ready') ? 'drawing' : 'not started'; });
  const worker = page.workers().some((w) => w.url().includes('scene.js'));
  console.log(name, '3D:', webgl, worker ? '(in a background worker)' : '(on the page)');
  await page.mouse.move(viewport.width * 0.45, viewport.height * 0.55);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/${name}-home-1-hero.png` });
  if (!mobile) {
    await page.mouse.down(); await page.waitForTimeout(1800);
    await page.screenshot({ path: `shots/${name}-home-2-hold.png` });
    await page.mouse.up();
  }
  for (const [k, sel] of Object.entries({ explore: '.explore' })) {
    const y = await page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + window.scrollY, sel);
    await page.evaluate((yy) => window.scrollTo(0, yy), y + H * 0.15);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `shots/${name}-home-3-${k}.png` });
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `shots/${name}-home-4-footer.png` });
  await report(page, `${name} home`);
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400); await page.mouse.wheel(0, -50); await page.waitForTimeout(1200);
  // phones: the menu; laptops: the navbar's list of services (the pointer over Services)
  if (mobile) { await page.click('#menu-btn'); await page.waitForTimeout(1400); } else { await page.hover('.nav__item:nth-child(2) .nav__link'); await page.waitForTimeout(600); }
  await page.screenshot({ path: `shots/${name}-home-5-${mobile ? 'menu' : 'navbar'}.png` });
  await page.close();
  // the other pages: their top, then scrolled through to the end
  for (const [k, path] of OTHER_PAGES) {
    page = await open(ctx, `${name} ${k}`, path);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `shots/${name}-${k}-1-top.png` });
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += Math.round(H * 0.5)) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(150); }
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `shots/${name}-${k}-2-end.png` });
    await report(page, `${name} ${k}`);
    await page.close();
  }
  await ctx.close();
}
await run('desktop', { width: 1440, height: 900 });
await run('mobile', { width: 390, height: 844 }, true);
await browser.close();
console.log(errors.length ? errors.join('\n') : 'No console errors, nothing blocked.');
process.exit(errors.length ? 1 : 0);
