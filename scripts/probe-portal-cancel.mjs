import { createRequire } from 'node:module';
const require = createRequire('C:/Users/pc/AppData/Roaming/npm/node_modules/');
const puppeteer = require('puppeteer-core');

const BASE = 'http://localhost:3000/app';
const OUT = 'public/.hallmark/shots/portal';

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error' && !message.text().includes('401')) errors.push(message.text());
});

await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
await page.type('input[name="email"]', 'patient@demo.violaclinics.eg');
await page.type('input[name="password"]', 'ViolaPatient2026!');
await page.click('button[type="submit"]');
await page.waitForFunction(() => location.pathname.includes('/book'), { timeout: 15000 });

await page.goto(`${BASE}/appointments`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.visit', { timeout: 20000 });

const count = await page.$$eval('.visit', (nodes) => nodes.length);
const active = await page.$$eval('.visit:not(.is-closed)', (nodes) => nodes.length);
console.log('visits', count, 'active', active);

// Reminder toggle on the first active visit.
const toggle = await page.$('.visit:not(.is-closed) .switch input[type="checkbox"]');
const before = await page.$eval('.visit:not(.is-closed) .switch__hint', (node) => node.textContent.trim());
await toggle.click();
await page.waitForFunction(
  (previous) => document.querySelector('.visit:not(.is-closed) .switch__hint')?.textContent.trim() !== previous,
  { timeout: 15000 },
  before,
);
const after = await page.$eval('.visit:not(.is-closed) .switch__hint', (node) => node.textContent.trim());
console.log('reminder', JSON.stringify(before), '->', JSON.stringify(after));
await page.screenshot({ path: `${OUT}/11-appointments-reminder.png` });

// Cancel the same visit.
const cancel = await page.$('.visit:not(.is-closed) .visit__controls .btn--quiet');
await cancel.click();
await page.waitForSelector('.visit__ask', { timeout: 10000 });
await page.screenshot({ path: `${OUT}/12-cancel-ask.png` });

// Capture the confirm buttons in their own shot area.
await page.click('.visit__controls .btn--danger');
await page.waitForFunction(
  () => document.querySelector('.visit.is-closed') !== null,
  { timeout: 15000 },
);
const closedStatus = await page.$eval('.visit.is-closed .status', (node) => node.textContent.trim());
console.log('closed status', closedStatus);
await page.screenshot({ path: `${OUT}/13-cancelled.png` });

// Persistence after reload.
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForSelector('.visit', { timeout: 20000 });
const persisted = await page.$$eval('.visit.is-closed', (nodes) => nodes.length);
console.log('cancelled after reload', persisted);

console.log(errors.length ? `errors:\n${errors.join('\n')}` : 'no console errors');
await browser.close();
