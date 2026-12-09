// SahelTech site behaviour: preloader, smooth scroll, menu, cursor, scroll animations, form.
const { gsap, ScrollTrigger, Lenis } = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const hasGsap = !!(gsap && ScrollTrigger);

if (hasGsap) gsap.registerPlugin(ScrollTrigger);

// ---------- Smooth scroll ----------
let lenis = null;
if (Lenis && !reduce) {
  lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  if (hasGsap) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
}
const scrollTo = (target) => {
  const el = typeof target === 'string' ? (target === '#top' ? 0 : $(target)) : target;
  if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.6 });
  else if (el === 0) window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  else el && el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
};

// ---------- Split helpers ----------
function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  words.forEach((w, i) => {
    const s = document.createElement('span');
    s.className = 'w';
    s.textContent = w;
    el.appendChild(s);
    if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
  });
  el.setAttribute('aria-label', words.join(' '));
  return $$('.w', el);
}

// ---------- Hero WebGL ----------
const cursor = $('#cursor');
const progressCircle = $('#cursor-progress');
let dunes = null;
const canvas = $('#dunes');
import('./scene.js').then(({ initDunes }) => {
  dunes = initDunes(canvas, {
    onHold(p, holding) {
      if (!progressCircle) return;
      progressCircle.style.strokeDashoffset = String(170 - 170 * p);
      cursor.classList.toggle('is-holding', holding);
    },
  });
}).catch(() => canvas.classList.add('no-webgl'));

// ---------- Preloader + intro ----------
function intro() {
  if (!hasGsap || reduce) {
    $$('.reveal-up').forEach((el) => { el.style.opacity = 1; el.style.transform = 'none'; });
    return;
  }
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.hero__title .line > span', { yPercent: 110, duration: 1.4, stagger: 0.12 })
    .to('.hero .reveal-up', { opacity: 1, y: 0, duration: 1.2, stagger: 0.1 }, '-=1.0')
    // the header's CSS transform transition fights GSAP, so animate its children instead
    .from('.header > *', { y: -40, opacity: 0, duration: 1, stagger: 0.08 }, '-=1.2')
    .from('.hero__hint span, .hero__scroll', { opacity: 0, x: 20, duration: 1, stagger: 0.08 }, '-=1');
}

(function preload() {
  const loader = $('#loader');
  if (!loader) return intro();
  const num = $('#loader-num'), arc = $('#loader-arc');
  if (!hasGsap || reduce) { loader.remove(); return intro(); }
  lenis && lenis.stop();
  const state = { v: 0 };
  let target = 0;
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  const loaded = new Promise((res) => (document.readyState === 'complete' ? res() : window.addEventListener('load', res, { once: true })));
  // progress follows real loading, with a short minimum so the count reads
  fontsReady.then(() => { target = Math.max(target, 0.55); });
  loaded.then(() => { target = 1; });
  const minTime = 1400, start = performance.now();
  const tick = () => {
    const t = Math.min(1, (performance.now() - start) / minTime);
    const goal = Math.min(target, t);
    state.v += (goal - state.v) * 0.12;
    if (goal === 1 && state.v > 0.995) state.v = 1;
    num.textContent = String(Math.round(state.v * 100));
    arc.style.strokeDashoffset = String(100 - state.v * 100);
    if (state.v < 1) return requestAnimationFrame(tick);
    gsap.timeline({ onComplete: () => { loader.remove(); lenis && lenis.start(); } })
      .to('.loader__ring', { scale: 0.86, duration: 0.35, ease: 'power2.in' })
      .to('.loader__ring, .loader__caption', { scale: 1.25, opacity: 0, duration: 0.45, ease: 'power3.in' })
      // the white screen closes into a circle in the middle, uncovering the dark site
      .to(loader, { clipPath: 'circle(0% at 50% 50%)', duration: 1, ease: 'expo.inOut' }, '-=0.2')
      .add(intro, '-=0.55');
  };
  loader.style.clipPath = 'circle(150% at 50% 50%)';
  requestAnimationFrame(tick);
  setTimeout(() => { target = 1; }, 6000); // never hang on a slow asset
})();

// ---------- Header: hide on scroll down ----------
const header = $('#header');
let lastY = 0;
const onScroll = (y) => {
  if (!document.body.classList.contains('menu-open')) header.classList.toggle('is-hidden', y > 200 && y > lastY);
  lastY = y;
  if (dunes) {
    const h = window.innerHeight;
    dunes.setScroll(Math.min(1, Math.max(0, y / h)));
  }
};
// Lenis drives the real window scroll, so the native event covers both cases.
window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });

// ---------- Overlay menu ----------
const menu = $('#menu'), menuBtn = $('#menu-btn');
let menuTl = null;
function setMenu(open) {
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.querySelector('.menu-btn__text').textContent = open ? 'Close' : 'Menu';
  document.body.classList.toggle('menu-open', open);
  if (open) {
    menu.hidden = false;
    header.classList.remove('is-hidden');
    lenis && lenis.stop();
    if (hasGsap && !reduce) {
      menuTl && menuTl.kill();
      menuTl = gsap.timeline()
        .fromTo('.menu__bg', { clipPath: 'circle(0% at calc(100% - 80px) 46px)' }, { clipPath: 'circle(150% at calc(100% - 80px) 46px)', duration: 1, ease: 'expo.inOut' })
        .from('.menu__list a', { yPercent: 110, duration: 0.9, stagger: 0.06, ease: 'expo.out' }, '-=0.45')
        .from('.menu__aside > *', { opacity: 0, y: 14, duration: 0.6, stagger: 0.04 }, '-=0.7');
    } else {
      $('.menu__bg').style.clipPath = 'none';
    }
    setTimeout(() => $('.menu__list a').focus({ preventScroll: true }), 50);
  } else {
    lenis && lenis.start();
    if (hasGsap && !reduce) {
      menuTl && menuTl.kill();
      menuTl = gsap.timeline({ onComplete: () => { menu.hidden = true; } })
        .to('.menu__list a, .menu__aside > *', { opacity: 0, duration: 0.25 })
        .to('.menu__bg', { clipPath: 'circle(0% at calc(100% - 80px) 46px)', duration: 0.8, ease: 'expo.inOut' }, '-=0.1')
        .set('.menu__list a, .menu__aside > *', { clearProps: 'opacity' });
    } else menu.hidden = true;
  }
}
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

// In-page links go through Lenis
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href');
  if (id.length < 2 && id !== '#') return;
  e.preventDefault();
  const wasOpen = !menu.hidden;
  if (wasOpen) setMenu(false);
  setTimeout(() => scrollTo(id === '#' ? '#top' : id), wasOpen ? 450 : 0);
}));
$('#to-top').addEventListener('click', () => scrollTo('#top'));

// ---------- Cursor + magnetic ----------
if (fine && !reduce && hasGsap) {
  document.documentElement.classList.add('has-cursor');
  const dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('#cursor-label');
  const xDot = gsap.quickTo(dot, 'x', { duration: 0.1 }), yDot = gsap.quickTo(dot, 'y', { duration: 0.1 });
  const xRing = gsap.quickTo([ring, label], 'x', { duration: 0.45, ease: 'power3' }), yRing = gsap.quickTo([ring, label], 'y', { duration: 0.45, ease: 'power3' });
  window.addEventListener('pointermove', (e) => { xDot(e.clientX); yDot(e.clientY); xRing(e.clientX); yRing(e.clientY); });
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor], a, button, label, input, textarea');
    const text = t && t.dataset.cursor;
    label.textContent = text || '';
    cursor.classList.toggle('is-label', !!text);
    cursor.classList.toggle('is-hover', !!t && !text);
  });
  document.addEventListener('pointerleave', () => gsap.to(cursor, { opacity: 0, duration: 0.2 }));
  document.addEventListener('pointerenter', () => gsap.to(cursor, { opacity: 1, duration: 0.2 }));

  $$('.magnetic').forEach((el) => {
    const xs = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const ys = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xs((e.clientX - r.left - r.width / 2) * 0.3);
      ys((e.clientY - r.top - r.height / 2) * 0.35);
    });
    el.addEventListener('pointerleave', () => { xs(0); ys(0); });
  });
}

// ---------- Scroll animations ----------
if (hasGsap && !reduce) {
  // headline lines outside the hero
  $$('.section .h2, .divisions .h2').forEach((h) => {
    const spans = $$('.line > span', h);
    if (!spans.length) return;
    gsap.from(spans, { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: h, start: 'top 85%' } });
  });

  // word-by-word brightening
  $$('.split-words').forEach((el) => {
    const words = splitWords(el);
    gsap.to(words, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
  });

  gsap.from('.fact', { opacity: 0, y: 30, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.statement__grid', start: 'top 90%' } });
  gsap.from('.svc__item', { opacity: 0, y: 40, duration: 1, stagger: 0.06, ease: 'expo.out', scrollTrigger: { trigger: '#svc', start: 'top 85%' } });
  gsap.from('.section-head__note, .eyebrow:not(.hero .eyebrow)', { opacity: 0, y: 16, duration: 1, ease: 'expo.out', stagger: 0, scrollTrigger: { trigger: '.services', start: 'top 80%' } });

  // marquee speeds up with scroll velocity
  const track = $('.marquee__track');
  if (track && lenis) {
    lenis.on('scroll', ({ velocity }) => {
      const s = 1 + Math.min(4, Math.abs(velocity) * 0.25);
      track.style.animationDuration = `${38 / s}s`;
    });
  }

  // steps: line draws, then content rises
  $$('.step').forEach((step, i) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.steps', start: 'top 80%' } });
    tl.to($('.step__line', step), { scaleX: 1, duration: 1.2, ease: 'expo.inOut', delay: i * 0.15 })
      .from(step.querySelectorAll('.step__n, h3, p'), { opacity: 0, y: 24, duration: 0.9, stagger: 0.06, ease: 'expo.out' }, '-=0.6');
  });

  // footer wordmark rises
  gsap.from('.footer__word', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.footer', start: 'top 80%' } });

  // hero content drifts and fades while scrolling away
  gsap.to('.hero__content', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__hint, .hero__scroll', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '30% top', scrub: true } });

  // ----- divisions: horizontal pinned scroll
  const mm = gsap.matchMedia();
  mm.add('(min-width: 681px)', () => {
    const trackEl = $('#div-track');
    const distance = () => Math.max(0, trackEl.scrollWidth - window.innerWidth);
    const tween = gsap.to(trackEl, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: '.divisions', start: 'top top', end: () => `+=${distance()}`, pin: '.divisions__pin',
        scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (st) => { $('#div-progress').style.transform = `scaleX(${st.progress})`; },
      },
    });
    return () => gsap.set(trackEl, { clearProps: 'transform' });
    $$('.dcard__media img').forEach((img) => {
      gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.closest('.dcard'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    });
    $$('.dcard').forEach((card) => {
      gsap.fromTo(card, { rotateY: -14, opacity: 0.35 }, { rotateY: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 105%', end: 'left 45%', scrub: true } });
    });
  });

  // phones: cards are swiped natively; the bar shows how far
  mm.add('(max-width: 680px)', () => {
    const trackEl = $('#div-track'), bar = $('#div-progress');
    const upd = () => { const max = trackEl.scrollWidth - trackEl.clientWidth; bar.style.transform = `scaleX(${max > 0 ? 0.25 + 0.75 * trackEl.scrollLeft / max : 1})`; };
    trackEl.addEventListener('scroll', upd, { passive: true }); upd();
    gsap.from('.dcard', { opacity: 0, y: 40, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: trackEl, start: 'top 85%' } });
    return () => trackEl.removeEventListener('scroll', upd);
  });

  // card tilt follows the pointer
  if (fine) $$('[data-tilt]').forEach((card) => {
    const inner = card;
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(inner, { rotateX: -py * 6, rotateY: px * 8, transformPerspective: 1200, duration: 0.6, ease: 'power3' });
    });
    card.addEventListener('pointerleave', () => gsap.to(inner, { rotateX: 0, rotateY: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)' }));
  });

  window.addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
}

// ---------- Services accordion + floating image ----------
$$('.svc__row').forEach((btn) => btn.addEventListener('click', () => {
  const item = btn.closest('.svc__item');
  const open = !item.classList.contains('is-open');
  $$('.svc__item.is-open').forEach((o) => { if (o !== item) { o.classList.remove('is-open'); $('.svc__row', o).setAttribute('aria-expanded', 'false'); } });
  item.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', String(open));
  if (hasGsap) setTimeout(() => ScrollTrigger.refresh(), 750);
}));

if (fine && hasGsap && !reduce) {
  const float = $('#svc-float'), img = $('#svc-float-img');
  const fx = gsap.quickTo(float, 'x', { duration: 0.7, ease: 'power3' }), fy = gsap.quickTo(float, 'y', { duration: 0.7, ease: 'power3' });
  let lastX = 0;
  const list = $('#svc');
  $$('.svc__item').forEach((item) => {
    const pre = new Image(); pre.src = item.dataset.img;
    $('.svc__row', item).addEventListener('pointerenter', () => {
      img.src = item.dataset.img;
      gsap.to(float, { opacity: 1, scale: 1, duration: 0.5, ease: 'expo.out' });
    });
  });
  list.addEventListener('pointermove', (e) => {
    fx(e.clientX + 40); fy(e.clientY);
    gsap.to(float, { rotate: Math.max(-12, Math.min(12, (e.clientX - lastX) * 0.6)), duration: 0.5 });
    lastX = e.clientX;
  });
  list.addEventListener('pointerleave', () => gsap.to(float, { opacity: 0, scale: 0.6, rotate: 0, duration: 0.4 }));
  $$('.svc__body').forEach((b) => b.addEventListener('pointerenter', () => gsap.to(float, { opacity: 0, scale: 0.6, duration: 0.3 })));
}

// ---------- Phone action bar ----------
const actionbar = $('#actionbar');
if (actionbar && 'IntersectionObserver' in window) {
  let pastHero = false, atContact = false;
  const sync = () => actionbar.classList.toggle('is-on', pastHero && !atContact);
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; sync(); }, { threshold: 0.25 }).observe($('.hero'));
  new IntersectionObserver((es) => { atContact = es.some((e) => e.isIntersecting); sync(); }, { threshold: 0.05 }).observe($('#contact'));
}

// ---------- N'Djamena clock (UTC+1, no DST) ----------
const clock = $('#clock');
const tickClock = () => {
  const d = new Date(Date.now() + 3600e3);
  clock.textContent = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};
tickClock(); setInterval(tickClock, 15e3);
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
  if (d.name.length < 2) errs.name = 'Enter your name.';
  if (!EMAIL_RE.test(d.email)) errs.email = 'Enter a valid email address.';
  if (d.phone && !/^[+\d][\d\s().-]{5,}$/.test(d.phone)) errs.phone = 'Enter a valid phone number or leave it empty.';
  if (!TOPIC_LABELS[d.topic]) errs.topic = 'Choose a topic.';
  if (d.message.length < 10) errs.message = 'Tell us a little more (at least 10 characters).';
  ['name', 'email', 'phone', 'topic', 'message'].forEach((k) => setErr(k, errs[k]));
  return errs;
}
function mailtoFallback(d) {
  const body = `${d.message}\n\n${d.name}\n${d.email}${d.phone ? `\n${d.phone}` : ''}`;
  location.href = `mailto:${form.dataset.fallback}?subject=${encodeURIComponent(`${TOPIC_LABELS[d.topic]} (website)`)}&body=${encodeURIComponent(body)}`;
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
  const btn = form.querySelector('button[type="submit"]');
  const label = btn.querySelector('span');
  btn.disabled = true;
  label.textContent = 'Sending…';
  statusEl.className = 'form__status';
  statusEl.textContent = '';
  const done = () => { btn.disabled = false; label.textContent = 'Send message'; };

  // Messages go straight to the inbox through FormSubmit (works on static hosting).
  let sent = false, reason = '';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    const res = await fetch(`https://formsubmit.co/ajax/${form.dataset.fallback}`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `Website message: ${TOPIC_LABELS[d.topic]} (from ${d.name})`,
        _template: 'table',
        _captcha: 'false',
        _replyto: d.email,
        _honey: d.website,
        Name: d.name,
        Email: d.email,
        Phone: d.phone || 'Not given',
        Topic: TOPIC_LABELS[d.topic],
        Message: d.message,
      }),
    });
    clearTimeout(timer);
    const data = await res.json().catch(() => ({}));
    sent = res.ok && String(data.success) === 'true';
    reason = data.message || '';
  } catch { reason = 'network'; }
  done();

  if (sent) {
    form.reset();
    statusEl.className = 'form__status ok';
    statusEl.textContent = 'Thank you. Your message has been sent. We will reply by email, usually within 24 hours.';
    return;
  }
  if (reason === 'network' && !navigator.onLine) {
    statusEl.className = 'form__status err';
    statusEl.textContent = 'You seem to be offline. Check your connection and press Send again.';
    return;
  }
  // Service unavailable: hand the message to the visitor's email app so it is not lost.
  statusEl.className = 'form__status err';
  statusEl.textContent = `We could not send it from the site. Opening your email app instead. If nothing opens, write to ${form.dataset.fallback}.`;
  mailtoFallback(d);
});
