// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// Builds the website from src/: one page per language (French at the root, Arabic in ar/),
// translated from the English master page (src/index.html) with the dictionaries in
// src/i18n/. The build stops if any text on the page has no translation, so nothing is left
// in English. It also keeps the site light and fast:
// - scripts (src/js) and the stylesheet are compressed with esbuild; the stylesheet is inlined
//   (one less download) and script addresses carry a content hash so browsers pick up changes
// - the page itself loses its comments and indentation
// - each page asks for its main fonts in its header, so they arrive sooner
// - sw.js keeps a visitor's downloaded files for fast repeat visits and offline use
// - sitemap.xml lists both languages for search engines
// Run: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';
import social from './src/social.mjs';

const SITE = 'https://mahamatkher.github.io/saheltech-3d/';
const PAGES = [   // preload: fonts the first screen needs
  { code: 'fr', path: '', base: '', out: 'site/index.html', preload: ['jakarta.woff2', 'instrument-serif-latin-400-normal.woff2', 'instrument-serif-latin-400-italic.woff2'] },
  // Arabic titles also use the Latin serif (for their spaces, full stops and Latin words), and Arabic text
  // uses Jakarta the same way
  { code: 'ar', path: 'ar/', base: '../', out: 'site/ar/index.html', preload: ['katibeh-arabic.woff2', 'readex-arabic.woff2', 'instrument-serif-latin-400-normal.woff2', 'instrument-serif-latin-400-italic.woff2', 'jakarta.woff2'] },
];
const BUSINESS = { phone: '+235 65 22 70 59', email: 'saheltechtchad@gmail.com', city: "N'Djamena", country: 'TD' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// The Latin fonts are trimmed to these characters (French and English; commands in CREDITS.md).
// The build warns when the text needs another one, so it can be added before it shows in a fallback font.
const LATIN_FONT_CHARS = 'U+0020-007E,U+00A0,U+00A9,U+00AB,U+00B0,U+00B7,U+00BB,U+00C0,U+00C2,U+00C4,U+00C6-00CB,U+00CE,U+00CF,U+00D4,U+00D6,U+00D9,U+00DB,U+00DC,U+00E0,U+00E2,U+00E4,U+00E6-00EB,U+00EE,U+00EF,U+00F4,U+00F6,U+00F9,U+00FB,U+00FC,U+00FF,U+0152,U+0153,U+0178,U+2009,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+202F,U+20AC';
const latinRanges = LATIN_FONT_CHARS.split(',').map((r) => r.slice(2).split('-').map((h) => parseInt(h, 16)));
const notInFonts = (text) => [...new Set(text)].filter((c) => {
  const n = c.codePointAt(0);
  if (n < 0x20 || (n >= 0x0600 && n <= 0x06ff) || (n >= 0x200b && n <= 0x200f) || n === 0x2726) return false;   // Arabic (own fonts), marks, the ✦ symbol
  return !latinRanges.some(([a, b = a]) => n >= a && n <= b);
});

const template = readFileSync('src/index.html', 'utf8');
// scripts: compressed copies for the site; the /*! copyright notices are kept
const SCRIPTS = ['main.js', 'scene.js'];
mkdirSync('site/assets/js', { recursive: true });
const minJs = {};
for (const f of SCRIPTS) {
  minJs[f] = (await transform(readFileSync(`src/js/${f}`, 'utf8'), { loader: 'js', format: 'esm', minify: true, legalComments: 'inline' })).code;
  writeFileSync(`site/assets/js/${f}`, minJs[f]);
}
const v = createHash('sha1').update(Object.values(minJs).join('')).digest('hex').slice(0, 8);
const css = (await transform(readFileSync('src/style.css', 'utf8'), { loader: 'css', minify: true, legalComments: 'inline' })).code
  .replace(/url\((["']?)\.\.\/fonts\//g, 'url($1assets/fonts/')
  .trim();
const dicts = Object.fromEntries(PAGES.map((p) => [p.code, JSON.parse(readFileSync(`src/i18n/${p.code}.json`, 'utf8'))]));

// ---------- a small HTML reader, enough for our own well-formed page ----------
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
function parse(html) {
  const root = { type: 'el', tag: '#root', children: [], parent: null };
  const tagRe = /<!--[\s\S]*?-->|<![^>]*>|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/g;
  let cur = root, pos = 0, m;
  const text = (s, e) => { if (e > s) cur.children.push({ type: 'text', start: s, end: e }); };
  while ((m = tagRe.exec(html))) {
    text(pos, m.index);
    pos = tagRe.lastIndex;
    if (m[0].startsWith('<!')) continue;                       // comment or doctype
    if (m[1]) {                                                // closing tag
      const tag = m[1].toLowerCase();
      if (cur.tag !== tag) throw new Error(`build: </${tag}> at offset ${m.index} does not close <${cur.tag}>`);
      cur.closeStart = m.index; cur.end = pos; cur = cur.parent;
      continue;
    }
    const tag = m[2].toLowerCase();
    const el = { type: 'el', tag, start: m.index, attrStart: m.index + 1 + m[2].length, openEnd: pos, children: [], parent: cur };
    cur.children.push(el);
    if (VOID.has(tag) || m[4] === '/') { el.closeStart = el.end = pos; continue; }
    if (tag === 'script' || tag === 'style') {                 // raw text up to the closing tag
      el.closeStart = html.indexOf(`</${tag}`, pos);
      el.end = pos = html.indexOf('>', el.closeStart) + 1;
      tagRe.lastIndex = pos;
      continue;
    }
    cur = el;
  }
  text(pos, html.length);
  if (cur !== root) throw new Error(`build: <${cur.tag}> is never closed`);
  return root;
}
function attrList(html, el) {
  const out = [], s = html.slice(el.attrStart, el.openEnd);
  const re = /([^\s"'>/=]+)(?:\s*=\s*"([^"]*)")?/g;
  let m;
  while ((m = re.exec(s))) {
    const a = { name: m[1].toLowerCase(), value: m[2] };
    if (m[2] !== undefined) { a.start = el.attrStart + m.index + m[0].indexOf('"') + 1; a.end = a.start + m[2].length; }
    out.push(a);
  }
  return out;
}

// ---------- what needs translating ----------
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
const plain = (s) => decode(s.replace(/<[^>]*>/g, ''));
const hasLetters = (s) => /\p{L}/u.test(plain(s));
// names, numbers, emails and symbols read the same in every language
const NAMES = /SahelTech|Sahel|Tech|WhatsApp|Facebook|Instagram|LinkedIn|TikTok|YouTube|Telegram|\bX\b|\b[IVX]+\b/g;
const neutral = (s) => !/\p{L}/u.test(plain(s).replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '').replace(NAMES, ''));
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const TEXT_ATTRS = new Set(['aria-label', 'title', 'alt', 'placeholder', 'data-cursor']);
const META_KEYS = new Set(['description', 'copyright', 'og:title', 'og:description']);

const root = parse(template);
const units = [], attrJobs = [];
(function walk(node) {
  for (const el of node.children) {
    if (el.type !== 'el') continue;
    const list = attrList(template, el);
    const metaKey = el.tag === 'meta' && (list.find((a) => a.name === 'name' || a.name === 'property') || {}).value;
    for (const a of list) if (a.value !== undefined && (TEXT_ATTRS.has(a.name) || (a.name === 'content' && META_KEYS.has(metaKey)))) attrJobs.push(a);
    if (el.tag === 'script' || el.tag === 'style' || el.tag === 'svg') continue;
    // an element with its own text is translated as a whole (inner markup included)
    if (el.children.some((k) => k.type === 'text' && /\S/.test(template.slice(k.start, k.end)))) units.push(el);
    else walk(el);
  }
})(root);

function unitEdit(el, dict, missing, used) {
  const kids = el.children, src = (k) => template.slice(k.start, k.end);
  const skip = (k) => (k.type === 'text' && !/\S/.test(src(k))) || (k.type === 'el' && !hasLetters(src(k)));
  let a = 0, b = kids.length;                 // leave decorations (✦, dots, inputs) at either end alone
  while (a < b && skip(kids[a])) a++;
  while (b > a && skip(kids[b - 1])) b--;
  if (a >= b) return null;
  let s = kids[a].start, e = kids[b - 1].end;
  const mid = template.slice(s, e);
  s += mid.length - mid.trimStart().length;
  e -= mid.length - mid.trimEnd().length;
  const key = norm(template.slice(s, e));
  if (neutral(key)) return null;
  if (!(key in dict)) { missing.add(key); return null; }
  used.add(key);
  return { start: s, end: e, text: dict[key] };
}
function attrEdit(a, dict, missing, used) {
  const key = norm(a.value);
  if (!key || neutral(key)) return null;
  if (!(key in dict)) { missing.add(key); return null; }
  used.add(key);
  return { start: a.start, end: a.end, text: dict[key].replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') };
}
function applyEdits(html, edits) {
  edits.sort((x, y) => y.start - x.start);
  for (let i = 1; i < edits.length; i++) if (edits[i].end > edits[i - 1].start) throw new Error('build: overlapping translations');
  for (const e of edits) html = html.slice(0, e.start) + e.text + html.slice(e.end);
  return html;
}
function swap(html, from, to) {
  if (!html.includes(from)) throw new Error(`build: "${from}" not found in src/index.html`);
  return html.replace(from, () => to);
}

// ---------- build each language ----------
const jsKeys = Object.keys(dicts[PAGES[0].code].js).sort().join();
const url = (p) => SITE + p.path;
for (const page of PAGES) {
  const d = dicts[page.code], L = d.lang;
  const other = PAGES.find((p) => p !== page), O = dicts[other.code].lang;
  if (Object.keys(d.js).sort().join() !== jsKeys) throw new Error(`build: ${page.code}.json "js" keys differ from ${PAGES[0].code}.json`);

  const missing = new Set(), used = new Set();
  const edits = [...units.map((u) => unitEdit(u, d.t, missing, used)), ...attrJobs.map((a) => attrEdit(a, d.t, missing, used))].filter(Boolean);
  if (missing.size) throw new Error(`build: src/i18n/${page.code}.json has no translation for:\n  ${[...missing].join('\n  ')}`);
  const unused = Object.keys(d.t).filter((k) => !used.has(k));
  if (unused.length) console.warn(`note: ${page.code}.json has ${unused.length} entries the page no longer uses:\n  ${unused.join('\n  ')}`);
  let html = applyEdits(template, edits);

  const link = page.base + other.path;
  html = swap(html, '<html lang="en">', `<html lang="${L.code}" dir="${L.dir}">`);
  if (page.path === '') {
    // Root page: open the Arabic page for visitors who chose it before, or whose phone is in Arabic.
    // - A visitor arriving from the Arabic page has just switched to French: stay, and remember it
    //   (this also works when they tap before the page's script has loaded).
    // - The Back button never sends anyone forward again.
    const redirect = (await transform(`(function () { try {
      var chosen = localStorage.getItem('lang');
      var otherPage = location.href.replace(/[?#].*/, '').replace(/[^/]*$/, '') + '${other.path}';
      var nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
      if (document.referrer.indexOf(otherPage) === 0) localStorage.setItem('lang', '${page.code}');
      else if (!(nav && nav.type === 'back_forward') && (chosen ? chosen === '${other.code}' : /^${other.code}\\b/i.test(navigator.language || ''))) location.replace('${other.path}' + location.hash);
    } catch (e) {} })();`, { loader: 'js', minify: true, target: 'es2015' })).code.trim();
    html = swap(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n  <script>${redirect}</script>`);
  }
  html = swap(html, '<meta property="og:image" content="assets/brand/og-image.jpg">', [
    `<meta property="og:image" content="${SITE}assets/brand/og-image.jpg">`,
    `<meta property="og:url" content="${url(page)}">`,
    `<meta property="og:locale" content="${L.locale}">`,
    `<meta property="og:locale:alternate" content="${O.locale}">`,
    `<link rel="canonical" href="${url(page)}">`,
    ...PAGES.map((p) => `<link rel="alternate" hreflang="${p.code}" href="${url(p)}">`),
    `<link rel="alternate" hreflang="x-default" href="${url(PAGES[0])}">`,
  ].join('\n  '));
  // globe button: one tap opens the page in the other language. It is named after that
  // language in its own words (Français, العربية), which is how visitors look for it.
  html = swap(html, '<!--i18n:lang-header-->', `<a class="lang__btn magnetic" href="${link}" hreflang="${O.code}" lang="${O.code}" data-lang="${O.code}" aria-label="${esc(O.label)}" title="${esc(O.label)}" data-cursor="${esc(O.label)}"><svg class="lang__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="3.6" ry="9"/><path d="M3 12h18"/></svg></a>`);
  html = swap(html, '<!--i18n:lang-menu-->', `<p class="mono label">${L.word}</p><a class="link lang-link" href="${link}" hreflang="${O.code}" lang="${O.code}" data-lang="${O.code}">${O.label}</a>`);

  // business details for search engines (schema.org), in the page's language
  const descKey = template.match(/<meta name="description" content="([^"]*)">/)[1];
  const profiles = Object.values(social).filter(Boolean);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE}#organization`,
    name: 'SahelTech',
    url: SITE,
    logo: `${SITE}assets/brand/apple-touch-icon.png`,
    image: `${SITE}assets/brand/og-image.jpg`,
    description: d.t[descKey.replace(/&#39;/g, "'")] || d.t[descKey],
    email: BUSINESS.email,
    telephone: BUSINESS.phone,
    address: { '@type': 'PostalAddress', addressLocality: BUSINESS.city, addressCountry: BUSINESS.country },
    areaServed: { '@type': 'Country', name: 'Chad' },
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: BUSINESS.phone, email: BUSINESS.email, availableLanguage: PAGES.map((p) => p.code) },
    ...(profiles.length ? { sameAs: profiles } : {}),
  };
  if (!ld.description) throw new Error('build: no translation found for the page description');
  for (const f of page.preload) if (!existsSync(`site/assets/fonts/${f}`)) throw new Error(`build: preload font missing: ${f}`);
  html = swap(html, '<link rel="stylesheet"', [
    ...page.preload.map((f) => `<link rel="preload" href="assets/fonts/${f}" as="font" type="font/woff2" crossorigin>`),
    '<link rel="stylesheet"',
  ].join('\n  '));
  html = swap(html, '<meta property="og:title" content="SahelTech">', [
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="SahelTech">',
    '<meta property="og:title" content="SahelTech">',
  ].join('\n  '));
  html = swap(html, `<link rel="canonical"`, [
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(d.t[template.match(/<title>([^<]*)<\/title>/)[1]])}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    '<link rel="canonical"',
  ].join('\n  '));
  html = swap(html, '</head>', `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n</head>`);

  // social icons: a link when src/social.mjs has the address, otherwise a plain "coming soon" icon
  let socialCount = 0;
  html = html.replace(/<a target="_blank" rel="noopener" aria-label="([^"]+)" data-social="(\w+)"( style="[^"]*")>(<svg[\s\S]*?<\/svg>)<\/a>/g, (m, label, key, style, svg) => {
    socialCount++;
    if (!(key in social)) throw new Error(`build: src/social.mjs has no entry for "${key}"`);
    return social[key]
      ? `<a href="${esc(social[key])}" target="_blank" rel="noopener" aria-label="${label}" data-cursor="${esc(d.js.open)}"${style}>${svg}</a>`
      : `<span class="is-soon" role="img" aria-label="${label} ${esc(d.js.soon)}" title="${label} ${esc(d.js.soon)}"${style}>${svg}</span>`;
  });
  if (socialCount !== Object.keys(social).length) throw new Error(`build: found ${socialCount} social icons in src/index.html but src/social.mjs lists ${Object.keys(social).length}`);

  const strings = JSON.stringify({ ...d.js, langName: L.name }).replace(/</g, '\\u003c');
  html = html.replace(/<link rel="stylesheet" href="assets\/css\/style\.css[^"]*">/, () => `<style>\n${css}\n</style>`)
    .replace(/<script type="module" src="assets\/js\/main\.js[^"]*"><\/script>/,
      () => `<script type="application/json" id="i18n">${strings}</script>\n  <script type="module" src="assets/js/main.js?v=${v}"></script>`);
  if (page.base) {
    // pages in a sub-folder reach the shared files one level up
    html = html.replace(/(\s(?:src|href|data-img)=")assets\//g, `$1${page.base}assets/`)
      .replace(/(\ssrcset=")([^"]*)"/g, (m, a, list) => `${a}${list.replace(/(^|,\s*)assets\//g, `$1${page.base}assets/`)}"`)
      .replace(/url\((["']?)assets\//g, `url($1${page.base}assets/`);
  }
  // smaller page: no comments (except the copyright notice) and no indentation
  html = html.replace(/<!--[\s\S]*?-->/g, (c) => (c.includes('©') ? c : ''))
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{2,}/g, '\n');
  const visible = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const missingChars = notInFonts(visible + Object.values(d.js).join(''));
  if (missingChars.length) console.warn(`note: ${page.code} text uses characters the trimmed Latin fonts lack: ${missingChars.map((c) => `${c} (U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`).join(', ')}. Add them to LATIN_FONT_CHARS and to the font commands in CREDITS.md.`);
  mkdirSync(dirname(page.out), { recursive: true });
  writeFileSync(page.out, html);
  console.log(`${page.out} written (${L.label}, ${(html.length / 1024).toFixed(1)} KB, ${edits.length} translated items, scripts v=${v})`);
}

// ---------- sitemap for search engines: both languages, each pointing to the other ----------
const alternates = [...PAGES.map((p) => `<xhtml:link rel="alternate" hreflang="${p.code}" href="${url(p)}"/>`), `<xhtml:link rel="alternate" hreflang="x-default" href="${url(PAGES[0])}"/>`].join('');
writeFileSync('site/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${PAGES.map((p) => `<url><loc>${url(p)}</loc>${alternates}</url>`).join('\n')}
</urlset>
`);

// ---------- service worker: fast repeat visits and an offline copy ----------
// Its version follows the files in site/assets, so any change to them replaces the saved copies.
const listFiles = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listFiles(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const assetHash = createHash('sha1');
for (const f of listFiles('site/assets').sort()) assetHash.update(f).update(readFileSync(f));
const sv = assetHash.digest('hex').slice(0, 8);
writeFileSync('site/sw.js', `/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */
// Written by build.mjs. Keeps the files a visitor has downloaded, so the next visit loads from
// the phone and the site still opens offline. Pages come from the network first, so changes
// show at once; the saved page is used when the network is down or very slow.
const CACHE = 'saheltech-${sv}';
const SLOW_MS = 4000;
const inScope = (u) => typeof u === 'string' && u.startsWith(self.registration.scope);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('saheltech-') && key !== CACHE) await caches.delete(key);
  // ask for the page while this worker starts up, instead of after
  if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
  await self.clients.claim();
})()));
// the page sends the files its first visit already downloaded (still in the browser's cache, so no extra data)
self.addEventListener('message', (e) => {
  const m = e.data;
  if (!m || m.type !== 'save' || !Array.isArray(m.urls)) return;
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(m.urls.filter(inScope).map((u) => c.match(u, { ignoreSearch: u.indexOf('/assets/') < 0 }).then((hit) => hit || c.add(u)).catch(() => {})))));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !inScope(req.url) || req.headers.has('range')) return;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  e.respondWith(req.mode === 'navigate' ? page(e) : file(e));
});
async function page(e) {
  const net = Promise.resolve(e.preloadResponse).then((r) => r || fetch(e.request));
  e.waitUntil(net.then((res) => {
    if (!res.ok || res.redirected) return;
    const copy = res.clone();
    return caches.open(CACHE).then((c) => c.put(e.request.url.split(/[?#]/)[0], copy));
  }).catch(() => {}));
  const saved = await caches.match(e.request, { cacheName: CACHE, ignoreSearch: true });
  if (!saved) return net;
  return Promise.race([net.catch(() => saved), new Promise((r) => setTimeout(() => r(saved), SLOW_MS))]);
}
async function file(e) {
  const saved = await caches.match(e.request, { cacheName: CACHE });
  if (saved) return saved;
  const res = await fetch(e.request);
  if (res.ok && res.type === 'basic') {
    const copy = res.clone();
    e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {}));
  }
  return res;
}
`);
console.log(`site/sitemap.xml and site/sw.js written (saved-files version ${sv})`);
