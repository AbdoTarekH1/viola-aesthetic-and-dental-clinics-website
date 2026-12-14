// Screenshots a list of pages at the three review widths.
// Usage: node scripts/probe-pages.mjs / /dental.html /ar/dental.html ...
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const require = createRequire('C:/Users/pc/AppData/Roaming/npm/node_modules/');
const puppeteer = require('puppeteer-core');

const BASE = 'http://localhost:3000';
const OUT = 'public/.hallmark/shots/pages';
const WIDTHS = [375, 768, 1440];

const paths = process.argv.slice(2);
if (paths.length === 0) {
  console.error('Pass at least one path, e.g. /dental.html');
  process.exit(1);
}

await mkdir(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
});

const page = await browser.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});

for (const path of paths) {
  for (const width of WIDTHS) {
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
    await page.goto(BASE + path, { waitUntil: 'networkidle0' });
    const name = `${path.replace(/[/.]/g, '_').replace(/^_/, '') || 'index'}-${width}.png`;
    await page.screenshot({ path: `${OUT}/${name}`, fullPage: true });
    console.log(`${path} @ ${width} -> ${name}`);
  }
}

await browser.close();
console.log(errors.length === 0 ? 'no page errors' : `page errors:\n${errors.join('\n')}`);
