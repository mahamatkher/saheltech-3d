// Sends ONE real message through the live form (used to activate FormSubmit).
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('response', async (r) => { if (r.url().includes('formsubmit')) console.log('formsubmit', r.status(), (await r.text().catch(() => '')).slice(0, 300)); });
await page.goto(process.argv[2] || 'https://mahamatkher.github.io/saheltech-3d/');
await page.waitForSelector('#loader', { state: 'detached', timeout: 15000 });
await page.evaluate(() => document.querySelector('#contact').scrollIntoView());
await page.waitForTimeout(1200);
await page.fill('#f-name', 'Website setup test');
await page.fill('#f-email', 'kherou02@gmail.com');
await page.check('input[value=general]', { force: true });
await page.fill('#f-msg', 'Test message sent while connecting the SahelTech website contact form. You can delete it.');
await page.click('#contact-form button[type=submit]');
await page.waitForTimeout(8000);
console.log('status:', await page.textContent('#form-status'));
await browser.close();
