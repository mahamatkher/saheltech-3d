/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */
// SahelTech site behaviour: menu, scroll animations, divisions, services, form.
// One script for every page: each part runs only on the pages that have it (the 3D dunes on the home page,
// the service cards on the services page, and so on).
// No libraries: everything uses built-in browser features to keep the pages light.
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
      if (el.closest('.intro')) return;   // the title at the top of a page plays the opening animation instead (style.css)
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
const divHead = $('.divisions__head');
const dcards = $$('.dcard'), dimgs = $$('.dcard__media img');
const imgCard = dimgs.map((img) => dcards.indexOf(img.closest('.dcard')));
// services: the cards stick one above the other (style.css); the photo beside them shows on wide screens
const svcStack = $('.svc-stack'), scards = $$('.scard'), svcImgs = $$('.svc-media img'), svcCount = $('#svc-count');
const svcWide = window.matchMedia('(min-width: 1001px)');
const actionbar = $('#actionbar');
let svcShown = 0;
// wide screens: each photo slides up into the frame with its card (update()), over the photo before it.
// With reduced motion the photo simply changes (style.css).
const svcMedia = $('.svc-media'), svcFrame = $('.svc-media__frame'), svcPics = svcImgs.map((img) => img.parentElement);
const svcMoving = !reduce && !!svcMedia, svcList = $('#svc');
// where each card sticks, from the top of the window, and where it sits in the list when not stuck
// (layoutServices). The photos follow those places, not the cards' boxes: a card rises 30px as it
// appears (.rv), and a photo following its box lagged behind once that was over.
let svcStick = [], svcOffs = [];
const svcSet = [];   // what each photo was last set to: photos waiting below the frame or already in place are not set again
if (svcMoving) svcMedia.classList.add('is-moving');
// the divisions are pinned (the page scrolls them sideways) on every screen at least 340px tall: laptops,
// tablets, phones, and most phones turned sideways; style.css sizes the cards to the screen height.
// Pinned cards fit down to about 330px (tests/cards-fit.mjs); shorter windows get a row of cards to swipe.
const pinnable = window.matchMedia('(min-height: 340px)');
const DIM = 0.46;   // faintest a word gets before it brightens: still readable (3:1 contrast for large text)
// lastY starts unknown: reading the scroll position while the page starts would force a layout
// divDistance: how far the cards move sideways. divLength: how much page scrolling that takes (the same share
// of a screen per card on laptops, tablets and phones). divLift: on phones the heading and note scroll away
// before the cards stop, so the cards get the whole screen; the pin then sticks that far above the top.
let divDistance = 0, divLength = 0, divLift = 0, divShown = 0, cardBox = [], lastY = Infinity, ticking = false;

// The window's height with a phone's address bar showing (100svh). Phones hide that bar while you scroll,
// which makes window.innerHeight grow: measured with that, the pile of service cards moved down a little
// each time (and up again when the bar came back). 100svh stays the same. Older browsers: 100vh.
const smallVH = document.createElement('div');
smallVH.setAttribute('aria-hidden', 'true');
smallVH.style.cssText = 'position:absolute;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
document.body.appendChild(smallVH);

// Called by a ResizeObserver, which runs right after the browser's own layout: measuring then
// costs nothing. It measures now and changes styles in the next frame: changed at once, they would
// resize the observed boxes again within this frame, which browsers report as an error
// ("ResizeObserver loop completed with undelivered notifications", shown in Safari's console).
// Photo above the text (phones, tablets): each photo gets the room its card's text leaves, so a card
// with more text had a shorter photo. Every text box now takes the height of the longest one, which
// gives the photos one size. The height is added up from the text's own parts (not the box, which the
// min-height itself stretches), so it shrinks again when the text needs less room.
function evenDivisionText() {
  const stacked = dcards.length && getComputedStyle(dcards[0]).gridTemplateColumns.trim().split(/\s+/).length === 1;
  let h = 0;
  if (stacked) for (const c of dcards) {
    const b = c.querySelector('.dcard__body');
    if (!b) continue;
    const bs = getComputedStyle(b), kids = [...b.children];
    let sum = parseFloat(bs.paddingTop) + parseFloat(bs.paddingBottom) + (parseFloat(bs.rowGap) || 0) * Math.max(0, kids.length - 1);
    for (const k of kids) { const ks = getComputedStyle(k); sum += k.offsetHeight + parseFloat(ks.marginTop) + parseFloat(ks.marginBottom); }
    h = Math.max(h, Math.ceil(sum));
  }
  requestAnimationFrame(() => {
    divTrack.classList.toggle('is-even', h > 0);
    if (h > 0) divTrack.style.setProperty('--dbody-h', h + 'px'); else divTrack.style.removeProperty('--dbody-h');
  });
}

function layoutDivisions() {
  evenDivisionText();
  if (pinnable.matches && !reduce) {
    // the row's width. Once pinned, the row is exactly as wide as its cards (width: max-content), so its own
    // width is right: its scrollWidth would also count the tilted cards sticking out, which in Arabic made
    // the row travel about 100px too far after a resize. Before pinning it is a swipe row: scrollWidth is right.
    const rowWidth = divSection.classList.contains('is-pinned') ? divTrack.offsetWidth : divTrack.scrollWidth;
    const distance = Math.max(0, rowWidth - window.innerWidth);
    // the scrolling it takes: about one screen per card on every screen, as on laptops (where the sideways
    // distance gives 0.85 to 1.15 screens per card). Phones, tablets and big monitors moved the cards by in
    // a third to half a screen each; phones held sideways took one and a half screens each.
    const screen = smallVH.offsetHeight || window.innerHeight, steps = Math.max(1, dcards.length - 1);
    const length = Math.round(Math.min(Math.max(distance, 0.9 * screen * steps), 1.15 * screen * steps));
    // phones (style.css sets --head-away): the pin sticks above the top by the heading's height, so the
    // heading is just out of sight and the cards sit the pin's gap below the top of the screen. Less the
    // status bar where the page runs under it (saved to an iPhone's home screen): the track's scroll-margin-top
    const away = getComputedStyle(divSection).getPropertyValue('--head-away').trim() === '1';
    const safeTop = parseFloat(getComputedStyle(divTrack).scrollMarginTop) || 0;
    const lift = away ? Math.max(0, Math.round(divPin.querySelector('.divisions__head').getBoundingClientRect().bottom - divPin.getBoundingClientRect().top - safeTop)) : 0;
    const pinHeight = divPin.offsetHeight - divLift + lift;   // the pin is 100svh + the lift (style.css)
    // card positions from the left of the screen: offsetLeft counts from the row of cards, which starts
    // at the screen's left in French but far to the left of it in Arabic (the row runs right to left)
    const rowLeft = divTrack.offsetLeft;
    const boxes = dcards.map((c) => ({ left: (c.offsetParent === divTrack ? rowLeft : 0) + c.offsetLeft, width: c.offsetWidth }));
    requestAnimationFrame(() => {
      divDistance = distance; divLength = length; divLift = lift; cardBox = boxes;
      // the section is the pin plus the scrolling length, and the pin sticks while you scroll it
      divSection.style.setProperty('--lift', lift + 'px');
      divSection.style.height = `${pinHeight + length}px`;
      divSection.classList.add('is-pinned');
      // the layout itself follows <html class="pin">, which the page's first script already set when the
      // window allowed it (so nothing moves now); this keeps it right after a resize
      document.documentElement.classList.replace('no-pin', 'pin');
      requestTick();
    });
  } else {
    requestAnimationFrame(() => {
      divSection.style.height = '';
      divSection.style.removeProperty('--lift'); divLift = 0;
      divSection.classList.remove('is-pinned');
      document.documentElement.classList.replace('pin', 'no-pin');
      divTrack.style.transform = '';
      dcards.forEach((c) => c.style.removeProperty('--ry'));
      rowBar();   // the bar shows where the row is from the start, not only after a swipe
      requestTick();
    });
  }
}

// Each card is as tall as its own text (style.css) and sticks a step lower than the one before it.
// Where the window is too low for a card to show its bottom (above the window's bottom or the phone
// action bar), the whole pile sticks higher (--fit), by up to SVC_LIFT px, so the pile keeps its
// even edges. If that is not enough (a long text on a small phone), the pile stays where it is and a
// card too tall for its place sticks higher on its own: its top has scrolled away (after being read)
// and its bottom stays on screen. The photo frame (wide screens) gets the pile's top and height.
// Called by a ResizeObserver like layoutDivisions, and when the window changes size.
const SVC_LIFT = 60;
let svcH = [], svcPad = [], svcRound = 0, svcFrameH = [], svcFrameSet = '';
const svcClip = [], svcFade = [];   // what coverServices() last set, so nothing is set again
function layoutServices() {
  const cs = getComputedStyle(svcStack);
  const top = parseFloat(cs.getPropertyValue('--stack-top')) || 0, step = parseFloat(cs.getPropertyValue('--stack-step')) || 0;
  // the phone action bar's height plus its gap to the bottom edge
  const abs = actionbar && getComputedStyle(actionbar);
  const bar = abs && abs.position === 'fixed' ? actionbar.offsetHeight + (parseFloat(abs.bottom) || 0) : 0;
  const room = (smallVH.offsetHeight || window.innerHeight) - bar - 16;
  // + 8: the corners of a leaning card reach a little lower
  const hs = scards.map((c) => c.offsetHeight);
  const need = Math.max(...hs.map((h, i) => top + i * step + h + 8 - room));
  const lift = need > 0 && need <= SVC_LIFT ? need : 0;
  const stick = hs.map((h, i) => Math.min(top - lift + i * step, room - h - 8));
  // each card's place in the list: the heights of the cards before it, and the list's gap
  const gap = parseFloat(getComputedStyle(svcList).rowGap) || 0;
  const offs = hs.map((h, i) => hs.slice(0, i).reduce((a, x) => a + x + gap, 0));
  const ccs = getComputedStyle(scards[0]), pads = scards.map(() => parseFloat(ccs.paddingTop) || 0);
  const mediaTop = Math.min(...stick), bottom = Math.max(...stick.map((s, i) => s + hs[i])), mediaH = bottom - mediaTop;
  // When the end of the list comes up, it pushes the cards up as it reaches their bottom: a taller card
  // would leave first and uncover the text of the cards above it. Each card gets the room under it that
  // brings its bottom (margin included) level with the lowest one, so the pile leaves in one piece; the
  // next card's negative top margin takes that room back, so the cards keep their places in the page.
  const under = stick.map((s, i) => Math.round(bottom - s - hs[i]));
  requestAnimationFrame(() => {   // styles change in the next frame, as in layoutDivisions
    scards.forEach((c, i) => {
      c.style.setProperty('--fit', (stick[i] - top - i * step) + 'px');
      c.style.marginBottom = under[i] ? under[i] + 'px' : '';
      c.style.marginTop = i && under[i - 1] ? -under[i - 1] + 'px' : '';
    });
    svcStack.style.setProperty('--media-top', mediaTop + 'px');
    svcStack.style.setProperty('--stack-h', mediaH + 'px');
    svcStick = stick; svcOffs = offs; svcH = hs; svcPad = pads; svcRound = parseFloat(ccs.borderBottomLeftRadius) || 0;
    svcFrameH = stick.map((s, i) => s + hs[i] - mediaTop); svcFrameSet = '';
    svcClip.length = 0; svcFade.length = 0;   // set them again
    requestTick();
  });
}

// The card on top can be shorter than the card under it. Nothing of a card may show below the cards
// covering it: it is cut off a little above their bottom (behind them, so the cut never shows), with
// round corners there; its edge above the next card stays. Where a card sticks well above the next
// one (a long card on a small phone), more than its edge shows above that card: its text then fades
// out as the next card arrives. Boxes: the cards' boxes, read by update() before any style changes.
function coverServices(boxes) {
  let below = Infinity;   // the lowest visible point of the card covering this one
  for (let i = scards.length - 1; i >= 0; i--) {
    const b = boxes[i], h = svcH[i], top = (b.top + b.bottom) / 2 - h / 2;   // a leaning card's box is a little taller
    let keep = h, fade = 1;
    if (i + 1 < scards.length) {
      const nb = boxes[i + 1], nextTop = (nb.top + nb.bottom) / 2 - svcH[i + 1] / 2;
      if (nextTop < top + h) {   // the next card has reached this one
        keep = Math.min(h, Math.max(nextTop - top + 30, below - 24 - top));
        if (svcStick[i + 1] - svcStick[i] > svcPad[i]) fade = clamp((nextTop - svcStick[i + 1]) / 200);
      }
    }
    below = top + keep;
    const clip = keep < h - 0.5 ? `inset(-80px 0 ${(h - keep).toFixed(1)}px 0 round 0 0 ${svcRound}px ${svcRound}px)` : '';
    if (svcClip[i] !== clip) { svcClip[i] = clip; scards[i].style.clipPath = clip; }
    const f = fade < 1 ? fade.toFixed(2) : '';
    if (svcFade[i] !== f) { svcFade[i] = f; scards[i].style.setProperty('--fade', f); }
  }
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
  const pinned = !!divSection && divSection.classList.contains('is-pinned');
  const divBox = pinned ? divSection.getBoundingClientRect() : null;
  const divTop = divBox ? divBox.top : 0;
  // services: the card on top of the stack is the last one whose top has passed 60% of the window.
  // With the photos moving: svcP is how far each card has come, from where cards appear (88% down the
  // window: the reveal's rootMargin) to where it sticks (0 to 1), and the card on top is the last one past half way
  let svcTop = -1, svcP = null;
  const svcBox = svcStack && svcStack.getBoundingClientRect(), svcOn = !!svcBox && svcBox.bottom > 0 && svcBox.top < vh;
  // the cards' boxes, for coverServices()
  const svcBoxes = svcOn && svcH.length ? scards.map((c) => c.getBoundingClientRect()) : null;
  if (svcWide.matches && svcImgs.length) {
    if (svcOn) {
      svcTop = 0;
      if (svcMoving && svcOffs.length) {
        const listTop = svcList.getBoundingClientRect().top, from = vh * 0.88;
        svcP = scards.map((c, i) => (i ? clamp((from - listTop - svcOffs[i]) / Math.max(1, from - svcStick[i])) : 1));
        svcP.forEach((p, i) => { if (p >= 0.5) svcTop = i; });
      } else scards.forEach((c, i) => { if ((svcBoxes ? svcBoxes[i] : c.getBoundingClientRect()).top < vh * 0.6) svcTop = i; });
    }
  }
  // header hides on scroll down and comes back on scroll up. It changes only when the page has moved: update() also
  // runs when nothing scrolled (e.g. after the services were measured again), and must not bring it back then.
  // ...and stays hidden over the pinned division cards on short screens (phones turned sideways), where it would cover them
  // (phones in both directions: there the cards fill the screen, from just below its top), and on laptops too
  // short for the section's heading to start below it (the pin's padding is 70px, the header 96px: 1280x610)
  // Past the top of the page it has a white bar (style.css .is-solid), so it never sits on top of text.
  const inPin = pinned && divTop <= 1 - divLift && divTop > -divLift - divLength;
  const overCards = inPin && (vh <= 520 || divLift > 0 || divHead.getBoundingClientRect().top < header.offsetHeight);
  if (!document.body.classList.contains('menu-open') && (overCards || y !== lastY)) header.classList.toggle('is-hidden', overCards || (y > 200 && y > lastY));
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
  if (svcBoxes) coverServices(svcBoxes);
  if (svcTop >= 0 && svcTop !== svcShown) showService(svcTop);
  // the photo frame ends with the card on top: its lower part is hidden (style.css), with a short slide
  // each time the card on top changes
  if (svcTop >= 0 && svcFrame && svcFrameH.length) {
    const v = (Math.max(...svcFrameH) - svcFrameH[svcTop]).toFixed(1) + 'px';
    if (svcFrameSet !== v) { svcFrameSet = v; svcMedia.style.setProperty('--frame-cut', v); }
  }
  // each photo comes up from below the frame with its card. The picture inside is taller than the frame
  // (style.css) and moves a little slower; the photo underneath darkens as the next one covers it.
  if (svcP) svcPics.forEach((pic, i) => {
    const p = svcP[i], over = i + 1 < svcP.length ? svcP[i + 1] : 0, set = `${p.toFixed(4)} ${over.toFixed(4)}`;
    if (svcSet[i] === set) return;
    svcSet[i] = set;
    if (i) pic.style.transform = `translate3d(0, ${((1 - p) * 100).toFixed(2)}%, 0)`;
    svcImgs[i].style.transform = `translate3d(0, ${(-11 * Math.min(1, 1 - p + over)).toFixed(2)}%, 0)`;
    pic.style.setProperty('--dim', (0.5 * over).toFixed(3));
  });
  // divisions: sideways movement while pinned (card positions come from layoutDivisions)
  if (pinned && cardBox.length) {
    const target = clamp((-divTop - divLift) / (divLength || 1));
    divShown += (target - divShown) * 0.18; // smoothing
    if (Math.abs(target - divShown) < 0.0005) divShown = target;
    const x = (rtl ? 1 : -1) * divShown * divDistance;   // Arabic: the cards come in from the left
    divTrack.style.transform = `translate3d(${x}px, 0, 0)`;
    divBar.style.transform = `scaleX(${divShown})`;
    const W = window.innerWidth;
    // the cards coming in from off screen fade in as they slide in, while the section is on screen; away
    // from it they stay unfaded (nothing shows, and accessibility checks read the cards' text at full
    // contrast). Cards already on screen before the row moves are never faded: on the divisions page the
    // row shows from the start, and a half-faded card at the edge was text too faint to read.
    const onScreen = divBox.top < vh && divBox.bottom > 0;
    dcards.forEach((c, i) => {
      const left = cardBox[i].left + x, right = left + cardBox[i].width;
      const k = rtl ? clamp((right + W * 0.05) / (W * 0.6)) : clamp((W * 1.05 - left) / (W * 0.6));
      const shownAtRest = rtl ? cardBox[i].left + cardBox[i].width > 0 : cardBox[i].left < W;
      c.style.setProperty('--ry', `${(rtl ? 14 : -14) * (1 - k)}deg`);
      c.style.opacity = onScreen && !shownAtRest ? String(0.35 + 0.65 * k) : '';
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
  if (divSection) {
    const sizes = new ResizeObserver(layoutDivisions);
    [divPin, divTrack, ...dcards].forEach((el) => sizes.observe(el));
  }
  if (svcStack) {
    const svcSizes = new ResizeObserver(layoutServices);
    [svcStack, ...scards].forEach((el) => svcSizes.observe(el));
  }
} else {
  const layout = () => { if (divSection) layoutDivisions(); if (svcStack) layoutServices(); };
  if (divSection) window.addEventListener('resize', layoutDivisions);
  window.addEventListener('load', layout);
  layout();
}
// the window can change height without any card changing size (a phone's address bar hiding)
if (svcStack) window.addEventListener('resize', layoutServices);

// not pinned ("reduce motion" on, or a window under 340px tall): the cards are swiped; the bar shows how far
function rowBar() {
  if (divSection.classList.contains('is-pinned')) return;
  const max = divTrack.scrollWidth - divTrack.clientWidth;
  divBar.style.transform = `scaleX(${max > 0 ? 0.25 + 0.75 * Math.abs(divTrack.scrollLeft) / max : 1})`;
}
if (divTrack) divTrack.addEventListener('scroll', rowBar, { passive: true });

// card tilt follows the pointer (combined with the scroll rotation through CSS variables)
if (fine && !reduce) $$('[data-tilt]').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--tx', `${-((e.clientY - r.top) / r.height - 0.5) * 6}deg`);
    card.style.setProperty('--ty', `${((e.clientX - r.left) / r.width - 0.5) * 8}deg`);
  });
  card.addEventListener('pointerleave', () => { card.style.setProperty('--tx', '0deg'); card.style.setProperty('--ty', '0deg'); });
});

// The photos below the frame are out of sight until they slide in, and browsers load a lazy photo only once
// it is in sight: load them all when the frame comes near. (The frame is not shown on phones: no loading there.)
if (svcMoving && 'IntersectionObserver' in window) {
  const near = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { svcImgs.forEach((img) => { img.loading = 'eager'; }); near.disconnect(); }
  }, { rootMargin: '1200px 0px' });
  near.observe(svcMedia);
}

// ---------- Phone action bar ----------
if (actionbar && 'IntersectionObserver' in window) {
  // it shows once the top of the page has gone by: the hero on the home page, the title block on the others
  const pageTop = $('.hero') || $('.intro'), contact = $('#contact');
  let pastTop = !pageTop, atContact = false, atDivisions = false;
  // hidden over the contact form, and over the pinned division cards (it would cover them)
  const sync = () => actionbar.classList.toggle('is-on', pastTop && !atContact && !(atDivisions && divSection.classList.contains('is-pinned')));
  if (divPin) new IntersectionObserver(([e]) => { atDivisions = e.isIntersecting; sync(); }, { threshold: 0.5 }).observe(divPin);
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
