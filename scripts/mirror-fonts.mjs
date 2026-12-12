// One-off helper: fetch Google Fonts CSS, mirror the woff2 files locally, rewrite the URLs.
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SPEC =
  'https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,400;6..96,500;6..96,600&family=Rubik:wght@300;400;500;600&family=Amiri:wght@400;700&display=swap';

const dir = path.join('public', 'assets', 'fonts');
await mkdir(dir, { recursive: true });

const css = await (await fetch(SPEC, { headers: { 'User-Agent': UA } })).text();
const urls = [...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2/g) ?? [])];

const map = new Map();
let index = 0;
for (const url of urls) {
  const name = `${String(index).padStart(2, '0')}-${url.split('/').pop()}`;
  const buffer = Buffer.from(await (await fetch(url, { headers: { 'User-Agent': UA } })).arrayBuffer());
  await writeFile(path.join(dir, name), buffer);
  map.set(url, `./${name}`);
  index += 1;
}

let local = css;
for (const [remote, file] of map) local = local.split(remote).join(file);
await writeFile(path.join(dir, 'fonts.css'), local);

console.log(`mirrored ${map.size} font files`);
