// Division photos must share one size wherever the photo sits above the text (phones, tablets).
// Run: node tests/photo-even.mjs [http://localhost:5173/]
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:5173/';
const sizes = [[320, 568], [360, 740], [375, 667], [390, 844], [412, 915], [430, 932], [768, 1024], [1024, 1366], [844, 390], [1440, 900]];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let bad = 0;
for (const lang of ['', 'ar/']) for (const [w, h] of sizes) {
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 1100 });
  await p.goto(base + lang + 'departements/?nosw', { waitUntil: 'load' });   // the divisions page
  await p.waitForTimeout(600);
  const r = await p.$$eval('article.dcard .dcard__media', (ms) => ms.map((m) => [Math.round(m.offsetHeight), Math.round(m.offsetWidth)]));
  const hs = r.map((x) => x[0]), ws = r.map((x) => x[1]);
  const ok = Math.max(...hs) - Math.min(...hs) <= 1 && Math.max(...ws) - Math.min(...ws) <= 1;
  if (!ok) bad++;
  console.log(`${lang ? 'AR' : 'FR'} ${w}x${h}`.padEnd(14), ok ? 'same  ' : 'DIFFER', r.map((x) => x.join('x')).join(' '));
  await p.close();
}
await b.close();
console.log(bad ? `${bad} size(s) with photos of different sizes` : 'photos the same size everywhere');
process.exitCode = bad ? 1 : 0;
