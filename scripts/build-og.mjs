/* Renders the two link-preview cards, one per language, from the site's own CSS and fonts.
 *
 * A pasted link is the clinic's most-seen surface: every WhatsApp enquiry starts with this card.
 * It is built from the site itself rather than from a separate design, so the type, the violet and
 * the shade rail are the page's own values.
 *
 *   node scripts/build-og.mjs
 *
 * Serves public/ on an ephemeral port, screenshots the card at twice its size, then downsamples.
 */
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = 'public';
const W = 1200;
const H = 630;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
};

const server = createServer(async (req, res) => {
  try {
    const path = join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    const info = await stat(path);
    if (!info.isFile()) throw new Error('dir');
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
    res.end(await readFile(path));
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const CARDS = {
  en: {
    page: '/index.html',
    dir: 'ltr',
    eyebrow: 'Viola Clinics',
    title: 'Teeth and skin,<br>one floor.',
    lede: 'Six specialists at Seven Days Mall.',
    address: 'El Banafseg 10 · Seven Days Mall',
    label: 'VITA classical',
    file: 'og-en.jpg',
  },
  ar: {
    page: '/ar/index.html',
    dir: 'rtl',
    eyebrow: 'عيادات فيولا',
    title: 'أسنان وبشرة،<br>في طابق واحد.',
    lede: 'ستة أطباء في مول سفن دايز.',
    address: 'بنفسج 10 · مول سفن دايز',
    label: 'درجة VITA الكلاسيكية',
    file: 'og-ar.jpg',
  },
};

const SHADES = ['a1', 'a2', 'a3', 'a35', 'a4', 'b1', 'b2', 'b3', 'b4', 'c1', 'c2', 'c3', 'c4', 'd2', 'd3', 'd4'];
const chips = SHADES.map((s) => `<span style="background:var(--shade-${s})"></span>`).join('');

const CSS = `
.ogc { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; box-sizing: border-box;
  background: rgb(102, 70, 169); color: #fff; display: flex; flex-direction: column;
  padding: 74px 84px 54px; }
.ogc__head { display: flex; justify-content: space-between; align-items: baseline; gap: 32px; }
.ogc__eyebrow { font-family: var(--font-body); font-size: 14px; font-weight: 500; margin: 0;
  letter-spacing: 0.3em; text-transform: uppercase; color: oklch(86% 0.06 76); }
.ogc__address { font-family: var(--font-body); font-size: 13px; margin: 0;
  letter-spacing: 0.16em; text-transform: uppercase; color: rgb(255 255 255 / 0.6); }
.ogc__spacer { flex: 1; }
.ogc__title { font-family: var(--font-display); font-weight: 400; font-size: 74px;
  line-height: 1.02; letter-spacing: var(--tracking-display); margin: 0; }
.ogc__lede { font-family: var(--font-body); font-size: 21px; line-height: 1.5;
  margin: 24px 0 0; color: rgb(255 255 255 / 0.76); }
.ogc__foot { display: flex; align-items: flex-end; justify-content: space-between;
  gap: 24px; margin-top: 46px; padding-top: 22px;
  border-top: 1px solid rgb(255 255 255 / 0.22); }
.ogc__rail { display: flex; gap: 6px; }
.ogc__rail span { display: block; width: 26px; height: 26px; }
.ogc__label { font-family: var(--font-body); font-size: 13px; letter-spacing: 0.16em;
  text-transform: uppercase; color: rgb(255 255 255 / 0.55); }
`;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2 });

for (const card of Object.values(CARDS)) {
  await page.goto(base + card.page, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 500));

  await page.evaluate(({ card, CSS, chips }) => {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);

    const node = document.createElement('div');
    node.className = 'ogc';
    node.dir = card.dir;
    node.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483647;';
    node.innerHTML = `
      <div class="ogc__head">
        <p class="ogc__eyebrow">${card.eyebrow}</p>
        <p class="ogc__address">${card.address}</p>
      </div>
      <span class="ogc__spacer"></span>
      <p class="ogc__title">${card.title}</p>
      <p class="ogc__lede">${card.lede}</p>
      <div class="ogc__foot">
        <div class="ogc__rail">${chips}</div>
        <span class="ogc__label">${card.label}</span>
      </div>`;
    document.body.append(node);
  }, { card, CSS, chips });

  const el = await page.$('.ogc');
  const png = await el.screenshot({ type: 'png' });

  await sharp(png)
    .resize(W, H, { fit: 'cover' })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(join(ROOT, 'assets', card.file));

  const { size } = await stat(join(ROOT, 'assets', card.file));
  console.log(`${card.file} ${W}x${H} ${Math.round(size / 1024)} KB`);
}

await browser.close();
server.close();
