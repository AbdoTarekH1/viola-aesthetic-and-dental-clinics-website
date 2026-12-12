import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

// puppeteer-core is installed globally for the design probes; keep it out of the
// project's own dependency tree.
const require = createRequire('C:/Users/pc/AppData/Roaming/npm/node_modules/');
const puppeteer = require('puppeteer-core');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://localhost:3000/app';
const OUT = 'public\\.hallmark\\shots\\portal';

await mkdir(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}\\${name}.png` });
  console.log('shot', name);
};

const log = [];
page.on('console', (message) => {
  if (message.type() === 'error') log.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => log.push(`pageerror: ${error.message}`));

async function text(selector) {
  return page.$eval(selector, (node) => node.textContent.trim()).catch(() => null);
}

await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
console.log('landed', page.url());
await shot('01-login');

await page.type('input[name="email"]', 'patient@demo.violaclinics.eg');
await page.type('input[name="password"]', 'ViolaPatient2026!');
await page.click('button[type="submit"]');

await page.waitForFunction(() => location.pathname.includes('/book'), { timeout: 15000 });
await page.waitForSelector('.options .option', { timeout: 15000 });
await new Promise((resolve) => setTimeout(resolve, 300));
console.log('services', await page.$$eval('.options .option', (nodes) => nodes.length));
await shot('02-book-service');

// Step 1 → choose the first dental service.
await page.click('.options .option');
await page.waitForSelector('.step__title', { timeout: 10000 });
await page.waitForFunction(
  () => document.querySelector('.options .option') !== null,
  { timeout: 15000 },
);
await new Promise((resolve) => setTimeout(resolve, 300));
console.log('step2', await text('.step__title'));
console.log('doctors', await page.$$eval('.options .option', (nodes) => nodes.length));
await shot('03-book-doctor');

// Step 2 → first doctor.
await page.click('.options .option');
await page.waitForSelector('.days .day', { timeout: 10000 });
await page.waitForFunction(
  () => document.querySelector('.slots .slot') || document.querySelector('.book__body .alert'),
  { timeout: 20000 },
);
const slotCount = await page.$$eval('.slots .slot', (nodes) => nodes.length);
console.log('step3', await text('.step__title'), 'slots', slotCount);
await shot('04-book-time');

if (slotCount === 0) {
  // Advance a day until slots appear, up to six tries.
  const days = await page.$$('.days .day:not(:disabled)');
  for (const day of days.slice(1, 7)) {
    await day.click();
    await new Promise((resolve) => setTimeout(resolve, 1400));
    if ((await page.$$('.slots .slot')).length > 0) break;
  }
  console.log('slots after retry', (await page.$$('.slots .slot')).length);
}

await page.$$eval('.slots .slot', (nodes) => nodes[0]?.click());
await page.waitForSelector('.confirm', { timeout: 10000 });
await shot('05-book-confirm');

const phone = await page.$eval('input[type="tel"]', (node) => node.value);
if (!phone) await page.type('input[type="tel"]', '01115299925');
await page.click('.confirm button[type="submit"]');

await page.waitForSelector('.done__reference', { timeout: 20000 });
console.log('reference', await text('.done__reference'));
await shot('06-book-done');

await page.click('a[href="/app/appointments"]');
await page.waitForSelector('.visit', { timeout: 20000 });
await new Promise((resolve) => setTimeout(resolve, 500));
console.log('visits', await page.$$eval('.visit', (nodes) => nodes.length));
await shot('07-appointments');

// Arabic pass
await page.click('.masthead__actions .lang');
await new Promise((resolve) => setTimeout(resolve, 600));
console.log('dir', await page.evaluate(() => document.documentElement.dir));
await shot('08-appointments-ar');

await page.click('.masthead .nav a[href="/app/book"]');
await page.waitForSelector('.options .option', { timeout: 15000 });
await shot('09-book-ar');

// Mobile pass in English
await page.click('.masthead__actions .lang');
await new Promise((resolve) => setTimeout(resolve, 400));
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await new Promise((resolve) => setTimeout(resolve, 500));
await shot('10-book-mobile');

console.log(log.length ? `errors:\n${log.join('\n')}` : 'no console errors');
await browser.close();
