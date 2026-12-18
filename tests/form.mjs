// Form test with FormSubmit mocked (no real email is sent): errors on an empty form, the instant
// confirmation and the fields sent; then the backup when delivery fails (FormSubmit says no) or is slow
// (no answer after 12 s): a WhatsApp button and an email button, each with the message already written.
// Run: node tests/form.mjs [http://localhost:5173/]   (and again with /ar/)
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); };
const MSG = 'We need a new company website.';
for (const mode of ['ok', 'fail', 'slow']) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let posted = null;
  await page.route('https://formsubmit.co/**', async (route) => {
    posted = route.request().postData();
    await new Promise((r) => setTimeout(r, mode === 'slow' ? 14000 : 3000)); // a slow service; "slow": no answer for 14 s
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(mode === 'fail' ? { success: 'false', message: 'x' } : { success: 'true' }) });
  });
  await page.goto(new URL('contact/', url).href);   // the contact page
  await page.evaluate(() => document.querySelector('#contact').scrollIntoView());
  await page.waitForTimeout(1200);
  if (mode === 'ok') {
    await page.click('#contact-form button[type=submit]');
    const errs = await page.$$eval('.field__err', (e) => e.map((x) => x.textContent).filter(Boolean));
    check(errs.length === 4, `empty form: ${errs.length} errors: ${errs.join(' | ')}`);
  }
  await page.fill('#f-name', 'Test Person'); await page.fill('#f-email', 'test@example.com');
  await page.check('input[value=web]', { force: true }); await page.fill('#f-msg', MSG);
  const t0 = Date.now();
  await page.click('#contact-form button[type=submit]');
  await page.waitForFunction(() => document.querySelector('#form-status').textContent.length > 0);
  const ms = Date.now() - t0;
  check(ms < 1000, `${mode}: confirmation shown after ${ms} ms: ${await page.textContent('#form-status')}`);
  const buttons = () => page.$$eval('#form-status a', (as) => as.map((a) => ({ href: a.href, target: a.target, text: a.textContent })));
  const status = () => page.$eval('#form-status', (s) => ({ cls: s.className, text: s.textContent }));
  if (mode === 'slow') {
    await page.waitForTimeout(Math.max(0, 12600 - (Date.now() - t0)));
    const st = await status(), b = await buttons();
    check(b.length === 2 && !st.cls.includes('err'), `slow: no answer after 12 s - "${st.text}" (${b.length} buttons)`);
    await page.waitForTimeout(3000);
    const after = await status(), left = await buttons();
    check(!left.length && after.cls.includes('ok'), `slow: once the answer came (ok), the buttons went and it says "${after.text}"`);
  } else {
    await page.waitForTimeout(3500);
    const b = await buttons(), st = await status();
    if (mode === 'ok') check(!b.length && st.cls.includes('ok'), `ok: still "${st.text}" once FormSubmit answered, no buttons`);
    else {
      const wa = b.find((x) => x.href.startsWith('https://wa.me/')), mail = b.find((x) => x.href.startsWith('mailto:'));
      const waText = wa ? new URL(wa.href).searchParams.get('text') : '';
      const mq = mail ? new URLSearchParams(mail.href.split('?')[1]) : new URLSearchParams();
      check(st.cls.includes('err'), `fail: "${st.text}"`);
      check(!!wa && wa.href.startsWith('https://wa.me/23565227059?') && wa.target === '_blank' && [MSG, 'Test Person', 'test@example.com'].every((s) => waText.includes(s)),
        `fail: "${wa && wa.text}" opens WhatsApp to +235 65 22 70 59 with the message written: ${JSON.stringify(waText)}`);
      check(!!mail && mail.href.startsWith('mailto:saheltechtchad@gmail.com?') && (mq.get('body') || '').includes(MSG) && (mq.get('subject') || '').includes('SahelTech'),
        `fail: "${mail && mail.text}" opens the email app to saheltechtchad@gmail.com, subject "${mq.get('subject')}"`);
    }
  }
  const p = new URLSearchParams(posted || '');
  check(p.get('Message') === MSG && p.get('_replyto') === 'test@example.com' && p.get('_honey') === '', `${mode}: sent ${[...p.keys()].join(',')} | subject, topic, language: ${['_subject', 'Topic', 'Language'].map((k) => p.get(k)).join(' / ')}`);
  await page.close();
}
// without JavaScript the form posts straight to FormSubmit, and the browser checks the required fields
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  let posted = null;
  await page.route('https://formsubmit.co/**', (route) => { posted = route.request(); return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>thanks</p>' }); });
  await page.goto(new URL('contact/', url).href);
  const f = await page.$eval('#contact-form', (form) => ({ action: form.action, method: form.method, check: !form.noValidate }));
  await page.click('#contact-form button[type=submit]'); await page.waitForTimeout(800);
  const blocked = !posted;   // empty required fields: the browser does not send
  await page.fill('#f-name', 'Test Person'); await page.fill('#f-email', 'test@example.com');
  await page.check('input[value=web]', { force: true }); await page.fill('#f-msg', MSG);
  await Promise.all([page.waitForURL(/formsubmit\.co/), page.click('#contact-form button[type=submit]')]);
  const sent = posted && new URLSearchParams(posted.postData() || '');
  check(f.action === 'https://formsubmit.co/saheltechtchad@gmail.com' && f.method === 'post' && f.check && blocked && sent && sent.get('message') === MSG && sent.get('email') === 'test@example.com',
    `no JavaScript: the form posts to ${f.action} (${f.method}); empty: ${blocked ? 'not sent' : 'SENT'}; filled: sent ${sent ? [...sent.keys()].join(',') : 'nothing'}`);
  await ctx.close();
}
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall form checks passed');
process.exit(failed ? 1 : 0);
