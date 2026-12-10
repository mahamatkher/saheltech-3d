// Compare two builds of the site with Lighthouse, several runs each, alternating, same machine.
// Run: node tests/compare.mjs <folderA> <folderB> [runs] [page, e.g. ar/] [--desktop]
import { spawn } from 'node:child_process';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import * as chromeLauncher from 'chrome-launcher';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const desktop = process.argv.includes('--desktop');
const [a, b] = args;
const runs = Number(args[2]) || 3, path = '/' + (args[3] || '').replace(/^\/+/, '');   // page, e.g. ar/
// each build gets its own server process, so the audit's own work never slows the server down
const serve = (root, port) => {
  const child = spawn(process.execPath, ['serve.mjs', String(port), root], { stdio: 'ignore' });
  return { close: () => child.kill() };
};
const servers = [serve(a, 5191), serve(b, 5192)];
await new Promise((r) => setTimeout(r, 800));
const res = { A: [], B: [] };
for (let i = 0; i < runs; i++) {
  for (const [k, port] of [['A', 5191], ['B', 5192]]) {
    const chrome = await chromeLauncher.launch({ chromePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', chromeFlags: ['--headless=new', '--no-first-run'] });
    try {
      const { lhr } = await lighthouse(`http://localhost:${port}${path}`, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'] }, desktop ? desktopConfig : undefined);
      const n = (id) => lhr.audits[id].numericValue;
      res[k].push({ perf: Math.round(lhr.categories.performance.score * 100), fcp: n('first-contentful-paint'), lcp: n('largest-contentful-paint'), tbt: n('total-blocking-time'), si: n('speed-index') });
    } finally { await chrome.kill(); }
  }
}
servers.forEach((s) => s.close());
const med = (xs) => { const s = [...xs].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
for (const k of ['A', 'B']) {
  const r = res[k];
  console.log(`${k} ${k === 'A' ? a : b}`);
  console.log(`   runs: ${r.map((x) => `${x.perf} (TBT ${Math.round(x.tbt)})`).join(', ')}`);
  console.log(`   median: perf ${med(r.map((x) => x.perf))}, FCP ${(med(r.map((x) => x.fcp)) / 1000).toFixed(1)} s, LCP ${(med(r.map((x) => x.lcp)) / 1000).toFixed(1)} s, TBT ${Math.round(med(r.map((x) => x.tbt)))} ms, SI ${(med(r.map((x) => x.si)) / 1000).toFixed(1)} s`);
}
