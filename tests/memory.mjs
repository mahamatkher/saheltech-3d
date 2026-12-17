// Memory used by the site in a fresh Chrome, on a laptop size and a phone size.
// It opens the page, waits for the 3D, scrolls down the whole page the way a visitor does (so every photo
// loads and every effect runs), waits, then reads:
// - the page's JavaScript memory in use, the number of page elements and of event listeners,
// - the memory of the page's process (with its 3D worker), of the graphics process, and of all of this
//   Chrome's processes together (private bytes),
// - the graphics memory Windows counts for Chrome's graphics process (dedicated + shared).
// Give two addresses to compare two builds (each run alternates between them, same machine):
//   node serve.mjs 5174 <folder of the other build>
//   node tests/memory.mjs http://localhost:5174/ http://localhost:5173/ [--runs 3] [--ar]
// Windows only (process and graphics memory come from Windows' own counters).
import { chromium } from 'playwright-core';
import * as chromeLauncher from 'chrome-launcher';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const runs = Number((args.find((a) => a.startsWith('--runs=')) || '').split('=')[1]) || (args.includes('--runs') ? Number(args[args.indexOf('--runs') + 1]) : 3);
const path = args.includes('--ar') ? 'ar/' : '';
const urls = args.filter((a) => /^https?:/.test(a));
if (!urls.length) urls.push('http://localhost:5173/');
const sizes = [['laptop 1440x900', { width: 1440, height: 900 }, false], ['phone 390x844', { width: 390, height: 844 }, true]];
const MB = (b) => b / 1048576;

// private bytes and graphics memory of a Chrome and every process it started
function processMemory(pid) {
  const ps = `
    $all = Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,PrivatePageCount,CommandLine
    $ids = @(${pid}); $grew = $true
    while ($grew) { $grew = $false; foreach ($p in $all) { if ($ids -contains $p.ParentProcessId -and -not ($ids -contains $p.ProcessId)) { $ids += $p.ProcessId; $grew = $true } } }
    $mine = $all | Where-Object { $ids -contains $_.ProcessId }
    $private = ($mine | Measure-Object PrivatePageCount -Sum).Sum
    $page = ($mine | Where-Object { $_.CommandLine -match '--type=renderer' } | Measure-Object PrivatePageCount -Sum).Sum
    $gpu = $mine | Where-Object { $_.CommandLine -match '--type=gpu-process' } | Select-Object -First 1
    $g = 0
    if ($gpu) {
      $paths = @("\\GPU Process Memory(pid_$($gpu.ProcessId)_*)\\Dedicated Usage", "\\GPU Process Memory(pid_$($gpu.ProcessId)_*)\\Shared Usage")
      try { $g = ((Get-Counter -Counter $paths -ErrorAction Stop).CounterSamples | Measure-Object CookedValue -Sum).Sum } catch { $g = -1 }
    }
    "$private $g $($mine.Count) $page $($gpu.PrivatePageCount)"`;
  const out = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim().split(/\s+/).map(Number);
  return { privateMB: MB(out[0]), gpuMB: out[1] < 0 ? NaN : MB(out[1]), processes: out[2], pageMB: MB(out[3]), gpuProcMB: MB(out[4] || 0) };
}

async function measure(url, [name, viewport, mobile]) {
  const chrome = await chromeLauncher.launch({
    chromePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    chromeFlags: ['--headless=new', '--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist', '--no-first-run', '--hide-scrollbars'],
  });
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${chrome.port}`);
  try {
    const ctx = browser.contexts()[0];
    const page = ctx.pages()[0] || await ctx.newPage();
    await page.setViewportSize(viewport);
    const cdp = await ctx.newCDPSession(page);
    if (mobile) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cdp.send('Performance.enable');
    await page.goto(url + path, { waitUntil: 'load' });
    await page.waitForFunction(() => { const c = document.querySelector('#dunes'); return !c || c.classList.contains('is-ready') || c.classList.contains('no-webgl'); }, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    // scroll down the whole page in small steps, like a visitor
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 160) { await page.mouse.wheel(0, 160); await page.waitForTimeout(25); }
    await page.waitForTimeout(2500);
    // back to the top (the 3D is drawing again), then let the browser settle
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(2500);
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(800);
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const dom = await cdp.send('Memory.getDOMCounters');
    const proc = processMemory(chrome.pid);
    return { heapMB: MB(m.JSHeapUsedSize), nodes: dom.nodes, listeners: dom.jsEventListeners, ...proc };
  } finally {
    await browser.close().catch(() => {});
    await chrome.kill();
  }
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const KEYS = [['pageMB', 'page process', 'MB'], ['gpuProcMB', 'graphics process', 'MB'], ['gpuMB', 'graphics memory', 'MB'], ['privateMB', 'all Chrome processes', 'MB'], ['heapMB', 'page JavaScript', 'MB'], ['nodes', 'page elements', ''], ['listeners', 'event listeners', '']];
for (const size of sizes) {
  const results = urls.map(() => []);
  for (let r = 0; r < runs; r++) for (let u = 0; u < urls.length; u++) results[u].push(await measure(urls[u], size));
  console.log(`\n${size[0]} ${path ? 'AR' : 'FR'} (median of ${runs})`);
  for (const [k, label, unit] of KEYS) {
    const vals = results.map((rs) => median(rs.map((x) => x[k])));
    const cell = (v) => (Number.isNaN(v) ? 'n/a' : unit ? v.toFixed(1) + ' ' + unit : String(Math.round(v)));
    console.log(`  ${label.padEnd(22)} ${urls.map((u, i) => cell(vals[i]).padStart(10)).join('  ')}${urls.length === 2 && !Number.isNaN(vals[0]) && vals[0] ? `   ${(((vals[1] - vals[0]) / vals[0]) * 100).toFixed(0)}%` : ''}`);
  }
}
