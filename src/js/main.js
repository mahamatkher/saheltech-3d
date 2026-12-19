/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */
// SahelTech site behaviour: navbar and menu, scroll animations, the 3D dunes, form.
// One script for every page: each part runs only on the pages that have it (the 3D dunes on the home page,
// the form on the contact page, and so on).
// No libraries: everything uses built-in browser features to keep the pages light.
// Edit this file in src/js/; node build.mjs writes the compressed copy the site loads.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Messages in the page's language (written into each page by build.mjs from src/i18n/)
const T = JSON.parse($('#i18n').textContent);
// Very slow connection or data saver on: skip the 3D.
const conn = navigator.connection || {};
const lite = !!(conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''));
if (lite) document.documentElement.classList.add('lite');

// ---------- Hero grain ----------
// The faint noise over the hero, drawn once into a 160px tile that repeats. It used to be an SVG
// noise filter (feTurbulence), which the graphics chip has to compute again each time the hero is
// drawn: on a phone that is a slow start. The tile has that filter's measured values: every pixel
// on its own, colour around 186 (spread 21), transparency around 128 (spread 31). Same seed, same tile.
const grain = $('.hero__grain');
if (grain) {
  const size = 160, tile = document.createElement('canvas'), g = tile.getContext('2d');
  if (g && tile.toBlob) {
    tile.width = tile.height = size;
    const img = g.createImageData(size, size), px = img.data;
    let seed = 0x2545f491;
    const rand32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
    for (let i = 0; i < px.length; i += 4) {
      const a = rand32(), b = rand32();
      // two random bytes added gather around the middle (spread 104), then scaled to the filter's values
      for (let k = 0; k < 4; k++) {
        const t = ((a >>> (8 * k)) & 255) + ((b >>> (8 * k)) & 255) - 255;
        px[i + k] = k < 3 ? 186 + t * 0.2 : 128 + t * 0.3;
      }
    }
    g.putImageData(img, 0, 0);
    tile.toBlob((blob) => { if (blob) grain.style.backgroundImage = `url(${URL.createObjectURL(blob)})`; });
  }
}

const scrollTo = (target) => {
  const behavior = reduce ? 'auto' : 'smooth';
  if (target === '#top') return window.scrollTo({ top: 0, behavior });
  const el = $(target);
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior });
};

// ---------- Hero 3D (WebGL) ----------
// Starts once the page has loaded, its first frame is on screen and the opening animation has
// played: setting up the graphics chip then never delays the text. Where the browser allows it,
// the dunes are drawn in a background thread (a worker with an OffscreenCanvas), so scrolling
// stays smooth while they move.
let dunes = null;
let canvas = $('#dunes');
const sceneURL = new URL('./scene.js' + new URL(import.meta.url).search, import.meta.url);
const onReady = () => requestAnimationFrame(() => canvas.classList.add('is-ready'));
const onFail = () => canvas.classList.add('no-webgl');
// pointer position across the canvas, from -1 to 1
const ndc = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1]; };
function wireDunes(d) {
  dunes = d;
  canvas.addEventListener('pointermove', (e) => d.move(...ndc(e)));
  canvas.addEventListener('pointerdown', (e) => d.down(...ndc(e), e.button === 0 || e.pointerType !== 'mouse'));
  canvas.addEventListener('pointerleave', () => d.leave());
  new ResizeObserver(([en]) => d.resize(en.contentRect.width, en.contentRect.height, window.devicePixelRatio)).observe(canvas);
  new IntersectionObserver(([en]) => d.visible(en.isIntersecting)).observe(canvas);
}
window.addEventListener('pointerup', () => dunes && dunes.up());
window.addEventListener('blur', () => dunes && dunes.up());
// on the page itself, for browsers that cannot draw in a worker
function dunesOnPage() {
  import(sceneURL.href).then(({ createDunes }) => {
    const d = createDunes(canvas, { small: window.innerWidth < 700, reduce, onReady, onFail });
    if (d) { d.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio); wireDunes(d); }
  }).catch(onFail);
}
function startDunes() {
  if (!('transferControlToOffscreen' in canvas) || !window.Worker) return dunesOnPage();
  let worker;
  try { worker = new Worker(sceneURL, { type: 'module' }); } catch (err) { return dunesOnPage(); }
  let gaveUp = false;
  const fallBack = () => {   // the worker could not draw: try again on the page, with a fresh canvas
    if (gaveUp) return;
    gaveUp = true; worker.terminate(); dunes = null;
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh); canvas = fresh;
    dunesOnPage();
  };
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'ready') onReady();
    else if (m.type === 'fail') fallBack();
  };
  worker.onerror = (e) => { e.preventDefault(); fallBack(); };
  const off = canvas.transferControlToOffscreen();
  worker.postMessage({ type: 'init', canvas: off, w: canvas.clientWidth, h: canvas.clientHeight, dpr: window.devicePixelRatio, small: window.innerWidth < 700, reduce }, [off]);
  const post = (type) => (...args) => worker.postMessage({ type, args });
  wireDunes({ move: post('move'), down: post('down'), up: post('up'), leave: post('leave'), resize: post('resize'), visible: post('visible'), setScroll: post('setScroll') });
}
const INTRO_MS = 1000;   // the opening animation (intro keyframes in style.css) has mostly played by then
if (canvas && !lite) {
  const loaded = new Promise((done) => (document.readyState === 'complete' ? done() : window.addEventListener('load', done, { once: true })));
  const painted = new Promise((done) => {
    setTimeout(done, 4000);   // in case the browser does not report paints
    if (!window.PerformanceObserver || !(PerformanceObserver.supportedEntryTypes || []).includes('paint')) return;
    const po = new PerformanceObserver((list) => { if (list.getEntriesByName('first-contentful-paint').length) { po.disconnect(); done(); } });
    po.observe({ type: 'paint', buffered: true });
  });
  Promise.all([loaded, painted]).then(() => setTimeout(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(startDunes, { timeout: 1000 }); else startDunes();
  }, INTRO_MS));
}

// ---------- Overlay menu (phones; CSS transitions, see .menu.is-open) ----------
const header = $('#header');
const menu = $('#menu'), menuBtn = $('#menu-btn');
let menuTimer = 0;
function setMenu(open) {
  clearTimeout(menuTimer);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.querySelector('.menu-btn__text').textContent = open ? T.close : T.menu;
  document.body.classList.toggle('menu-open', open);
  if (open) {
    menu.hidden = false;
    header.classList.remove('is-hidden');
    requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('is-open')));
    setTimeout(() => $('.menu__link').focus({ preventScroll: true }), 50);
  } else {
    menu.classList.remove('is-open');
    menuTimer = setTimeout(() => { menu.hidden = true; }, reduce ? 0 : 800);
  }
}
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
// the Menu button is for phones only (style.css): a window made wider closes the menu
const phoneWidth = window.matchMedia('(max-width: 743px)');
const onWidth = () => { if (!phoneWidth.matches && !menu.hidden) setMenu(false); };
if (phoneWidth.addEventListener) phoneWidth.addEventListener('change', onWidth); else phoneWidth.addListener(onWidth);

// ---------- Drop-down lists: the service and division pages ----------
// In the navbar, and inside the phone menu: an arrow button next to Services and Divisions shows their pages
// (aria-expanded; style.css shows the list when it is "true"). In the navbar a mouse also opens a list by
// hovering over it (style.css). One navbar list at a time; Escape, a click elsewhere or moving the keyboard
// focus out of it closes it.
const toggles = $$('.nav__toggle, .menu__toggle'), navToggles = $$('.nav__toggle');
const setList = (btn, open) => btn.setAttribute('aria-expanded', String(open));
const isOpen = (btn) => btn.getAttribute('aria-expanded') === 'true';
const closeNavLists = (except) => navToggles.forEach((b) => { if (b !== except && isOpen(b)) setList(b, false); });
toggles.forEach((btn) => btn.addEventListener('click', () => {
  if (navToggles.includes(btn)) closeNavLists(btn);
  setList(btn, !isOpen(btn));
}));
document.addEventListener('keydown', (e) => {
  const open = e.key === 'Escape' && navToggles.find(isOpen);
  if (open) { setList(open, false); open.focus(); }
});
document.addEventListener('click', (e) => { if (!e.target.closest('.nav__item')) closeNavLists(); });
$$('.nav__item').forEach((item) => item.addEventListener('focusout', (e) => {
  if (!item.contains(e.relatedTarget)) closeNavLists();
}));

// ---------- Language switch (the globe in the header and the link in the menu) ----------
// They are plain links to the other page. Remember the choice, so the home address opens in it
// next time.
$$('[data-lang]').forEach((a) => a.addEventListener('click', () => {
  try { localStorage.setItem('lang', a.dataset.lang); } catch (err) { /* storage blocked: still switches */ }
}));

$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href');
  if (id.length < 2) return;
  e.preventDefault();
  const wasOpen = !menu.hidden;
  if (wasOpen) setMenu(false);
  setTimeout(() => scrollTo(id), wasOpen ? 350 : 0);
}));

// ---------- Magnetic buttons ----------
// (the site uses the computer's own pointer: the drawn ring that followed it was removed on 2026-12-17)
if (fine && !reduce) {
  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.transition = 'transform .25s ease-out';
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.3}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transition = 'transform .7s cubic-bezier(.34, 1.8, .64, 1)';
      el.style.transform = '';
    });
  });
}

// ---------- Endless animations rest off screen ----------
// The sliding words (marquee) and the scroll hint move all the time; off screen they pause, so the
// browser does no work for them there.
if (window.IntersectionObserver) {
  const rest = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-off', !e.isIntersecting)));
  $$('.marquee, .hero__scroll').forEach((el) => rest.observe(el));
}

// ---------- Reveal on scroll (IntersectionObserver + CSS transitions) ----------
// Each word gets its own span; screen readers still read the paragraph as normal text.
function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  words.forEach((w, i) => {
    const s = document.createElement('span');
    s.className = 'w'; s.textContent = w;
    el.appendChild(s);
    if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
  });
  return $$('.w', el);
}

const splits = [];
if (!reduce && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('anim');
  const groups = [
    ['.section .h2 .line > span', 0.1, 'rv-line'],
    ['.statement__grid .fact', 0.08],
    ['.sgrid .scard, .dgrid .dcard', 0.06],
    ['.section-head__note', 0],
    ['.section .eyebrow', 0],
    ['.step', 0.15, 'rv-step'],
    ['.footer__word', 0],
  ];
  const revealOf = new Map();   // element watched -> element revealed
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    (revealOf.get(e.target) || e.target).classList.add('in');
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  for (const [sel, stagger, extra] of groups) {
    // stagger siblings that share a parent
    const byParent = new Map();
    $$(sel).forEach((el) => {
      if (el.closest('.intro')) return;   // the title at the top of a page plays the opening animation instead (style.css)
      const key = el.closest('.h2, .statement__grid, .sgrid, .dgrid, .steps') || el;
      const i = byParent.get(key) || 0; byParent.set(key, i + 1);
      el.classList.add('rv'); if (extra) el.classList.add(extra);
      el.style.setProperty('--d', `${i * stagger}s`);
      // a heading line waits below its .line box, which hides it, so it never counts as visible
      // itself: watch the .line instead
      const watch = extra === 'rv-line' ? el.parentElement : el;
      revealOf.set(watch, el);
      io.observe(watch);
    });
  }
  $$('.split-words').forEach((el) => splits.push({ el, words: splitWords(el) }));
}

// ---------- Scroll-driven effects (one rAF per frame) ----------
const heroContent = $('.hero__content'), heroHints = $$('.hero__hint, .hero__scroll');
const DIM = 0.46;   // faintest a word gets before it brightens: still readable (3:1 contrast for large text)
// lastY starts unknown: reading the scroll position while the page starts would force a layout
let lastY = Infinity, ticking = false;

function update() {
  ticking = false;
  // read all sizes first, then change styles: reading after a change would force an extra layout
  const y = window.scrollY, vh = window.innerHeight;
  const splitBoxes = splits.map(({ el }) => el.getBoundingClientRect());
  // the header hides on scroll down and comes back on scroll up (with an open navbar list, which closes).
  // Past the top of the page it has a white bar (style.css .is-solid), so it never sits on top of text.
  if (!document.body.classList.contains('menu-open') && y !== lastY) {
    const hide = y > 200 && y > lastY;
    header.classList.toggle('is-hidden', hide);
    if (hide) closeNavLists();
  }
  header.classList.toggle('is-solid', y > 40);
  lastY = y;
  // hero drifts and fades away, 3D camera follows
  if (heroContent && y < vh * 1.2) {
    const p = clamp(y / vh);
    if (!reduce) {
      heroContent.style.transform = `translateY(${-p * 18}%)`;
      heroContent.style.opacity = String(1 - p);
      heroHints.forEach((h) => { h.style.opacity = String(1 - clamp(p / 0.3)); });
    }
    if (dunes) dunes.setScroll(p);
  }
  // words brighten as they scroll through
  splits.forEach(({ words }, k) => {
    const r = splitBoxes[k];
    if (r.bottom < -50 || r.top > vh + 50) return;
    const p = clamp((vh * 0.8 - r.top) / (r.height + vh * 0.35));
    const n = words.length * p;
    words.forEach((w, i) => { w.style.opacity = String(DIM + (1 - DIM) * clamp(n - i)); });
  });
}
function requestTick() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
window.addEventListener('scroll', requestTick, { passive: true });
window.addEventListener('resize', requestTick);
requestTick();

// ---------- Bar of a section's pages (services, divisions) ----------
// On phones it scrolls sideways: bring the open page's link to the middle, without moving the page itself.
// (Measured from the boxes, so it works the same in Arabic, where the bar runs from the right.) Measured when
// the browser reports the sizes (a ResizeObserver, so no extra layout), and again when they change: the fonts
// arriving change the links' widths. Not any more once the visitor has moved the bar.
const subnav = $('.subnav__list'), subnavOpen = subnav && $('[aria-current="page"]', subnav);
if (subnavOpen && window.ResizeObserver) {
  const centre = new ResizeObserver(() => {
    if (subnav.scrollWidth <= subnav.clientWidth + 1) return;
    const r = subnavOpen.getBoundingClientRect(), box = subnav.getBoundingClientRect();
    subnav.scrollLeft += (r.left + r.width / 2) - (box.left + box.width / 2);
  });
  centre.observe(subnav); centre.observe(subnavOpen);
  ['pointerdown', 'wheel'].forEach((t) => subnav.addEventListener(t, () => centre.disconnect(), { once: true, passive: true }));
}

// ---------- Phone action bar ----------
const actionbar = $('#actionbar');
if (actionbar && 'IntersectionObserver' in window) {
  // it shows once the top of the page has gone by: the hero on the home page, the title block on the others;
  // and hides over the contact form
  const pageTop = $('.hero') || $('.intro'), contact = $('#contact');
  let pastTop = !pageTop, atContact = false;
  const sync = () => actionbar.classList.toggle('is-on', pastTop && !atContact);
  if (pageTop) new IntersectionObserver(([e]) => { pastTop = !e.isIntersecting; sync(); }, { threshold: 0.25 }).observe(pageTop);
  if (contact) new IntersectionObserver((es) => { atContact = es.some((e) => e.isIntersecting); sync(); }, { threshold: 0.05 }).observe(contact);
}

$('#year').textContent = new Date().getFullYear();

// ---------- Contact form ----------
// (contact page). Without this script the form posts to FormSubmit itself, with the browser's own checks.
const form = $('#contact-form');
const statusEl = $('#form-status');
const TOPIC_LABELS = { web: 'Websites and apps', software: 'Business software', support: 'IT support', security: 'CCTV and security', payments: 'Digital payments', travel: 'Travel and visas', partnership: 'Partnership', general: 'General question' };
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

function setErr(name, msg) {
  const input = form.elements[name];
  const field = input && (input.closest ? input.closest('.field') : null);
  const holder = field ? $('.field__err', field) : $(`.field__err[data-for="${name}"]`, form);
  if (field) field.classList.toggle('has-err', !!msg);
  if (holder) holder.textContent = msg || '';
}
function validate(d) {
  const errs = {};
  if (d.name.length < 2) errs.name = T.errName;
  if (!EMAIL_RE.test(d.email)) errs.email = T.errEmail;
  if (d.phone && !/^[+\d][\d\s().-]{5,}$/.test(d.phone)) errs.phone = T.errPhone;
  if (!TOPIC_LABELS[d.topic]) errs.topic = T.errTopic;
  if (d.message.length < 10) errs.message = T.errMessage;
  ['name', 'email', 'phone', 'topic', 'message'].forEach((k) => setErr(k, errs[k]));
  return errs;
}
// Delivery failed, or is taking too long: two buttons, WhatsApp (the business number, data-whatsapp) and the
// visitor's email app (data-fallback), each with the message already written, so it is not lost.
function offerBackup(d, text, failed) {
  const topic = form.querySelector(`input[name="topic"][value="${d.topic}"]`).nextElementSibling.textContent;   // in the page's language
  const subject = `${topic} · SahelTech`;
  const body = `${d.message}\n\n${d.name}\n${d.email}${d.phone ? `\n${d.phone}` : ''}`;
  const button = (kind, href, label) => {
    const a = document.createElement('a');
    a.className = `btn ${kind}`; a.href = href;
    if (href.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener'; }
    a.append(Object.assign(document.createElement('span'), { textContent: label }));
    return a;
  };
  const row = document.createElement('span');
  row.className = 'form__backup';
  row.append(
    button('btn--solid', `https://wa.me/${form.dataset.whatsapp}?text=${encodeURIComponent(`${subject}\n\n${body}`)}`, T.byWhatsApp),
    button('btn--ghost', `mailto:${form.dataset.fallback}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, T.byEmail),
  );
  statusEl.className = failed ? 'form__status err' : 'form__status';
  statusEl.textContent = text;
  statusEl.append(row);
}
let sendRun = 0;   // counts messages sent: only the latest one's answer changes the status line
if (form) form.noValidate = true;   // this script checks the fields itself, with clearer messages
if (form) form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const d = Object.fromEntries(['name', 'email', 'phone', 'topic', 'message', '_honey'].map((k) => [k, String(fd.get(k) || '').trim()]));
  d.email = d.email.toLowerCase();
  statusEl.className = 'form__status'; statusEl.textContent = '';
  const errs = validate(d);
  if (Object.keys(errs).length) {
    const first = Object.keys(errs)[0];
    const el = form.elements[first];
    (el.length ? el[0] : el).focus();
    return;
  }
  // Confirm instantly; delivery finishes in the background.
  // FormSubmit can take 40+ s to answer, so the visitor never waits for it.
  const body = new URLSearchParams({
    _subject: `Website message: ${TOPIC_LABELS[d.topic]} (from ${d.name})`,
    _template: 'table',
    _captcha: 'false',
    _replyto: d.email,
    _honey: d._honey,
    Name: d.name,
    Email: d.email,
    Phone: d.phone || 'Not given',
    Topic: TOPIC_LABELS[d.topic],
    Language: T.langName,   // the visitor's language, to reply in it
    Message: d.message,
  });
  form.reset();
  statusEl.className = 'form__status ok';
  statusEl.textContent = T.sent;

  // keepalive lets delivery finish even if the visitor closes the page.
  // A form-encoded body is a "simple" request, so no CORS preflight is needed.
  // No answer after 12 s (the service is down or very slow): the visitor gets the WhatsApp and email buttons,
  // while delivery carries on; if it then succeeds, the status line says "sent" again.
  const run = ++sendRun;
  const slow = setTimeout(() => { if (run === sendRun) offerBackup(d, T.slow, false); }, 12000);
  fetch(`https://formsubmit.co/ajax/${form.dataset.fallback}`, {
    method: 'POST', body, keepalive: true, headers: { Accept: 'application/json' },
  })
    .then((res) => res.json().then((j) => res.ok && String(j.success) === 'true'))
    .catch(() => false)
    .then((ok) => {
      clearTimeout(slow);
      if (run !== sendRun) return;
      if (ok) { statusEl.className = 'form__status ok'; statusEl.textContent = T.sent; return; }
      offerBackup(d, T.failed, true);   // delivery definitely failed
    });
});

// ---------- Offline copy and fast repeat visits ----------
// The service worker (sw.js, written by build.mjs) keeps the files a visitor has downloaded, so
// the next visit loads from the phone and the site still opens offline. It is off on the local
// preview so it never affects other projects there (add ?sw to the address to try it locally).
const localPreview = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if ('serviceWorker' in navigator && window.isSecureContext && (!localPreview || new URLSearchParams(location.search).has('sw'))) {
  window.addEventListener('load', () => {
    const root = new URL('../../', import.meta.url).href;
    navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url))
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // save this page and what it has loaded so far: they are still in the browser's cache
        const urls = [location.href.split(/[?#]/)[0], ...performance.getEntriesByType('resource').map((r) => r.name)];
        if (canvas && !lite) urls.push(sceneURL.href);   // the 3D, on the home page only
        // the tab icon: the browser fetches it on its own, so it is not in the list above
        const icon = document.querySelector('link[rel="icon"]');
        if (icon) urls.push(icon.href);
        reg.active.postMessage({ type: 'save', urls: [...new Set(urls)].filter((u) => u.startsWith(root)) });
      })
      .catch(() => {});
  }, { once: true });
}
