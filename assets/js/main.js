// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// SahelTech site behaviour: menu, cursor, scroll animations, divisions, form.
// No libraries: everything uses built-in browser features to keep the page light.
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

// ---------- Hero WebGL ----------
const cursor = $('#cursor');
const progressCircle = $('#cursor-progress');
let dunes = null;
const canvas = $('#dunes');
const startDunes = () => import('./scene.js' + new URL(import.meta.url).search).then(({ initDunes }) => {
  dunes = initDunes(canvas, {
    onHold(p, holding) {
      if (!progressCircle) return;
      progressCircle.style.strokeDashoffset = String(170 - 170 * p);
      cursor.classList.toggle('is-holding', holding);
    },
  });
}).catch(() => canvas.classList.add('no-webgl'));
// start the 3D after the first paint so the text appears first
if (!lite) {
  if ('requestIdleCallback' in window) requestIdleCallback(startDunes, { timeout: 300 }); else setTimeout(startDunes, 50);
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

// remember the language a visitor picks, so the home address opens in it next time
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
    cursor.classList.toggle('is-label', !!text);
    cursor.classList.toggle('is-hover', !!t && !text);
  });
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
function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.setAttribute('aria-label', words.join(' '));
  el.textContent = '';
  words.forEach((w, i) => {
    const s = document.createElement('span');
    s.className = 'w'; s.textContent = w; s.setAttribute('aria-hidden', 'true');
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
    ['#svc .svc__item', 0.06],
    ['.section-head__note', 0],
    ['.section .eyebrow, .divisions .eyebrow', 0],
    ['.step', 0.15, 'rv-step'],
    ['.footer__word', 0],
  ];
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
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
      io.observe(el);
    });
  }
  $$('.split-words').forEach((el) => splits.push({ el, words: splitWords(el) }));
}

// ---------- Scroll-driven effects (one rAF per frame) ----------
const heroContent = $('.hero__content'), heroHints = $$('.hero__hint, .hero__scroll');
const divSection = $('.divisions'), divPin = $('.divisions__pin'), divTrack = $('#div-track'), divBar = $('#div-progress');
const dcards = $$('.dcard'), dimgs = $$('.dcard__media img');
const wide = window.matchMedia('(min-width: 681px)');
let divDistance = 0, divShown = 0, lastY = window.scrollY, ticking = false;

function layoutDivisions() {
  if (wide.matches && !reduce) {
    divTrack.style.transform = '';
    divDistance = Math.max(0, divTrack.scrollWidth - window.innerWidth);
    // the section is as tall as the sideways distance, and the pin sticks while you scroll it
    divSection.style.height = `${divPin.offsetHeight + divDistance}px`;
    divSection.classList.add('is-pinned');
  } else {
    divSection.style.height = '';
    divSection.classList.remove('is-pinned');
    divTrack.style.transform = '';
    dcards.forEach((c) => c.style.removeProperty('--ry'));
  }
  update();
}

function update() {
  ticking = false;
  const y = window.scrollY, vh = window.innerHeight;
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
  for (const { el, words } of splits) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -50 || r.top > vh + 50) continue;
    const p = clamp((vh * 0.8 - r.top) / (r.height + vh * 0.35));
    const n = words.length * p;
    words.forEach((w, i) => { w.style.opacity = String(0.14 + 0.86 * clamp(n - i)); });
  }
  // divisions: sideways movement while pinned
  if (divSection.classList.contains('is-pinned')) {
    const target = clamp(-divSection.getBoundingClientRect().top / (divDistance || 1));
    divShown += (target - divShown) * 0.18; // smoothing
    if (Math.abs(target - divShown) < 0.0005) divShown = target;
    const x = (rtl ? 1 : -1) * divShown * divDistance;   // Arabic: the cards come in from the left
    divTrack.style.transform = `translate3d(${x}px, 0, 0)`;
    divBar.style.transform = `scaleX(${divShown})`;
    const W = window.innerWidth;
    dcards.forEach((c) => {
      const left = c.offsetLeft + x, right = left + c.offsetWidth;
      const k = rtl ? clamp((right + W * 0.05) / (W * 0.6)) : clamp((W * 1.05 - left) / (W * 0.6));
      c.style.setProperty('--ry', `${(rtl ? 14 : -14) * (1 - k)}deg`);
      c.style.opacity = String(0.35 + 0.65 * k);
    });
    dimgs.forEach((img) => {
      const c = img.closest('.dcard'), left = c.offsetLeft + x;
      const k = rtl ? clamp((left + c.offsetWidth) / (W + c.offsetWidth)) : clamp((W - left) / (W + c.offsetWidth));
      img.style.transform = `scale(1.15) translateX(${(rtl ? -1 : 1) * (-6 + 12 * k)}%)`;
    });
    if (divShown !== target) requestTick();
  }
}
function requestTick() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
window.addEventListener('scroll', requestTick, { passive: true });
window.addEventListener('resize', layoutDivisions);
wide.addEventListener && wide.addEventListener('change', layoutDivisions);
window.addEventListener('load', layoutDivisions);
layoutDivisions();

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

// ---------- Services accordion + floating image ----------
$$('.svc__row').forEach((btn) => btn.addEventListener('click', () => {
  const item = btn.closest('.svc__item');
  const open = !item.classList.contains('is-open');
  $$('.svc__item.is-open').forEach((o) => { if (o !== item) { o.classList.remove('is-open'); $('.svc__row', o).setAttribute('aria-expanded', 'false'); } });
  item.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', String(open));
}));

if (fine && !reduce && !lite) {
  const float = $('#svc-float'), img = $('#svc-float-img'), list = $('#svc');
  const f = { x: 0, y: 0, tx: 0, ty: 0, rot: 0, run: false };
  let loaded = false;
  const step = () => {
    f.x += (f.tx - f.x) * 0.15; f.y += (f.ty - f.y) * 0.15;
    const rot = clamp((f.tx - f.x) * 0.08, -12, 12);
    float.style.transform = `translate(${f.x}px, ${f.y}px) rotate(${rot}deg)`;
    if (f.run) requestAnimationFrame(step);
  };
  $$('.svc__item').forEach((item) => {
    $('.svc__row', item).addEventListener('pointerenter', () => {
      if (!loaded) { loaded = true; $$('.svc__item').forEach((i) => { new Image().src = i.dataset.img; }); }
      img.src = item.dataset.img;
      float.classList.add('is-on');
    });
  });
  const off = rtl ? -40 : 40;
  list.addEventListener('pointerenter', (e) => { f.x = f.tx = e.clientX + off; f.y = f.ty = e.clientY; if (!f.run) { f.run = true; requestAnimationFrame(step); } });
  list.addEventListener('pointermove', (e) => { f.tx = e.clientX + off; f.ty = e.clientY; });
  list.addEventListener('pointerleave', () => { float.classList.remove('is-on'); f.run = false; });
  $$('.svc__body').forEach((b) => b.addEventListener('pointerenter', () => float.classList.remove('is-on')));
}

// ---------- Phone action bar ----------
const actionbar = $('#actionbar');
if (actionbar && 'IntersectionObserver' in window) {
  let pastHero = false, atContact = false;
  const sync = () => actionbar.classList.toggle('is-on', pastHero && !atContact);
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; sync(); }, { threshold: 0.25 }).observe($('.hero'));
  new IntersectionObserver((es) => { atContact = es.some((e) => e.isIntersecting); sync(); }, { threshold: 0.05 }).observe($('#contact'));
}

$('#year').textContent = new Date().getFullYear();

// ---------- Social links ----------
// Paste each page's full address between the quotes. An icon becomes clickable
// as soon as it has an address; until then it shows but goes nowhere.
const SOCIAL_LINKS = {
  facebook: '',   // e.g. 'https://www.facebook.com/yourpage'
  instagram: '',  // e.g. 'https://www.instagram.com/yourname'
  linkedin: '',   // e.g. 'https://www.linkedin.com/company/yourcompany'
  tiktok: '',     // e.g. 'https://www.tiktok.com/@yourname'
  x: '',          // e.g. 'https://x.com/yourname'
  youtube: '',    // e.g. 'https://www.youtube.com/@yourchannel'
  telegram: '',   // e.g. 'https://t.me/yourname'
};
$$('[data-social]').forEach((a) => {
  const url = SOCIAL_LINKS[a.dataset.social];
  if (url) { a.href = url; a.dataset.cursor = T.open; }
  else { a.setAttribute('aria-disabled', 'true'); a.title = `${a.getAttribute('aria-label')} ${T.soon}`; }
});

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
      statusEl.appendChild(a);
    });
});
