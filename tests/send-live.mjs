// Sends ONE real message through the live form and waits for FormSubmit's answer.
// Run: node tests/send-live.mjs [https://mahamatkher.github.io/saheltech-3d/ar/]
// On the Arabic page the message is in Arabic, to check Arabic text arrives intact.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
let answer = null;
page.on('response', async (r) => { if (r.url().includes('formsubmit')) answer = `${r.status()} ${await r.text().catch(() => '')}`; });
const url = process.argv[2] || 'https://mahamatkher.github.io/saheltech-3d/';
const arabic = /\/ar\/?(#.*)?$/.test(url);
await page.goto(new URL('contact/', url).href);   // the contact page
await page.waitForSelector('#loader', { state: 'detached', timeout: 15000 });
await page.evaluate(() => document.querySelector('#contact-form').scrollIntoView());
await page.waitForTimeout(1200);
await page.fill('#f-name', arabic ? 'Website test (Arabic page)' : 'Website test');
await page.fill('#f-email', 'saheltechtchad@gmail.com');
await page.check('input[value=general]', { force: true });
await page.fill('#f-msg', arabic ? 'رسالة تجريبية من نموذج الاتصال في موقع SahelTech. يمكنك حذفها.' : 'Test message from the live SahelTech website contact form. You can delete it.');
const t0 = Date.now();
await page.click('#contact-form button[type=submit]');
await page.waitForFunction(() => document.querySelector('#form-status').textContent.length > 0);
console.log('visitor sees confirmation after', Date.now() - t0, 'ms');
for (let i = 0; i < 120 && !answer; i++) await page.waitForTimeout(1000);
console.log('FormSubmit answered after', Math.round((Date.now() - t0) / 1000), 's:', answer);
console.log('final status:', await page.textContent('#form-status'));
await browser.close();
