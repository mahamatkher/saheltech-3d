// Load the page over a simulated slow 3G connection and report bytes and timings.
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [n, w, h] of [['phone', 390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  // "Slow 3G" profile: 400 ms latency, ~400 kbit/s down
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50000, uploadThroughput: 50000 });
  let bytes = 0; const files = [];
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  cdp.on('Network.responseReceived', (e) => files.push(e.response.url.split('/').pop().split('?')[0]));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(15000);
  const fcp = await page.evaluate(() => Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || -1));
  console.log(`${n} slow-3G: first paint ${(fcp / 1000).toFixed(1)} s, fully loaded ${(loadMs / 1000).toFixed(1)} s, downloaded ${(bytes / 1024).toFixed(0)} KB in ${files.length} files`);
  await ctx.close();
}
await browser.close();
