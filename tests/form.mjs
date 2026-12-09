// Form test with FormSubmit mocked (no real email is sent).
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const mode of ['ok', 'fail']) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let posted = null;
  await page.route('https://formsubmit.co/**', async (route) => {
    posted = route.request().postData();
    await new Promise((r) => setTimeout(r, 3000)); // simulate a slow service
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(mode === 'ok' ? { success: 'true' } : { success: 'false', message: 'x' }) });
  });
  await page.goto(url);
  await page.waitForSelector('#loader', { state: 'detached', timeout: 10000 });
  await page.evaluate(() => document.querySelector('#contact').scrollIntoView());
  await page.waitForTimeout(1200);
  if (mode === 'ok') {
    await page.click('#contact-form button[type=submit]');
    console.log('empty submit errors:', await page.$$eval('.field__err', (e) => e.map((x) => x.textContent).filter(Boolean)).then((a) => `${a.length}: ${a.join(' | ')}`));
  }
  await page.fill('#f-name', 'Test Person'); await page.fill('#f-email', 'test@example.com');
  await page.check('input[value=web]', { force: true }); await page.fill('#f-msg', 'We need a new company website.');
  const t0 = Date.now();
  await page.click('#contact-form button[type=submit]');
  await page.waitForFunction(() => document.querySelector('#form-status').textContent.length > 0);
  console.log(mode, 'confirmation shown after', Date.now() - t0, 'ms:', await page.textContent('#form-status'));
  await page.waitForTimeout(3500);
  console.log(mode, 'final status:', await page.textContent('#form-status'), '| fields sent:', posted && [...new URLSearchParams(posted).keys()].join(','),
    '| subject, topic, language:', posted && ['_subject', 'Topic', 'Language'].map((k) => new URLSearchParams(posted).get(k)).join(' / '));
  await page.close();
}
await browser.close();
