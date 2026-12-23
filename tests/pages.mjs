// Every page (French and Arabic, as listed in site/sitemap.xml), on a laptop and a phone: errors, security-policy violations, headings, links that go nowhere,
// and a screenshot of the first screen and the whole page (laptop and phone).
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { SLUGS, nameOf } from './site-pages.mjs';
const base = process.argv[2] || 'http://localhost:5173/';
const out = process.argv[3] || 'shots/pages';   // screenshots (not kept in git)
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let bad = 0;
// optional third argument, fr or ar: only that language (the two halves can run at the same time)
const only = process.argv[4];
for (const lang of only ? [only === 'ar' ? 'ar/' : ''] : ['', 'ar/']) for (const slug of SLUGS) for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, locale: lang ? 'ar' : 'fr-FR' });
  await ctx.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI} ${e.sample || ''}`)); });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
  page.on('requestfailed', (r) => errs.push('failed ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); });
  const u = base + lang + slug;
  await page.goto(u, { waitUntil: 'load' });
  await page.waitForTimeout(1800);
  const name = `${lang ? 'ar' : 'fr'}-${nameOf(slug)}-${w}`;
  await page.screenshot({ path: `${out}/${name}-top.png` });
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= H; y += h * 0.5) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(90); }
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => ({
    url: location.pathname,
    h1: [...document.querySelectorAll('h1')].map((e) => e.textContent.trim().replace(/\s+/g, ' ')),
    order: [...document.querySelectorAll('h1,h2,h3,h4')].map((e) => +e.tagName[1]),
    current: [...document.querySelectorAll('[aria-current="page"]')].map((e) => `${e.tagName.toLowerCase()}:${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20)}`),
    over: document.documentElement.scrollWidth - innerWidth,
    csp: window.__csp,
    height: document.documentElement.scrollHeight,
    lang: document.documentElement.lang,
  }));
  const skips = info.order.filter((n, i) => i && n > info.order[i - 1] + 1).length;
  const problems = [...errs, ...info.csp.map((c) => 'CSP ' + c)];
  if (info.h1.length !== 1) problems.push(`${info.h1.length} h1`);
  if (skips) problems.push(`heading levels skipped (${info.order.join('')})`);
  if (info.over > 0) problems.push(`${info.over}px wider than the window`);
  if (problems.length) bad++;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name.padEnd(44)} ${info.url.padEnd(42)} h=${String(info.height).padStart(5)} h1="${info.h1[0] || ''}" current=[${info.current.join(', ')}]${problems.length ? '\n      ' + problems.join('\n      ') : ''}`);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}-full.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
console.log(bad ? `${bad} page views with problems` : 'all page views clean');
