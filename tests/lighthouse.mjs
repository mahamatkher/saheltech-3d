// Lighthouse audit (Google's standard check): speed, accessibility, best practices and search.
// Prints the four scores, the speed measurements, and every check that does not fully pass.
// Run: node tests/lighthouse.mjs [url ...] [--desktop] [--trace] [--warm]
//   --trace saves the performance trace; --warm audits once first and reports the second audit in the
//   same browser (downloads and storage are still cleared, but graphics and fonts are already set up,
//   as in a browser someone has been using)
// Uses the phone profile by default (slow 4G and a 4x slower processor), like PageSpeed Insights.
import { writeFileSync, mkdirSync } from 'node:fs';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import * as chromeLauncher from 'chrome-launcher';
import { SLUGS } from './site-pages.mjs';

const args = process.argv.slice(2);
const desktop = args.includes('--desktop'), saveTrace = args.includes('--trace'), warm = args.includes('--warm');
const urls = args.filter((a) => !a.startsWith('--'));
// by default every page (site/sitemap.xml): the French pages, then the Arabic ones
if (!urls.length) for (const lang of ['', 'ar/']) for (const page of SLUGS) urls.push(`http://localhost:5173/${lang}${page}`);

mkdirSync('shots', { recursive: true });
// a fresh browser for each page, as on PageSpeed Insights: nothing is warmed up by an earlier page
for (const url of urls) {
  const chrome = await chromeLauncher.launch({ chromePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', chromeFlags: ['--headless=new', '--no-first-run'] });
  try {
    if (warm) await lighthouse(url, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'] }, desktop ? desktopConfig : undefined);
    const { lhr, artifacts } = await lighthouse(url, { port: chrome.port, output: 'json', logLevel: 'error' }, desktop ? desktopConfig : undefined);
    const name = `lh-${desktop ? 'desktop' : 'phone'}-${new URL(url).hostname.split('.')[0]}${new URL(url).pathname.replace(/\W+/g, '-')}`.replace(/-$/, '');
    writeFileSync(`shots/${name}.json`, JSON.stringify(lhr));
    if (saveTrace) writeFileSync(`shots/${name}.trace.json`, JSON.stringify(artifacts.Trace));
    const cats = Object.values(lhr.categories).map((c) => `${c.title} ${Math.round(c.score * 100)}`).join(' | ');
    const m = (id) => lhr.audits[id]?.displayValue || '-';
    console.log(`\n== ${url} (${desktop ? 'desktop' : 'phone'}${warm ? ', warm browser' : ''})\n${cats}`);
    console.log(`first paint ${m('first-contentful-paint')}, main content ${m('largest-contentful-paint')}, blocking ${m('total-blocking-time')}, layout shift ${m('cumulative-layout-shift')}, speed index ${m('speed-index')}, size ${m('total-byte-weight')}`);
    const seen = new Set();
    for (const cat of Object.values(lhr.categories)) {
      for (const ref of cat.auditRefs) {
        const a = lhr.audits[ref.id];
        if (!a || seen.has(a.id)) continue;
        seen.add(a.id);
        const failing = a.score !== null && a.score < 1 && !['notApplicable', 'manual', 'informative'].includes(a.scoreDisplayMode);
        const insight = a.scoreDisplayMode === 'informative' && /insight$/.test(a.id) && a.metricSavings && Object.values(a.metricSavings).some((v) => v > 0);
        if (failing || insight) console.log(`  - [${cat.id}] ${a.id}: ${a.title}${a.displayValue ? ` (${a.displayValue})` : ''}${a.score !== null ? ` score ${a.score}` : ''}`);
      }
    }
  } finally {
    await chrome.kill();
  }
}
