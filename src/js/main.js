/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */
// SahelTech site behaviour: menu, cursor, scroll animations, divisions, form.
// No libraries: everything uses built-in browser features to keep the page light.
// Edit this file in src/js/; node build.mjs writes the compressed copy the site loads.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Messages in the page's language (written into each page by build.mjs from src/i18n/)
const T = JSON.parse($('#i18n').textContent);
const rtl = document.documentElement.dir === 'rtl';
// Very slow connection or data saver on: skip the 3D and photo preloading.
const conn = navigator.connection || {};
const lite = !!(conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''));
if (lite) document.documentElement.classList.add('lite');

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
const cursor = $('#cursor');
const progressCircle = $('#cursor-progress');
let dunes = null;
let canvas = $('#dunes');
const sceneURL = new URL('./scene.js' + new URL(import.meta.url).search, import.meta.url);
const onHold = (p, holding) => {
  if (!progressCircle) return;
  progressCircle.style.strokeDashoffset = String(170 - 170 * p);
  cursor.classList.toggle('is-holding', holding);
};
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
    const d = createDunes(canvas, { small: window.innerWidth < 700, reduce, onHold, onReady, onFail });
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
    if (m.type === 'hold') onHold(m.p, m.holding);
    else if (m.type === 'ready') onReady();
    else if (m.type === 'fail') fallBack();
  };
  worker.onerror = (e) => { e.preventDefault(); fallBack(); };
  const off = canvas.transferControlToOffscreen();
  worker.postMessage({ type: 'init', canvas: off, w: canvas.clientWidth, h: canvas.clientHeight, dpr: window.devicePixelRatio, small: window.innerWidth < 700, reduce }, [off]);
  const post = (type) => (...args) => worker.postMessage({ type, args });
  wireDunes({ move: post('move'), down: post('down'), up: post('up'), leave: post('leave'), resize: post('resize'), visible: post('visible'), setScroll: post('setScroll') });
}
const INTRO_MS = 1000;   // the opening animation (intro keyframes in style.css) has mostly played by then
if (!lite) {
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

// ---------- Overlay menu (CSS transitions, see .menu.is-open) ----------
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
    setTimeout(() => $('.menu__list a').focus({ preventScroll: true }), 50);
  } else {
    menu.classList.remove('is-open');
    menuTimer = setTimeout(() => { menu.hidden = true; }, reduce ? 0 : 800);
  }
}
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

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

// ---------- Cursor + magnetic buttons ----------
if (fine && !reduce) {
  document.documentElement.classList.add('has-cursor');
  const dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('#cursor-label');
  const m = { x: -100, y: -100, rx: -100, ry: -100 };
  let on = false;
  window.addEventListener('pointermove', (e) => {
    m.x = e.clientX; m.y = e.clientY;
    if (!on) { on = true; m.rx = m.x; m.ry = m.y; cursor.style.opacity = 1; requestAnimationFrame(follow); }
  });
  function follow() {
    m.rx += (m.x - m.rx) * 0.2; m.ry += (m.y - m.ry) * 0.2;
    dot.style.transform = `translate(${m.x}px, ${m.y}px)`;
    const t = `translate(${m.rx}px, ${m.ry}px)`;
    ring.style.transform = t; label.style.transform = `${t} translate(-50%, -50%)`;
    requestAnimationFrame(follow);
  }
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor], a, button, label, input, textarea');
    const text = t && t.dataset.cursor;
    label.textContent = text || '';
    if (t && t.lang) label.lang = t.lang; else label.removeAttribute('lang');   // the globe shows the other language's name
    cursor.classList.toggle('is-label', !!text);
    cursor.classList.toggle('is-hover', !!t && !text);
  });
  // the ring already shows these labels, so the browser's own tooltip would repeat them
  $$('[data-cursor][title]').forEach((el) => el.removeAttribute('title'));
  document.documentElement.addEventListener('pointerleave', () => { cursor.style.opacity = 0; });
  document.documentElement.addEventListener('pointerenter', () => { cursor.style.opacity = 1; });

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
    ['#svc .scard', 0],
    ['.section-head__note', 0],
    ['.section .eyebrow, .divisions .eyebrow', 0],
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
      const key = el.closest('.h2, .statement__grid, #svc, .steps') || el;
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
const divSection = $('.divisions'), divPin = $('.divisions__pin'), divTrack = $('#div-track'), divBar = $('#div-progress');
const dcards = $$('.dcard'), dimgs = $$('.dcard__media img');
const imgCard = dimgs.map((img) => dcards.indexOf(img.closest('.dcard')));
// services: the cards stick one above the other (style.css); the photo beside them shows on wide screens
const svcStack = $('.svc-stack'), scards = $$('.scard'), svcImgs = $$('.svc-media img'), svcCount = $('#svc-count');
const svcWide = window.matchMedia('(min-width: 1001px)');
const actionbar = $('#actionbar');
let svcShown = 0;
// the divisions are pinned only where a card fits in the screen height (same rule as style.css)
const wide = window.matchMedia('(min-width: 681px) and (min-height: 521px)');
const DIM = 0.46;   // faintest a word gets before it brightens: still readable (3:1 contrast for large text)
// lastY starts unknown: reading the scroll position while the page starts would force a layout
let divDistance = 0, divShown = 0, cardBox = [], lastY = Infinity, ticking = false;

// Called by a ResizeObserver, which runs right after the browser's own layout: measuring then
// costs nothing. It measures everything first and only then changes styles (no forced layouts).
function layoutDivisions() {
  if (wide.matches && !reduce) {
    divDistance = Math.max(0, divTrack.scrollWidth - window.innerWidth);
    const pinHeight = divPin.offsetHeight;
    cardBox = dcards.map((c) => ({ left: c.offsetLeft, width: c.offsetWidth }));
    // the section is as tall as the sideways distance, and the pin sticks while you scroll it
    divSection.style.height = `${pinHeight + divDistance}px`;
    divSection.classList.add('is-pinned');
  } else {
    divSection.style.height = '';
    divSection.classList.remove('is-pinned');
    divTrack.style.transform = '';
    dcards.forEach((c) => c.style.removeProperty('--ry'));
  }
  requestTick();
}

// If the last card of the pile would not fit above the bottom of the window (or the phone action
// bar), the whole pile sticks higher (--fit): every card then shows its bottom, and its edge above
// the next one. The photo frame gets the pile's top and height.
// Called by a ResizeObserver like layoutDivisions, and when the window changes height.
function layoutServices() {
  const cs = getComputedStyle(svcStack);
  const top = parseFloat(cs.getPropertyValue('--stack-top')) || 0, step = parseFloat(cs.getPropertyValue('--stack-step')) || 0;
  const bar = actionbar && getComputedStyle(actionbar).position === 'fixed' ? window.innerHeight - actionbar.offsetTop : 0;
  const room = window.innerHeight - Math.max(bar, 0) - 16;
  // the cards share one height (style.css); + 8: the corners of a leaning card reach a little lower
  const h = Math.max(...scards.map((c) => c.offsetHeight)), pile = h + (scards.length - 1) * step;
  const start = Math.min(top, room - pile - 8);
  svcStack.style.setProperty('--fit', (start - top) + 'px');
  svcStack.style.setProperty('--media-top', start + 'px');
  svcStack.style.setProperty('--stack-h', pile + 'px');
}
function showService(i) {
  svcShown = i;
  svcImgs.forEach((img, k) => img.classList.toggle('is-on', k === i));
  svcCount.textContent = String(i + 1).padStart(2, '0');
  svcStack.style.setProperty('--mtilt', (i % 2 ? -1.5 : 1.5) + 'deg');
}

function update() {
  ticking = false;
  // read all sizes first, then change styles: reading after a change would force an extra layout
  const y = window.scrollY, vh = window.innerHeight;
  const splitBoxes = splits.map(({ el }) => el.getBoundingClientRect());
  const pinned = divSection.classList.contains('is-pinned');
  const divTop = pinned ? divSection.getBoundingClientRect().top : 0;
  // services: the card on top of the stack is the last one whose top has passed 60% of the window
  let svcTop = -1;
  if (svcWide.matches && svcImgs.length) {
    const r = svcStack.getBoundingClientRect();
    if (r.bottom > 0 && r.top < vh) { svcTop = 0; scards.forEach((c, i) => { if (c.getBoundingClientRect().top < vh * 0.6) svcTop = i; }); }
  }
  // header hides on scroll down
  if (!document.body.classList.contains('menu-open')) header.classList.toggle('is-hidden', y > 200 && y > lastY);
  lastY = y;
  // hero drifts and fades away, 3D camera follows
  if (y < vh * 1.2) {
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
  if (svcTop >= 0 && svcTop !== svcShown) showService(svcTop);
  // divisions: sideways movement while pinned (card positions come from layoutDivisions)
  if (pinned && cardBox.length) {
    const target = clamp(-divTop / (divDistance || 1));
    divShown += (target - divShown) * 0.18; // smoothing
    if (Math.abs(target - divShown) < 0.0005) divShown = target;
    const x = (rtl ? 1 : -1) * divShown * divDistance;   // Arabic: the cards come in from the left
    divTrack.style.transform = `translate3d(${x}px, 0, 0)`;
    divBar.style.transform = `scaleX(${divShown})`;
    const W = window.innerWidth;
    dcards.forEach((c, i) => {
      const left = cardBox[i].left + x, right = left + cardBox[i].width;
      const k = rtl ? clamp((right + W * 0.05) / (W * 0.6)) : clamp((W * 1.05 - left) / (W * 0.6));
      c.style.setProperty('--ry', `${(rtl ? 14 : -14) * (1 - k)}deg`);
      c.style.opacity = String(0.35 + 0.65 * k);
    });
    dimgs.forEach((img, i) => {
      const box = cardBox[imgCard[i]], left = box.left + x;
      const k = rtl ? clamp((left + box.width) / (W + box.width)) : clamp((W - left) / (W + box.width));
      img.style.transform = `scale(1.15) translateX(${(rtl ? -1 : 1) * (-6 + 12 * k)}%)`;
    });
    if (divShown !== target) requestTick();
  }
}
function requestTick() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
window.addEventListener('scroll', requestTick, { passive: true });
// measure again whenever a size changes: at the start, when fonts or photos arrive, on resize
if (window.ResizeObserver) {
  const sizes = new ResizeObserver(layoutDivisions);
  [divPin, divTrack, ...dcards].forEach((el) => sizes.observe(el));
  const svcSizes = new ResizeObserver(layoutServices);
  [svcStack, ...scards].forEach((el) => svcSizes.observe(el));
} else {
  window.addEventListener('resize', layoutDivisions);
  window.addEventListener('load', () => { layoutDivisions(); layoutServices(); });
  layoutDivisions(); layoutServices();
}
// the window can change height without any card changing size (a phone's address bar hiding)
window.addEventListener('resize', layoutServices);

// phones: cards are swiped natively; the bar shows how far
divTrack.addEventListener('scroll', () => {
  if (divSection.classList.contains('is-pinned')) return;
  const max = divTrack.scrollWidth - divTrack.clientWidth;
  divBar.style.transform = `scaleX(${max > 0 ? 0.25 + 0.75 * Math.abs(divTrack.scrollLeft) / max : 1})`;
}, { passive: true });

// card tilt follows the pointer (combined with the scroll rotation through CSS variables)
if (fine && !reduce) $$('[data-tilt]').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--tx', `${-((e.clientY - r.top) / r.height - 0.5) * 6}deg`);
    card.style.setProperty('--ty', `${((e.clientX - r.left) / r.width - 0.5) * 8}deg`);
  });
  card.addEventListener('pointerleave', () => { card.style.setProperty('--tx', '0deg'); card.style.setProperty('--ty', '0deg'); });
});

// ---------- Phone action bar ----------
if (actionbar && 'IntersectionObserver' in window) {
  let pastHero = false, atContact = false;
  const sync = () => actionbar.classList.toggle('is-on', pastHero && !atContact);
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; sync(); }, { threshold: 0.25 }).observe($('.hero'));
  new IntersectionObserver((es) => { atContact = es.some((e) => e.isIntersecting); sync(); }, { threshold: 0.05 }).observe($('#contact'));
}

$('#year').textContent = new Date().getFullYear();

// ---------- Contact form ----------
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
function mailtoFallback(d) {
  const body = `${d.message}\n\n${d.name}\n${d.email}${d.phone ? `\n${d.phone}` : ''}`;
  const topic = form.querySelector(`input[name="topic"][value="${d.topic}"]`).nextElementSibling.textContent;   // in the page's language
  location.href = `mailto:${form.dataset.fallback}?subject=${encodeURIComponent(`${topic} · SahelTech`)}&body=${encodeURIComponent(body)}`;
}
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const d = Object.fromEntries(['name', 'email', 'phone', 'topic', 'message', 'website'].map((k) => [k, String(fd.get(k) || '').trim()]));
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
    _honey: d.website,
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
  fetch(`https://formsubmit.co/ajax/${form.dataset.fallback}`, {
    method: 'POST', body, keepalive: true, headers: { Accept: 'application/json' },
  })
    .then((res) => res.json().then((j) => res.ok && String(j.success) === 'true'))
    .catch(() => false)
    .then((ok) => {
      if (ok) return;
      // Delivery definitely failed: offer the visitor's email app so the message is not lost.
      statusEl.className = 'form__status err';
      statusEl.textContent = T.failed;
      const a = document.createElement('a');
      a.href = '#'; a.className = 'link'; a.textContent = T.fallback;
      a.addEventListener('click', (ev) => { ev.preventDefault(); mailtoFallback(d); });
      statusEl.append(a, '.');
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
        if (!lite) urls.push(sceneURL.href);
        reg.active.postMessage({ type: 'save', urls: [...new Set(urls)].filter((u) => u.startsWith(root)) });
      })
      .catch(() => {});
  }, { once: true });
}
