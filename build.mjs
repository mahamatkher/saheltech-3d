// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// Builds the website from src/ into site/: fifteen pages (home, about, services and a page per service,
// divisions and a page per division, how we work, contact), each in French (at the root) and Arabic (in ar/).
// - Pages are put together from src/components/: layout.html is the shell, header.html and footer.html go on
//   every page, and each page has its own parts (MAIN below). The service and division pages are made from
//   the cards of their overview page (services.html, divisions.html) with one template each (service.html,
//   division.html); the cards also fill the navbar's drop-down lists, the phone menu and the bar above the
//   pages of each section. The home page sums up the company (brief.html) with the text of the other pages'
//   parts, taken from them here, so it always says the same as they do.
// - The components are written in English; src/i18n/fr.json and ar.json hold the French and Arabic text,
//   keyed by the English. The build stops if any text has no translation, so nothing is left in English.
// - Links in the components are written from the site root (/contact/, /#about) and made relative here, so
//   the site works at any address (GitHub Pages serves it under /saheltech-3d/). A link to an unknown page
//   stops the build.
// - Search engines: each page gets its own title, description, canonical address, its other-language version
//   (hreflang), link-preview tags and schema.org data (the company, the page, its breadcrumb, the services);
//   sitemap.xml lists every page with its other-language version and the date each last changed.
// - Security: GitHub Pages sends no security headers except HSTS, and a site cannot add any. So each page
//   carries what works from inside the page: a Content Security Policy and a referrer policy in <meta> tags,
//   and a script that hides the page when another site shows it in a frame (the header that forbids
//   framing, frame-ancestors / X-Frame-Options, has no <meta> form).
// - Light and fast, the whole site under 1 MB: scripts and the stylesheet are compressed with esbuild; the
//   stylesheet and the social icons are one shared file each (downloaded once, not copied into every page);
//   their addresses carry a content hash, so browsers pick up changes; each photo is one WebP of 600 px;
//   pages lose their comments and indentation; each page preloads its main fonts; sw.js keeps a visitor's
//   downloaded files for fast repeat visits and offline use.
// - The home page's dunes are a still drawing (site/assets/img/dunes-*.svg), written here from src/dunes.mjs:
//   no 3D, no animation, nothing for the graphics chip to keep drawing.
// Run: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';
import social from './src/social.mjs';
import { dunesSVG } from './src/dunes.mjs';

const SITE = 'https://mahamatkher.github.io/saheltech-3d/';
const LANGS = [   // preload: fonts the first screen needs
  { code: 'fr', prefix: '', preload: ['jakarta.woff2', 'instrument-serif-latin-400-normal.woff2', 'instrument-serif-latin-400-italic.woff2'] },
  // Arabic titles also use the Latin serif (for their spaces, full stops and Latin words), and Arabic text
  // uses Jakarta the same way
  { code: 'ar', prefix: 'ar/', preload: ['katibeh-arabic.woff2', 'readex-arabic.woff2', 'instrument-serif-latin-400-normal.woff2', 'instrument-serif-latin-400-italic.woff2', 'jakarta.woff2'] },
];
// The pages written by hand, in the order of their "Next" links. parts: files in src/components/. name: the
// page's name in the "Next" link. title and description: what search results and link previews show (keep
// titles under about 65 characters and descriptions under about 160). All in English; the translations are in
// src/i18n/. type: the schema.org page type. sub: the page's cards each make a page (services, divisions),
// which follow it in the "Next" order (see "the service and division pages" below).
const MAIN = [
  { slug: '', parts: ['hero', 'brief'], type: 'WebPage',
    title: 'SahelTech · Technology at the service of Chad',
    description: "SahelTech is a technology and business-services company in N'Djamena: websites and apps, business software, IT support, CCTV and security, digital payments, travel and visas.",
    social: "Technology, digital and business services from N'Djamena." },
  { slug: 'a-propos/', parts: ['about', 'mission'], name: 'About', type: 'AboutPage',
    title: 'Who we are: mission, vision and values · SahelTech',
    description: "SahelTech brings software, IT support, security, digital payments and travel together in one company in N'Djamena. Our mission, vision and values." },
  { slug: 'services/', parts: ['services'], name: 'Services', type: 'CollectionPage', sub: 'services',
    title: "IT, payment and travel services in N'Djamena · SahelTech",
    description: "Websites and mobile apps, business software, IT support and training, CCTV and security, digital payments, travel and visas: six SahelTech services in N'Djamena, Chad." },
  { slug: 'departements/', parts: ['divisions'], name: 'Divisions', type: 'CollectionPage', sub: 'divisions',
    title: 'Our divisions: Technology, Digital and Travel · SahelTech',
    description: 'SahelTech Technology, SahelTech Digital and SahelTech Travel: three divisions and one contact person for your projects in Chad.' },
  { slug: 'methode/', parts: ['approach'], name: 'How we work', type: 'WebPage',
    title: 'How we work: systems that are simple to use · SahelTech',
    description: 'How SahelTech works: we show you working versions early, build in independent modules and design for phones first.' },
  { slug: 'contact/', parts: ['contact'], name: 'Contact', type: 'ContactPage',
    title: "Contact us in N'Djamena · SahelTech",
    description: "Contact SahelTech in N'Djamena: +235 65 22 70 59, saheltechtchad@gmail.com, or send us a message about your project." },
];
// The titles of the service and division pages (their address comes from their card's link, their description is
// the card's text)
const SUB_TITLES = {
  'services/sites-web-applications/': "Websites and mobile apps in N'Djamena · SahelTech",
  'services/logiciels-de-gestion/': "Business software in N'Djamena · SahelTech",
  'services/support-informatique/': "IT support and training in N'Djamena · SahelTech",
  'services/videosurveillance-securite/': "CCTV and security systems in N'Djamena · SahelTech",
  'services/paiement-numerique/': "Digital payment solutions in N'Djamena · SahelTech",
  'services/voyages-visas/': "Travel and visas from N'Djamena · SahelTech",
  'departements/technologie/': 'Technology division: software, IT and security · SahelTech',
  'departements/numerique/': 'Digital division: digital payments and mobile money · SahelTech',
  'departements/voyages/': 'Travel division: visas, flights and hotels · SahelTech',
};
// Addresses of the old one-page site (its sections) open the page that holds that section now
const MOVED = { '#about': 'a-propos/', '#services': 'services/', '#divisions': 'departements/', '#approach': 'methode/', '#contact': 'contact/' };
// Where the contact form sends messages (allowed by the Content Security Policy). Change it here if the form
// moves to another service.
const FORM_SERVICE = 'https://formsubmit.co';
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

const read = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const component = (name) => {
  const f = `src/components/${name}.html`;
  if (!existsSync(f)) throw new Error(`build: ${f} does not exist`);
  return read(f).replace(/\n+$/, '');
};
const layout = component('layout'), header = component('header'), footer = component('footer');
const fill = (file, values) => component(file).replace(/\{\{(\w+)\}\}/g, (m, k) => {
  if (!(k in values)) throw new Error(`build: src/components/${file}.html: nothing to put in {{${k}}}`);
  return values[k];
});
// scripts: compressed copies for the site; the /*! copyright notices are kept
const SCRIPTS = ['main.js'];
mkdirSync('site/assets/js', { recursive: true });
const minJs = {};
for (const f of SCRIPTS) {
  minJs[f] = (await transform(read(`src/js/${f}`), { loader: 'js', format: 'esm', minify: true, legalComments: 'inline' })).code;
  writeFileSync(`site/assets/js/${f}`, minJs[f]);
}
const v = createHash('sha1').update(Object.values(minJs).join('')).digest('hex').slice(0, 8);
// the dunes drawings (see src/dunes.mjs): wide screens, and screens taller than wide
mkdirSync('site/assets/img', { recursive: true });
for (const tall of [false, true]) writeFileSync(`site/assets/img/dunes-${tall ? 'tall' : 'wide'}.svg`, dunesSVG(tall));
// the stylesheet: one shared file (every page used to carry its own copy, 34 KB each), with its version
mkdirSync('site/assets/css', { recursive: true });
const css = (await transform(read('src/style.css'), { loader: 'css', minify: true, legalComments: 'inline' })).code.trim() + '\n';
writeFileSync('site/assets/css/style.css', css);
const cssV = createHash('sha1').update(css).digest('hex').slice(0, 8);
// main.js's messages for the contact form (only the page with the form gets them)
const FORM_STRINGS = ['errName', 'errEmail', 'errPhone', 'errTopic', 'errMessage', 'sent', 'failed', 'slow', 'byWhatsApp', 'byEmail'];
// the social icons of the footer, collected from the pages into one shared file (site/assets/img/social.svg)
const SOCIAL_ICONS = {};
const dicts = Object.fromEntries(LANGS.map((l) => [l.code, JSON.parse(read(`src/i18n/${l.code}.json`))]));

// ---------- a small HTML reader, enough for our own well-formed pages ----------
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

// ---------- the service and division pages, made from the cards of their overview page ----------
// Each <li class="scard"> in services.html and <li class="dcard"> in divisions.html makes one page, with
// service.html or division.html (their double-brace markers filled from the card). The link in the card's
// name gives the page's address. The cards also fill the lists of the navbar, the phone menu and the bar
// above each section's pages (the <!--list:...--> markers).
function cardsOf(file, cls) {
  const src = component(file), found = [];
  (function walk(node) {
    for (const el of node.children) {
      if (el.type !== 'el') continue;
      const c = (attrList(src, el).find((a) => a.name === 'class') || {}).value || '';
      if (el.tag === 'li' && c.split(/\s+/).includes(cls)) found.push(el); else walk(el);
    }
  })(parse(src));
  if (!found.length) throw new Error(`build: src/components/${file}.html has no ${cls} cards`);
  return found.map((el) => {
    const inner = src.slice(el.openEnd, el.closeStart);
    const attrs = Object.fromEntries(attrList(src, el).map((a) => [a.name, a.value]));
    const get = (re, what) => {
      const m = inner.match(re);
      if (!m) throw new Error(`build: src/components/${file}.html: a ${cls} card has no ${what}`);
      return m[1].trim();
    };
    const data = (name) => {
      if (!attrs[name]) throw new Error(`build: src/components/${file}.html: a ${cls} card has no ${name}=""`);
      return attrs[name];
    };
    return { get, data };
  });
}
// a photo: one WebP, 600 px wide (site/assets/img/<name>-600.webp). WebP shows in every browser of recent years
// (AVIF does not: older iPhones, UC Browser), and one copy per photo keeps the whole site under 1 MB. 600 px
// is what most screens picked from the old sizes (phones, laptops). Decorative, so no alt text
function picture(name, w, h, cls = '') {
  const file = `assets/img/${name}-600.webp`;
  if (!existsSync(`site/${file}`)) throw new Error(`build: photo missing: site/${file}`);
  return `<picture${cls && ` class="${cls}"`}><img src="${file}" width="${w}" height="${h}" alt=""${cls && ' loading="lazy"'} decoding="async"></picture>`;
}
const SERVICES = cardsOf('services', 'scard').map(({ get, data }) => ({
  slug: get(/<h2 class="scard__name"><a href="\/([^"]+)">/, 'link in its name'),
  name: get(/<h2 class="scard__name"><a [^>]*>([\s\S]*?)<\/a><\/h2>/, 'name'),
  num: get(/<span class="scard__num">([^<]+)<\/span>/, 'number'),
  tag: get(/<span class="scard__tag">([^<]+)<\/span>/, 'division name'),
  text: get(/<p class="scard__text">([\s\S]*?)<\/p>/, 'text'),
  chips: get(/<ul class="chips mono">([\s\S]*?)<\/ul>/, 'details'),
  photo: data('data-photo'), division: data('data-division'),
}));
const DIVISIONS = cardsOf('divisions', 'dcard').map(({ get, data }) => ({
  slug: get(/<h2><a href="\/([^"]+)">/, 'link in its name'),
  name: get(/<h2><a [^>]*>([\s\S]*?)<\/a><\/h2>/, 'name'),
  idx: get(/<span class="mono dcard__idx">([^<]+)<\/span>/, 'number'),
  text: get(/<p>([\s\S]*?)<\/p>/, 'text'),
  list: get(/<ul class="mono">([\s\S]*?)<\/ul>/, 'list'),
  photo: data('data-photo'), tag: data('data-tag'),
}));
for (const s of SERVICES) {
  if (!DIVISIONS.some((d) => d.slug === s.division)) throw new Error(`build: the service ${s.slug} belongs to a division with no page: ${s.division}`);
}
for (const d of DIVISIONS) {
  if (!SERVICES.some((s) => s.division === d.slug)) throw new Error(`build: no service belongs to the division ${d.slug}`);
}
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const subPage = (parent, card, body) => {
  if (!card.slug.startsWith(parent.slug) || !card.slug.endsWith('/')) throw new Error(`build: the page of a card on /${parent.slug} must be in that folder: /${card.slug}`);
  if (!SUB_TITLES[card.slug]) throw new Error(`build: SUB_TITLES has no title for /${card.slug}`);
  return { slug: card.slug, parent: parent.slug, name: card.name, type: 'WebPage', title: SUB_TITLES[card.slug], description: card.text, card, body };
};
const PAGES = MAIN.flatMap((p) => [p, ...(
  p.sub === 'services' ? SERVICES.map((s) => subPage(p, s, fill('service', {
    ...s, photo: picture(s.photo, 600, 750),
  })))
  : p.sub === 'divisions' ? DIVISIONS.map((d) => subPage(p, d, fill('division', {
    ...d, photo: picture(d.photo, 600, 400),
    services: SERVICES.filter((s) => s.division === d.slug)
      .map((s) => `<li><a href="/${s.slug}"><span class="mono">${s.num}</span><span class="explore__name">${s.name}</span>${ARROW}</a></li>`).join(''),
  })))
  : [])]);
for (const slug of Object.keys(SUB_TITLES)) if (!PAGES.some((p) => p.slug === slug)) throw new Error(`build: SUB_TITLES has a title for /${slug}, which no card links to`);
const overview = (sub) => MAIN.find((p) => p.sub === sub);
const LISTS = {
  services: SERVICES.map((s) => `<li><a href="/${s.slug}"><span class="mono">${s.num}</span>${s.name}</a></li>`).join(''),
  divisions: DIVISIONS.map((d) => `<li><a href="/${d.slug}">${d.tag}</a></li>`).join(''),
};
for (const sub of ['services', 'divisions']) LISTS[`subnav-${sub}`] = `<li><a href="/${overview(sub).slug}">${overview(sub).name}</a></li>${LISTS[sub]}`;
// the home page's summary of the company (brief.html), in the words of the other pages, taken from their parts:
// the about page's text, facts and values, the mission and vision, the titles of the services, divisions, method
// and contact pages, the method's steps, and a short card for each service and division (name, text, link)
const take = (file, re, what) => {
  const found = [...component(file).matchAll(new RegExp(re.source, 'g'))].map((m) => m[1].trim());
  if (!found.length) throw new Error(`build: src/components/${file}.html: no ${what} found for the home page's summary`);
  return found;
};
// each text of the summary has its photo, downloaded only when the visitor gets near it, and shows its first lines
// (data-more: main.js adds a "Read more" button that opens the rest in place)
const homePhoto = (name) => picture(name, 600, 400, 'brief__photo');
const cardPhoto = (x, h) => picture(x.photo, 600, h, `brief__photo p-${x.photo}`);
const STEP_PHOTOS = ['step-early', 'step-parts', 'step-phone'];   // in the order of the steps in approach.html
for (const name of ['about', 'mission', 'vision', 'contact']) LISTS[`brief-photo-${name}`] = homePhoto(`home-${name}`);
const [mission, vision] = take('mission', /<p class="mission__text[^"]*">([\s\S]*?)<\/p>/, 'mission and vision');
const values = take('about', /<div class="marquee__track">([\s\S]*?)<\/div>/, 'values')[0];
Object.assign(LISTS, {
  'brief-statement': take('about', /<p class="statement__text[^"]*">([\s\S]*?)<\/p>/, 'text')[0],
  'brief-facts': take('about', /(<div class="fact">[\s\S]*?<\/div>)/, 'facts').join(''),
  'brief-mission': mission, 'brief-vision': vision,
  // the values slide by twice in a row on the about page; each once here
  'brief-values': [...new Set([...values.matchAll(/<span>(?:<em>)?([^<]+?)(?:<\/em>)?<\/span>/g)].map((m) => m[1]))].map((x) => `<li>${x}</li>`).join(''),
  // h2 on the method page, h3 here (under the row's heading)
  'brief-steps': take('approach', /(<li class="step">[\s\S]*?<\/li>)/, 'steps').map((x, i) => {
    if (!STEP_PHOTOS[i]) throw new Error(`build: STEP_PHOTOS has no photo for step ${i + 1}`);
    return x.replace('<h2>', () => `${homePhoto(STEP_PHOTOS[i])}<h2>`).replace('<p>', '<p data-more>').replace(/<(\/?)h2>/g, '<$1h3>');
  }).join(''),
  'brief-services': SERVICES.map((x) => `<li class="brief__card">${cardPhoto(x, 750)}<p class="brief__top mono"><span>${x.num}</span><span>${x.tag}</span></p><h3><a href="/${x.slug}">${x.name}</a></h3><p data-more>${x.text}</p></li>`).join(''),
  'brief-divisions': DIVISIONS.map((x) => `<li class="brief__card">${cardPhoto(x, 400)}<p class="brief__top mono"><span>${x.idx}</span></p><h3><a href="/${x.slug}">${x.name}</a></h3><p data-more>${x.text}</p></li>`).join(''),
});
for (const file of ['services', 'divisions', 'approach', 'contact']) LISTS[`brief-title-${file}`] = take(file, /<h1 class="h2[^"]*">([\s\S]*?)<\/h1>/, 'title')[0];
if (!LISTS['brief-values'] || !vision) throw new Error('build: the home page\'s summary found no values, or no vision');

// ---------- translating a page ----------
const decode = (s) => s.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const plain = (s) => decode(s.replace(/<[^>]*>/g, ''));
const hasLetters = (s) => /\p{L}/u.test(plain(s));
// names, numbers, emails and symbols read the same in every language
const NAMES = /SahelTech|Sahel|Tech|WhatsApp|Facebook|Instagram|LinkedIn|TikTok|YouTube|Telegram|\bX\b|\b[IVX]+\b/g;
const neutral = (s) => !/\p{L}/u.test(plain(s).replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '').replace(NAMES, ''));
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const TEXT_ATTRS = new Set(['aria-label', 'title', 'alt', 'placeholder']);
const META_KEYS = new Set(['description', 'copyright', 'og:title', 'og:description']);

function translate(html, dict, missing, used) {
  const units = [], attrJobs = [];
  (function walk(node) {
    for (const el of node.children) {
      if (el.type !== 'el') continue;
      const list = attrList(html, el);
      const metaKey = el.tag === 'meta' && (list.find((a) => a.name === 'name' || a.name === 'property') || {}).value;
      for (const a of list) if (a.value !== undefined && (TEXT_ATTRS.has(a.name) || (a.name === 'content' && META_KEYS.has(metaKey)))) attrJobs.push(a);
      if (el.tag === 'script' || el.tag === 'style' || el.tag === 'svg') continue;
      // an element with its own text is translated as a whole (inner markup included)
      if (el.children.some((k) => k.type === 'text' && /\S/.test(html.slice(k.start, k.end)))) units.push(el);
      else walk(el);
    }
  })(parse(html));
  const lookup = (key) => {
    if (!(key in dict)) { missing.add(key); return null; }
    used.add(key);
    return dict[key];
  };
  const unitEdit = (el) => {
    const kids = el.children, src = (k) => html.slice(k.start, k.end);
    const skip = (k) => (k.type === 'text' && !/\S/.test(src(k))) || (k.type === 'el' && !hasLetters(src(k)));
    let a = 0, b = kids.length;                 // leave decorations (✦, dots, inputs) at either end alone
    while (a < b && skip(kids[a])) a++;
    while (b > a && skip(kids[b - 1])) b--;
    if (a >= b) return null;
    let s = kids[a].start, e = kids[b - 1].end;
    const mid = html.slice(s, e);
    s += mid.length - mid.trimStart().length;
    e -= mid.length - mid.trimEnd().length;
    const key = norm(html.slice(s, e));
    if (neutral(key)) return null;
    const text = lookup(key);
    return text === null ? null : { start: s, end: e, text };
  };
  const attrEdit = (a) => {
    const key = norm(a.value);
    if (!key || neutral(key)) return null;
    const text = lookup(key);
    return text === null ? null : { start: a.start, end: a.end, text: esc(text) };
  };
  const edits = [...units.map(unitEdit), ...attrJobs.map(attrEdit)].filter(Boolean).sort((x, y) => y.start - x.start);
  for (let i = 1; i < edits.length; i++) if (edits[i].end > edits[i - 1].start) throw new Error('build: overlapping translations');
  for (const e of edits) html = html.slice(0, e.start) + e.text + html.slice(e.end);
  return { html, count: edits.length };
}
function swap(html, from, to) {
  if (!html.includes(from)) throw new Error(`build: "${from}" not found in the page`);
  return html.replace(from, () => to);
}

// ---------- addresses ----------
const folder = (lang, page) => lang.prefix + page.slug;               // e.g. 'ar/services/'; '' is the site root
const url = (lang, page) => SITE + folder(lang, page);
const depth = (f) => f.split('/').filter(Boolean).length;
// the relative address from one folder of the site to another
function rel(from, to) {
  const a = from.split('/').filter(Boolean), b = to.split('/').filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return '../'.repeat(a.length - i) + b.slice(i).map((s) => `${s}/`).join('') || './';
}
const SLUGS = new Set(PAGES.map((p) => p.slug));

// ---------- the script at the top of every page ----------
// Runs before anything shows: marks that scripts work (style.css) and whether the visitor asked for less data
// (data saver, or a 2G connection: class lite, so the dunes drawing is never downloaded), hides the page inside
// another site's frame,
// sends old one-page addresses (/#contact) to their page, and on French pages opens the Arabic version for
// visitors who chose it before or whose phone is in Arabic:
// - a visitor arriving from an Arabic page has just switched to French: stay, and remember it (this also works
//   when they tap before the page's script has loaded)
// - the Back button never sends anyone forward again
async function headScript(lang, page) {
  const first = lang === LANGS[0], home = page.slug === '', other = LANGS[1], toRoot = '../'.repeat(depth(folder(lang, page)));
  const redirects = !home && !first ? '' : `try {
      var page = ${JSON.stringify(page.slug)}, hash = location.hash, go = false;
      ${home ? `var moved = ${JSON.stringify(MOVED)}; if (moved[hash]) { page = moved[hash]; hash = ''; go = true; }` : ''}
      ${first ? `var chosen = localStorage.getItem('lang');
      var otherRoot = new URL('${toRoot}${other.prefix}', location.href).href;
      var nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
      if (document.referrer.indexOf(otherRoot) === 0) localStorage.setItem('lang', '${lang.code}');
      else if (!(nav && nav.type === 'back_forward') && (chosen ? chosen === '${other.code}' : /^${other.code}\\b/i.test(navigator.language || ''))) {
        location.replace('${toRoot}${other.prefix}' + page + location.search + hash);
        return;
      }` : ''}
      if (go) location.replace(page + location.search + hash);
    } catch (e) {}`;
  const code = `(function () {
    var d = document.documentElement;
    d.classList.add('js');
    var c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) d.classList.add('lite');
    if (window.top !== window.self) { d.classList.add('framed'); try { window.top.location.replace(location.href); } catch (e) {} }
    ${redirects}
  })();`;
  return (await transform(code, { loader: 'js', minify: true, target: 'es2015' })).code.trim();
}

// ---------- Content Security Policy, from the finished page ----------
// Scripts: the site's own files, plus the inline script(s) above by their exact content (sha256). The JSON
// blocks (translations, schema.org) are data, never run. Styles: the inlined stylesheet by its content; the
// pages have no style="" attributes (main.js sets styles through the style object, which is allowed).
// Images: the site's own, plus blob: (the hero's grain tile, drawn by main.js). Connections and form posts:
// the site and the form service only. No plugins, no frames, no <base>.
const sha = (s) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;
// A page with only text and its own style (404.html) gets the strictest policy: nothing else at all.
function csp(html, { plain = false } = {}) {
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*\btype="application\/(?:json|ld\+json)")[^>]*>([\s\S]*?)<\/script>/g)].map((m) => sha(m[1]));
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => sha(m[1]));
  if (/\sstyle="/.test(html)) throw new Error('build: a style="" attribute would need \'unsafe-inline\' in the Content Security Policy: use a class');
  if (plain) {
    if (/<(script|img|picture|form|iframe)\b/.test(html)) throw new Error('build: a plain page (strictest policy) has a script, image or form');
    return ["default-src 'none'", `style-src ${styles.join(' ')}`, "base-uri 'none'", "form-action 'none'"].join('; ');
  }
  return [
    "default-src 'none'",
    `script-src 'self' ${scripts.join(' ')}`.trim(),
    `style-src 'self'${styles.length ? ' ' + styles.join(' ') : ''}`,
    "img-src 'self' blob:",
    "font-src 'self'",
    `connect-src 'self' ${FORM_SERVICE}`,
    "worker-src 'self'",
    "base-uri 'none'",
    `form-action ${FORM_SERVICE}`,
    "object-src 'none'",
  ].join('; ');
}
// Smaller page: no comments (except the copyright notice) and no indentation
const minify = (html) => html.replace(/<!--[\s\S]*?-->/g, (c) => (c.includes('©') ? c : '')).replace(/\n[ \t]+/g, '\n').replace(/\n{2,}/g, '\n');

// ---------- each page in each language ----------
const today = new Date().toISOString().slice(0, 10);
const oldDates = {};   // the last change dates of the previous build, kept for pages that have not changed
if (existsSync('site/sitemap.xml')) for (const m of read('site/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)) oldDates[m[1]] = m[2];
const lastmod = {};
const unchanged = (a, b) => a.replace(/v=[0-9a-f]{8}/g, '') === b.replace(/v=[0-9a-f]{8}/g, '');   // a new script version alone is no new content
const jsKeys = Object.keys(dicts[LANGS[0].code].js).sort().join();
const usedKeys = Object.fromEntries(LANGS.map((l) => [l.code, new Set()]));
for (const lang of LANGS) {
  const d = dicts[lang.code], L = d.lang, other = LANGS.find((l) => l !== lang), O = dicts[other.code].lang;
  if (Object.keys(d.js).sort().join() !== jsKeys) throw new Error(`build: ${lang.code}.json "js" keys differ from ${LANGS[0].code}.json`);
  for (const f of lang.preload) if (!existsSync(`site/assets/fonts/${f}`)) throw new Error(`build: preload font missing: ${f}`);
  const missing = new Set();
  for (const [n, page] of PAGES.entries()) {
    const here = folder(lang, page), toRoot = '../'.repeat(depth(here)), next = n > 0 ? PAGES[n + 1] : null;
    // the English page from its components
    const foot = next
      ? footer.replace('{{next.href}}', () => `/${next.slug}`).replace('{{next.name}}', () => next.name)
      : footer.replace(/<!--next:start-->[\s\S]*?<!--next:end-->\n?/, '');
    let html = layout
      .replace(/\{\{title\}\}/g, () => page.title).replace('{{description}}', () => page.description).replace('{{social}}', () => page.social || page.description)
      .replace('{{header}}', () => header).replace('{{footer}}', () => foot)
      .replace('{{parts}}', () => page.body || page.parts.map(component).join('\n\n'));
    if (/\{\{/.test(html)) throw new Error(`build: ${here || 'home'}: a {{marker}} was left: ${html.match(/\{\{[^}]*\}\}/)[0]}`);
    // the lists made from the cards; the cards' data-* attributes were only for the build
    html = html.replace(/<!--list:([\w-]+)-->/g, (m, k) => {
      if (!LISTS[k]) throw new Error(`build: ${here || 'home'}: unknown list ${m}`);
      return LISTS[k];
    }).replace(/\sdata-(?:photo|division|tag)="[^"]*"/g, '');
    const t = translate(html, d.t, missing, usedKeys[lang.code]);
    html = t.html;
    html = swap(html, '<html lang="en">', `<html lang="${L.code}" dir="${L.dir}">`);

    // links written from the site root become relative; a link to this same page goes to its top, and in the
    // menus (not on buttons) it is marked as the page that is open. In the navbar and the phone menu, the
    // section of a service or division page (Services, Divisions) is marked too (aria-current="true").
    html = html.replace(/<a\s[^>]*>/g, (tag) => tag.replace(/(\shref=")\/(?!\/)([^"#]*)(#[^"]*)?"/, (m, a, slug, hash = '') => {
      if (!SLUGS.has(slug)) throw new Error(`build: link to a page that does not exist: /${slug}${hash}`);
      if (slug !== page.slug) {
        const section = slug && page.parent === slug && /\bclass="[^"]*\b(nav__link|menu__link)\b/.test(tag);
        return `${a}${rel(here, lang.prefix + slug)}${hash}"${section ? ' aria-current="true"' : ''}`;
      }
      if (hash) return `${a}${hash}"`;
      return /\bclass="[^"]*\b(btn|actionbar__btn)\b/.test(tag) ? `${a}#top"` : `${a}#top" aria-current="page"`;
    }));
    if (/\shref="\/(?!\/)/.test(html)) throw new Error(`build: ${here || 'home'}: a link from the site root was not made relative`);
    // globe button and menu link: one tap opens this page in the other language. They are named after that
    // language in its own words (Français, العربية), which is how visitors look for it.
    const switchTo = rel(here, folder(other, page));
    html = swap(html, '<!--i18n:lang-header-->', `<a class="lang__btn magnetic" href="${switchTo}" hreflang="${O.code}" lang="${O.code}" data-lang="${O.code}" aria-label="${esc(O.label)}" title="${esc(O.label)}"><svg class="lang__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="3.6" ry="9"/><path d="M3 12h18"/></svg></a>`);
    html = swap(html, '<!--i18n:lang-menu-->', `<p class="mono label">${L.word}</p><a class="link lang-link" href="${switchTo}" hreflang="${O.code}" lang="${O.code}" data-lang="${O.code}">${O.label}</a>`);

    // search engines and link previews
    const title = d.t[page.title], description = d.t[page.description];
    html = swap(html, '<link rel="stylesheet"', [
      ...lang.preload.map((f) => `<link rel="preload" href="assets/fonts/${f}" as="font" type="font/woff2" crossorigin>`),
      '<link rel="stylesheet"',
    ].join('\n  '));
    html = swap(html, '<meta property="og:title"', [
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="SahelTech">',
      '<meta property="og:title"',
    ].join('\n  '));
    html = swap(html, '<meta property="og:image" content="assets/brand/og-image.jpg">', [
      `<meta property="og:image" content="${SITE}assets/brand/og-image.jpg">`,
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      `<meta property="og:image:alt" content="${esc(d.t[PAGES[0].title])}">`,
      `<meta property="og:url" content="${url(lang, page)}">`,
      `<meta property="og:locale" content="${L.locale}">`,
      `<meta property="og:locale:alternate" content="${O.locale}">`,
      '<meta name="twitter:card" content="summary_large_image">',
      `<link rel="canonical" href="${url(lang, page)}">`,
      ...LANGS.map((l) => `<link rel="alternate" hreflang="${l.code}" href="${url(l, page)}">`),
      `<link rel="alternate" hreflang="x-default" href="${url(LANGS[0], page)}">`,
    ].join('\n  '));

    // schema.org data, in the page's language: the company (home page), the page, its breadcrumb, the services.
    // A page's description is in its description tag, and a service's on its own page, so neither is repeated here
    const ORG = `${SITE}#organization`, WEBSITE = `${SITE}#website`, PAGE = `${url(lang, page)}#webpage`;
    const webpage = { '@type': page.type, '@id': PAGE, url: url(lang, page), name: title, inLanguage: L.code, isPartOf: { '@id': WEBSITE }, about: { '@id': ORG } };
    const graph = [webpage];
    if (page.slug === '') {
      const profiles = Object.values(social).filter(Boolean);
      graph.push({
        '@type': 'Organization', '@id': ORG, name: 'SahelTech', url: SITE,
        logo: `${SITE}assets/brand/apple-touch-icon.png`, image: `${SITE}assets/brand/og-image.jpg`,
        description, email: BUSINESS.email, telephone: BUSINESS.phone,
        address: { '@type': 'PostalAddress', addressLocality: BUSINESS.city, addressCountry: BUSINESS.country },
        areaServed: { '@type': 'Country', name: 'Chad' },
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: BUSINESS.phone, email: BUSINESS.email, availableLanguage: LANGS.map((l) => l.code) },
        ...(profiles.length ? { sameAs: profiles } : {}),
      }, { '@type': 'WebSite', '@id': WEBSITE, url: SITE, name: 'SahelTech', inLanguage: LANGS.map((l) => l.code), publisher: { '@id': ORG } });
    } else {
      // the breadcrumb: home, the section (on a service or division page), this page
      const crumbs = html.match(/<nav class="eyebrow mono crumbs"[^>]*>([\s\S]*?)<\/nav>/);
      if (!crumbs) throw new Error(`build: ${here}: no breadcrumb (nav.crumbs) on the page`);
      const names = [...crumbs[1].matchAll(/<a [^>]*>([\s\S]*?)<\/a>|<span aria-current="page">([\s\S]*?)<\/span>/g)].map((m) => plain(m[1] ?? m[2]).trim());
      const trail = [PAGES[0], ...(page.parent ? [PAGES.find((p) => p.slug === page.parent)] : []), page];
      if (names.length !== trail.length) throw new Error(`build: ${here}: the breadcrumb has ${names.length} steps for a page ${trail.length} deep`);
      webpage.breadcrumb = { '@id': `${url(lang, page)}#breadcrumb` };
      graph.push({ '@type': 'BreadcrumbList', '@id': `${url(lang, page)}#breadcrumb`,
        itemListElement: trail.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: names[i], item: url(lang, p) })) });
    }
    const area = { '@type': 'Country', name: 'Chad' };
    if (page.sub === 'services') {
      // the services page: the six services, each with its page
      const svcNames = [...html.matchAll(/<h2 class="scard__name">([\s\S]*?)<\/h2>/g)].map((m) => plain(m[1]).trim());
      if (svcNames.length !== SERVICES.length) throw new Error(`build: ${here}: ${svcNames.length} service names for ${SERVICES.length} services`);
      webpage.mainEntity = { '@id': `${url(lang, page)}#services` };
      graph.push({ '@type': 'ItemList', '@id': `${url(lang, page)}#services`, itemListElement: svcNames.map((name, i) => ({
        '@type': 'ListItem', position: i + 1, url: url(lang, SERVICES[i]),
        item: { '@type': 'Service', name, url: url(lang, SERVICES[i]), provider: { '@id': ORG }, areaServed: area },
      })) });
    }
    if (page.parent && SERVICES.includes(page.card)) {
      // a service's page: the service itself
      const name = plain(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]).replace(/\s+/g, ' ').trim();
      webpage.mainEntity = { '@id': `${url(lang, page)}#service` };
      graph.push({ '@type': 'Service', '@id': `${url(lang, page)}#service`, name, description, url: url(lang, page),
        category: d.t[page.card.tag], provider: { '@id': ORG }, areaServed: area });
    }
    if (!title || !description) throw new Error(`build: ${here || 'home'}: no translation for the page title or description`);
    html = swap(html, '</head>', `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>\n</head>`);

    // social icons: a link when src/social.mjs has the address, otherwise a plain "coming soon" icon
    let socialCount = 0;
    html = html.replace(/<a class="(s-\w+)" target="_blank" rel="noopener" aria-label="([^"]+)" data-social="(\w+)">(<svg[\s\S]*?<\/svg>)<\/a>/g, (m, cls, label, key, svg) => {
      socialCount++;
      if (!(key in social)) throw new Error(`build: src/social.mjs has no entry for "${key}"`);
      return social[key]
        ? `<a class="${cls}" href="${esc(social[key])}" target="_blank" rel="noopener" aria-label="${label}">${svg}</a>`
        : `<span class="is-soon ${cls}" role="img" aria-label="${label} ${esc(d.js.soon)}" title="${label} ${esc(d.js.soon)}">${svg}</span>`;
    });
    if (socialCount !== Object.keys(social).length) throw new Error(`build: found ${socialCount} social icons in src/components/footer.html but src/social.mjs lists ${Object.keys(social).length}`);

    // each social icon becomes a pointer into the shared icons file (same look: it takes the link's colour)
    html = html.replace(/(class="(?:is-soon )?s-(\w+)"[^>]*><svg viewBox="0 0 24 24" aria-hidden="true">)([\s\S]*?)(<\/svg>)/g, (m, open, name, icon, close) => {
      if (SOCIAL_ICONS[name] !== undefined && SOCIAL_ICONS[name] !== icon) throw new Error(`build: two different ${name} icons`);
      SOCIAL_ICONS[name] = icon;
      return `${open}<use href="assets/img/social.svg#${name}"/>${close}`;
    });

    // the stylesheet and scripts with their versions; translations for main.js (the form's messages only on the
    // page that has the form; "soon" is for the build's social icons)
    const hasForm = html.includes('id="contact-form"');
    const strings = JSON.stringify(Object.fromEntries(Object.entries({ ...d.js, langName: L.name })
      .filter(([k]) => k !== 'soon' && (hasForm || !FORM_STRINGS.includes(k)) && (html.includes(' data-more') || !['more', 'less'].includes(k))))).replace(/</g, '\\u003c');
    html = html.replace(/<link rel="stylesheet" href="assets\/css\/style\.css[^"]*">/, () => `<link rel="stylesheet" href="assets/css/style.css?v=${cssV}">`)
      .replace(/<script type="module" src="assets\/js\/main\.js[^"]*"><\/script>/,
        () => `<script type="application/json" id="i18n">${strings}</script>\n  <script type="module" src="assets/js/main.js?v=${v}"></script>`);
    if (toRoot) {
      // pages in a sub-folder reach the shared files through the site root
      html = html.replace(/(\s(?:src|href|data-img)=")assets\//g, `$1${toRoot}assets/`)
        .replace(/(\ssrcset=")([^"]*)"/g, (m, a, list) => `${a}${list.replace(/(^|,\s*)assets\//g, `$1${toRoot}assets/`)}"`)
        .replace(/url\((["']?)assets\//g, `url($1${toRoot}assets/`);
    }
    html = minify(html);
    // the script at the top, then the security policy above it (it covers what follows it)
    html = swap(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n<script>${await headScript(lang, page)}</script>`);
    html = swap(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp(html)}">`);

    const visible = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ');
    const missingChars = notInFonts(decode(visible) + Object.values(d.js).join(''));
    if (missingChars.length) console.warn(`note: ${here || 'home'} (${lang.code}) uses characters the trimmed Latin fonts lack: ${missingChars.map((c) => `${c} (U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`).join(', ')}. Add them to LATIN_FONT_CHARS and to the font commands in CREDITS.md.`);
    const out = `site/${here}index.html`;
    const loc = url(lang, page);
    lastmod[loc] = existsSync(out) && oldDates[loc] && unchanged(read(out), html) ? oldDates[loc] : today;
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, html);
    console.log(`${out} written (${L.label}, ${(html.length / 1024).toFixed(1)} KB, ${t.count} translated items)`);
  }
  if (missing.size) throw new Error(`build: src/i18n/${lang.code}.json has no translation for:\n  ${[...missing].join('\n  ')}`);
  const unused = Object.keys(d.t).filter((k) => !usedKeys[lang.code].has(k));
  if (unused.length) console.warn(`note: ${lang.code}.json has ${unused.length} entries no page uses:\n  ${unused.join('\n  ')}`);
}
console.log(`scripts v=${v}`);

// ---------- sitemap for search engines: every page and the date it last changed ----------
// (each page names its other-language version itself, in its hreflang links; search engines read either, so
// the sitemap does not repeat them: 10 KB less)
writeFileSync('site/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.flatMap((p) => LANGS.map((l) => `<url><loc>${url(l, p)}</loc><lastmod>${lastmod[url(l, p)]}</lastmod></url>`)).join('\n')}
</urlset>
`);

// the shared social icons (see the page assembly above)
for (const k of Object.keys(social)) if (!SOCIAL_ICONS[k]) throw new Error(`build: the footer has no ${k} icon`);
writeFileSync('site/assets/img/social.svg', `<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(SOCIAL_ICONS).map(([k, icon]) => `<symbol id="${k}" viewBox="0 0 24 24">${icon}</symbol>`).join('')}</svg>\n`);

// ---------- page for addresses that do not exist (GitHub Pages shows site/404.html) ----------
// It can show at any address, so its links are full addresses. No downloads: system fonts, inline style.
{
  const style = ':root{color-scheme:light}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fff;color:#0b0c0f;font:400 17px/1.6 system-ui,-apple-system,"Segoe UI",Tahoma,Arial,sans-serif}main{width:min(100% - 40px,560px);padding:48px 0}.code{margin:0;font:400 clamp(96px,30vw,180px)/1 Georgia,"Times New Roman",serif;letter-spacing:-.04em;color:#2a67ff}h1,h2{margin:8px 0 4px;font-size:24px;font-weight:600}p{margin:0 0 20px;color:#55565c}a{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:999px;background:#2a67ff;color:#fff;text-decoration:none;font-weight:500}a:hover{background:#0b0c0f}a:focus-visible{outline:2px solid #2a67ff;outline-offset:3px}section+section{margin-top:40px;padding-top:32px;border-top:1px solid #e2e2e5}';
  let html = `<!DOCTYPE html>
<!-- © 2026 SahelTech. All rights reserved. -->
<html lang="fr" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page introuvable · SahelTech</title>
<meta name="robots" content="noindex">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>${style}</style>
</head>
<body>
<main>
<p class="code" aria-hidden="true">404</p>
<section>
<h1>Page introuvable</h1>
<p>Cette page n’existe pas ou a changé d’adresse.</p>
<a href="${SITE}">Aller à l’accueil</a>
</section>
<section lang="ar" dir="rtl">
<h2>الصفحة غير موجودة</h2>
<p>هذه الصفحة غير موجودة أو تغيّر عنوانها.</p>
<a href="${SITE}ar/">الذهاب إلى الصفحة الرئيسية</a>
</section>
</main>
</body>
</html>
`;
  html = swap(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp(html, { plain: true })}">`);
  writeFileSync('site/404.html', html);
}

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
console.log(`site/sitemap.xml (${PAGES.length * LANGS.length} pages), site/404.html and site/sw.js written (saved-files version ${sv})`);
// the whole site stays under 1 MB (the owner's limit, 2026-12-19): every page, photo, font and file in site/
const siteBytes = listFiles('site').reduce((n, f) => n + readFileSync(f).length, 0);
console.log(`whole site: ${(siteBytes / 1024).toFixed(1)} KB (${siteBytes.toLocaleString('en')} bytes, limit 1 MB = 1,000,000 bytes)`);
if (siteBytes > 1e6) console.warn(`WARNING: the site is over 1 MB by ${((siteBytes - 1e6) / 1024).toFixed(1)} KB`);
