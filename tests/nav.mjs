// © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
// The navbar and the menu, in French and Arabic:
//  1. which one shows: the navbar from 744px wide (tablets and laptops), the Menu button below (phones, also
//     turned sideways), checked every 8px from 1920 to 320; the navbar's items never come closer than 12px
//  2. laptop, with a mouse and the keyboard: hovering over Services shows its list, which stays open while
//     the pointer moves down into it and closes when it leaves; the arrows open one list at a time; a click
//     elsewhere, Escape (back to the arrow), Tab out of the list and scrolling down all close it; the open
//     page and its section are marked; a page chosen from the list opens
//  3. tablet, with a finger: tapping an arrow opens and closes its list; a page tapped in it opens
//  4. phone: the menu marks the open page's section, its two lists open and close, and a window made wider
//     than a phone closes the menu
// Run: node tests/nav.mjs [http://localhost:5173/]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const root = process.argv[2] || 'http://localhost:5173/';
mkdirSync('shots', { recursive: true });
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); return ok; };
const errorsOf = (page) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text())); return errs; };
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
// the navbar's two lists: shown or not, and what their arrow buttons say
const lists = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.nav__sub')].map((u) => {
  const cs = getComputedStyle(u);
  return [u.id.replace('nav-', ''), { shown: cs.visibility === 'visible' && +cs.opacity > 0.9, expanded: document.querySelector(`[aria-controls="${u.id}"]`).getAttribute('aria-expanded') === 'true' }];
})));
const toggle = (id) => `[aria-controls="nav-${id}"]`;

for (const [lang, path] of [['fr', ''], ['ar', 'ar/']]) {
  console.log(`\n== ${lang}`);

  // ---- 1. which one shows, at each width
  {
    const page = await browser.newPage({ viewport: { width: 1920, height: 900 } }); const errs = errorsOf(page);
    await page.goto(root + path + 'services/', { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
    const wrong = [], tight = []; let least = Infinity;
    for (let w = 1920; w >= 320; w -= 8) {
      await page.setViewportSize({ width: w, height: 900 });
      const s = await page.evaluate(() => {
        const shown = (e) => getComputedStyle(e).display !== 'none';
        const nav = shown(document.querySelector('.nav')), btn = shown(document.querySelector('#menu-btn'));
        let gap = Infinity;
        if (nav) {
          const boxes = [document.querySelector('.header__logo'), ...document.querySelectorAll('.nav__item'), ...[...document.querySelector('.header__right').children].filter(shown)]
            .map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left);
          for (let i = 1; i < boxes.length; i++) gap = Math.min(gap, boxes[i].left - boxes[i - 1].right);
        }
        return { nav, btn, gap: Math.round(gap), over: document.documentElement.scrollWidth - innerWidth };
      });
      const phone = w <= 743;
      if (s.nav === phone || s.btn !== phone) wrong.push(`${w} (${s.nav ? 'navbar' : ''}${s.btn ? ' menu' : ''})`);
      if (s.over > 0) wrong.push(`${w} (${s.over}px wider than the window)`);
      if (s.nav) { least = Math.min(least, s.gap); if (s.gap < 12) tight.push(`${w}px: ${s.gap}px`); }
    }
    check(!wrong.length, `${lang}: the navbar from 744px wide, the Menu button below (every 8px from 1920 to 320)${wrong.length ? ' - wrong at ' + wrong.join(', ') : ''}`);
    check(!tight.length, `${lang}: the navbar's items at least 12px apart at every width (closest: ${least}px)${tight.length ? ' - ' + tight.join(', ') : ''}`);
    check(!errs.length, `${lang}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await page.close();
  }

  // ---- 2. laptop, mouse and keyboard
  {
    const label = `${lang} laptop`;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + 'services/paiement-numerique/', { waitUntil: 'load' }); await page.waitForTimeout(1300);
    // the open page and its section are marked
    const cur = await page.evaluate(() => {
      const t = (e) => (e ? e.textContent.trim().replace(/\s+/g, ' ') : '-');
      return { h1: t(document.querySelector('h1')), section: t(document.querySelector('.nav__link[aria-current="true"]')), inList: t(document.querySelector('#nav-services [aria-current="page"]')), inBar: t(document.querySelector('.subnav [aria-current="page"]')), marks: document.querySelectorAll('.nav [aria-current]').length };
    });
    check(cur.marks === 2 && cur.section !== '-' && cur.inList.endsWith(cur.h1) && cur.inBar.endsWith(cur.h1), `${label}: on "${cur.h1}", the navbar marks its section ("${cur.section}") and, in the list and the bar of the services pages, the page itself`);
    // hovering
    await page.hover('.nav__item:nth-child(2) .nav__link'); await page.waitForTimeout(450);
    let l = await lists(page);
    check(l.services.shown && !l.divisions.shown, `${label}: the pointer over Services shows its list`);
    const from = await page.$eval('.nav__item:nth-child(2) .nav__link', (a) => { const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const to = await page.$eval('#nav-services li:last-child a', (a) => { const r = a.getBoundingClientRect(); return { x: r.x + 30, y: r.y + r.height / 2 }; });
    await page.mouse.move(to.x, to.y, { steps: 12 }); await page.waitForTimeout(300);
    l = await lists(page);
    check(l.services.shown, `${label}: the list stays open while the pointer moves down into it`);
    await page.mouse.move(from.x, 700, { steps: 8 }); await page.waitForTimeout(500);
    l = await lists(page);
    check(!l.services.shown, `${label}: the list closes when the pointer leaves it`);
    // the arrows: one list at a time; a click elsewhere closes
    await page.click(toggle('services')); await page.waitForTimeout(300);
    await page.click(toggle('divisions')); await page.waitForTimeout(400);
    await page.mouse.move(5, 700); await page.waitForTimeout(400);
    l = await lists(page);
    check(!l.services.expanded && l.divisions.expanded && l.divisions.shown && !l.services.shown, `${label}: the Divisions arrow opens its list and closes the services one`);
    await page.mouse.click(700, 700); await page.waitForTimeout(400);
    l = await lists(page);
    check(!l.divisions.expanded && !l.divisions.shown, `${label}: a click elsewhere on the page closes it`);
    // keyboard: Enter on the arrow opens the list, Tab enters it, Escape closes it and goes back to the arrow
    await page.focus(toggle('services')); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    await page.keyboard.press('Tab'); await page.waitForTimeout(300);
    const inList = await page.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return !!e.closest('#nav-services') && r.width > 0 && r.top >= 0 && getComputedStyle(e).visibility === 'visible' ? e.textContent.trim().replace(/\s+/g, ' ') : null; });
    await page.screenshot({ path: `shots/nav-${lang}-keyboard.png`, clip: { x: 0, y: 0, width: 1440, height: 480 } });
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const back = await page.evaluate(() => document.activeElement.getAttribute('aria-controls'));
    l = await lists(page);
    check(!!inList && back === 'nav-services' && !l.services.expanded, `${label}: keyboard: Enter on the arrow opens the list, Tab goes to its first page ("${inList}"), Escape closes it and goes back to the arrow`);
    // Tab past the end of the list closes it
    await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    for (let i = 0; i < 7; i++) await page.keyboard.press('Tab');
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => document.activeElement.textContent.trim().replace(/\s+/g, ' '));
    l = await lists(page);
    check(!l.services.expanded && !l.services.shown, `${label}: tabbing out of the list ("${after}" next) closes it`);
    // scrolling down hides the header and closes an open list
    await page.click(toggle('services')); await page.mouse.move(700, 600); await page.waitForTimeout(300);
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(40); }
    await page.waitForTimeout(700);
    const hidden = await page.evaluate(() => document.querySelector('#header').classList.contains('is-hidden'));
    l = await lists(page);
    check(hidden && !l.services.expanded, `${label}: scrolling down hides the header and closes the open list`);
    // a page chosen in the list opens
    await page.evaluate(() => scrollTo(0, 0)); await page.mouse.wheel(0, -50); await page.waitForTimeout(800);
    await page.hover('.nav__item:nth-child(3) .nav__link'); await page.waitForTimeout(400);
    await Promise.all([page.waitForURL(/\/departements\/voyages\/$/, { timeout: 10000 }).catch(() => {}), page.click('#nav-divisions li:last-child a')]);
    await page.waitForLoadState('load');
    const opened = await page.evaluate(() => ({ path: location.pathname, h1: document.querySelector('h1').textContent.trim().replace(/\s+/g, ' '), section: document.querySelector('.nav__link[aria-current]')?.getAttribute('href') }));
    check(/\/departements\/voyages\/$/.test(opened.path), `${label}: choosing a division in the list opens its page ("${opened.h1}"), Divisions marked in the navbar (${opened.section})`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }

  // ---- 3. tablet, with a finger
  {
    const label = `${lang} tablet 820x1180`;
    const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + 'departements/numerique/', { waitUntil: 'load' }); await page.waitForTimeout(1300);
    await page.tap(toggle('services')); await page.waitForTimeout(450);
    const open = (await lists(page)).services;
    await page.tap(toggle('services')); await page.waitForTimeout(450);
    const shut = (await lists(page)).services;
    check(open.shown && open.expanded && !shut.shown && !shut.expanded, `${label}: tapping the Services arrow opens its list, tapping it again closes it`);
    await page.tap(toggle('services')); await page.waitForTimeout(450);
    await Promise.all([page.waitForURL(/\/services\/sites-web-applications\/$/, { timeout: 10000 }).catch(() => {}), page.tap('#nav-services li:first-child a')]);
    await page.waitForLoadState('load');
    check(/\/services\/sites-web-applications\/$/.test(new URL(page.url()).pathname), `${label}: a service tapped in the list opens its page`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }

  // ---- 4. phone menu
  {
    const label = `${lang} phone 390x844`;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); const errs = errorsOf(page);
    await page.goto(root + path + 'departements/voyages/', { waitUntil: 'load' }); await page.waitForTimeout(1300);
    await page.tap('#menu-btn'); await page.waitForTimeout(1300);
    const sub = (id) => page.evaluate((i) => ({ n: [...document.querySelectorAll(`#menu-${i} a`)].filter((a) => a.getBoundingClientRect().height > 0).length, marked: document.querySelector(`#menu-${i} [aria-current="page"]`)?.textContent.trim() || '-' }), id);
    const section = await page.evaluate(() => document.querySelector('.menu__link[aria-current="true"]')?.textContent.trim().replace(/\s+/g, ' '));
    const closedFirst = (await sub('services')).n + (await sub('divisions')).n;
    await page.tap('.menu__list > li:nth-child(3) .menu__toggle'); await page.waitForTimeout(400);
    const div = await sub('divisions');
    await page.tap('.menu__list > li:nth-child(2) .menu__toggle'); await page.waitForTimeout(400);
    const svc = await sub('services');
    await page.screenshot({ path: `shots/nav-${lang}-menu.png` });
    await page.tap('.menu__list > li:nth-child(3) .menu__toggle'); await page.waitForTimeout(400);
    const divShut = await sub('divisions');
    check(section && closedFirst === 0 && div.n === 3 && div.marked !== '-' && svc.n === 6 && divShut.n === 0, `${label}: the menu marks the section ("${section}"); its lists start closed, open (${div.n} divisions, "${div.marked}" marked; ${svc.n} services) and close`);
    // a window made wider than a phone (a phone turned sideways, a window resized) closes the menu
    await page.setViewportSize({ width: 1024, height: 768 }); await page.waitForTimeout(1200);
    const st = await page.evaluate(() => ({ hidden: document.querySelector('#menu').hidden, open: document.body.classList.contains('menu-open'), nav: getComputedStyle(document.querySelector('.nav')).display !== 'none' }));
    check(st.hidden && !st.open && st.nav, `${label}: the menu closes when the window becomes wider than a phone (navbar shown instead)`);
    check(!errs.length, `${label}: no errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
