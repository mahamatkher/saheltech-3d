// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// Builds the website from src/: one page per language (French at the root, Arabic in ar/),
// translated from the English master page (src/index.html) with the dictionaries in
// src/i18n/. The stylesheet is inlined (one less download on slow connections) and the
// script URL carries a content hash so browsers pick up changes.
// The build stops if any text on the page has no translation, so nothing is left in English.
// Run: node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';

const SITE = 'https://mahamatkher.github.io/saheltech-3d/';
const PAGES = [
  { code: 'fr', path: '', base: '', out: 'site/index.html' },     // default, at the root
  { code: 'ar', path: 'ar/', base: '../', out: 'site/ar/index.html' },
];

const template = readFileSync('src/index.html', 'utf8');
const css = readFileSync('src/style.css', 'utf8')
  .replace(/\/\*(?!!)[\s\S]*?\*\//g, '')   // comments, except the /*! copyright notice
  .replace(/\s*\n\s*/g, '\n')              // indentation
  .replace(/\n+/g, '\n')
  .replace(/url\("\.\.\/fonts\//g, 'url("assets/fonts/')
  .trim();
const js = readFileSync('site/assets/js/main.js', 'utf8') + readFileSync('site/assets/js/scene.js', 'utf8');
const v = createHash('sha1').update(js).digest('hex').slice(0, 8);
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
    // root page: open the Arabic page for visitors who chose it before, or whose phone is in Arabic
    html = swap(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n  <script>try{var l=localStorage.getItem('lang');if(l?l==='${other.code}':/^${other.code}\\b/i.test(navigator.language||''))location.replace('${other.path}'+location.hash)}catch(e){}</script>`);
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
  html = swap(html, '<!--i18n:lang-header-->', `<a class="lang magnetic" href="${link}" hreflang="${O.code}" lang="${O.code}" data-lang="${O.code}" aria-label="${O.label}">${O.short}</a>`);
  html = swap(html, '<!--i18n:lang-menu-->', `<p class="mono label">${L.word}</p><a class="link lang-link" href="${link}" hreflang="${O.code}" lang="${O.code}" data-lang="${O.code}">${O.label}</a>`);

  const strings = JSON.stringify({ ...d.js, langName: L.name }).replace(/</g, '\\u003c');
  html = html.replace(/<link rel="stylesheet" href="assets\/css\/style\.css[^"]*">/, () => `<style>\n${css}\n</style>`)
    .replace(/<script type="module" src="assets\/js\/main\.js[^"]*"><\/script>/,
      () => `<script type="application/json" id="i18n">${strings}</script>\n  <script type="module" src="assets/js/main.js?v=${v}"></script>`);
  if (page.base) {
    // pages in a sub-folder reach the shared files one level up
    html = html.replace(/(\s(?:src|href|data-img)=")assets\//g, `$1${page.base}assets/`)
      .replace(/(\ssrcset=")([^"]*)"/g, (m, a, list) => `${a}${list.replace(/(^|,\s*)assets\//g, `$1${page.base}assets/`)}"`)
      .replace(/url\("assets\//g, `url("${page.base}assets/`);
  }
  mkdirSync(dirname(page.out), { recursive: true });
  writeFileSync(page.out, html);
  console.log(`${page.out} written (${L.label}, ${(html.length / 1024).toFixed(1)} KB, ${edits.length} translated items, scripts v=${v})`);
}
