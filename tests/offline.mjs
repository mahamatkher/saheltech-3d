// Offline copy (service worker): visit once, then reload with no network.
// The local preview only turns the service worker on with ?sw in the address.
// Run: node tests/offline.mjs [http://localhost:5173/?sw]
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5173/?sw';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
let offline = false;
page.on('requestfailed', (r) => { if (offline) problems.push(`not available offline (never downloaded on the first visit): ${new URL(r.url()).pathname}`); });

await page.goto(url, { waitUntil: 'load' });
await page.evaluate(() => navigator.serviceWorker.ready);
// wait until the first visit's files are saved
await page.waitForFunction(async () => {
  const keys = await caches.keys(); if (!keys.length) return false;
  const c = await caches.open(keys[0]); const reqs = await c.keys();
  return reqs.some((r) => r.url.includes('dunes-')) && reqs.some((r) => r.url.endsWith('/'));
}, null, { timeout: 20000, polling: 300 });
const saved = await page.evaluate(async () => {
  const keys = await caches.keys(); const c = await caches.open(keys[0]);
  return { cache: keys.join(', '), files: (await c.keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search).sort() };
});
console.log(`saved in ${saved.cache} (${saved.files.length} files):\n  ${saved.files.join('\n  ')}`);
console.log('page controlled by the service worker:', await page.evaluate(() => !!navigator.serviceWorker.controller));

await ctx.setOffline(true);
offline = true;
const t0 = Date.now();
await page.reload({ waitUntil: 'load' });
const title = await page.title();
const hero = await page.textContent('.hero__title');
console.log(`offline reload: ${Date.now() - t0} ms, title "${title}", hero "${hero.replace(/\s+/g, ' ').trim()}"`);
console.log('offline dunes drawing:', (await page.evaluate(async () => {
  const url = (getComputedStyle(document.querySelector('.hero__dunes')).backgroundImage.match(/url\("?([^")]+)/) || [])[1];
  if (!url) return false;
  const img = new Image(); img.src = url;
  return img.decode().then(() => url.split('/').pop(), () => false);
})) || 'missing');
const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.style).join(', '));
console.log('offline fonts loaded:', fonts);
await ctx.setOffline(false);
offline = false;
await page.reload({ waitUntil: 'load' });
console.log('back online, reload ok:', (await page.title()) === title);
// another page, opened once online, opens offline too (each page is saved as it is visited)
const contact = new URL('contact/', url).href;
await page.goto(contact, { waitUntil: 'load' });
await page.waitForTimeout(1500);
await ctx.setOffline(true);
offline = true;
await page.goto(new URL('./', url).href, { waitUntil: 'load' });
await page.goto(contact, { waitUntil: 'load' });
const h1 = (await page.textContent('h1')).replace(/\s+/g, ' ').trim();
console.log(`offline, the contact page (visited once before): "${h1}", form ${(await page.$('#contact-form')) ? 'shown' : 'MISSING'}`);
await ctx.setOffline(false);
offline = false;
console.log(problems.length ? problems.join('\n') : 'No errors.');
await browser.close();
