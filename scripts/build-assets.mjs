/* Builds every icon and logo derivative the site ships from the clinic's own artwork.
 *
 * The source is the 747 px violet lockup (monogram, "Viola Clinics", brass chevron) that the
 * clinic publishes on Instagram. It is not in the repo: pass the folder that holds it.
 *
 *   node scripts/build-assets.mjs --src "../Project Images"
 *
 * Outputs are committed, so a clone builds and deploys without the originals.
 */
import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const srcFlag = args.indexOf('--src');
const SRC_DIR = srcFlag > -1 ? args[srcFlag + 1] : '../Project Images';
const SRC = join(SRC_DIR, 'viola-purple-logo.jpg');
const OUT = 'public/assets';

if (!existsSync(SRC)) {
  console.error(`Missing source: ${SRC}`);
  console.error('Pass the folder holding viola-purple-logo.jpg with --src "<path>".');
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });

/* The monogram alone, in the 747 square: the lockup's wordmark is illegible below 100 px, so an
 * icon crops to the knot, the R mark and the chevron. */
const MARK = { left: 260, top: 215, width: 230, height: 190 };

const { data: corner } = await sharp(SRC).raw().extract({ left: 4, top: 4, width: 1, height: 1 }).toBuffer({ resolveWithObject: true });
const bg = { r: corner[0], g: corner[1], b: corner[2] };

const mark = await sharp(SRC).extract(MARK).png().toBuffer();

const onViolet = async (side, fill) => {
  const width = Math.round(side * fill);
  const scaled = await sharp(mark).resize({ width }).png().toBuffer();
  const { height } = await sharp(scaled).metadata();
  return sharp({ create: { width: side, height: side, channels: 4, background: { ...bg, alpha: 1 } } })
    .composite([{ input: scaled, left: Math.round((side - width) / 2), top: Math.round((side - height) / 2) }])
    .png({ compressionLevel: 9, palette: true })
    .toBuffer();
};

/* An icon should read at 32 px and still leave breathing room when a launcher rounds its corners. */
for (const [side, fill] of [[32, 0.94], [180, 0.82], [192, 0.84], [512, 0.78]]) {
  await sharp(await onViolet(side, fill)).toFile(join(OUT, `icon-${side}.png`));
}
/* Maskable icons keep everything inside the 80% safe circle. */
await sharp(await onViolet(512, 0.58)).toFile(join(OUT, 'icon-maskable-512.png'));

/* The footer and visit blocks render the full lockup at 46 and 112 CSS px. */
await sharp(SRC).resize({ width: 224 }).png({ compressionLevel: 9 }).toFile(join(OUT, 'logo-224.png'));

/* The one photograph on the site. teeth-whitning.jpg is a poster with its headline burned in, but
 * the before/after frame inside it is a clean rectangle with no type, so it crops out whole. */
const WHITENING = join(SRC_DIR, 'teeth-whitning.jpg');
if (existsSync(WHITENING)) {
  await sharp(WHITENING)
    .extract({ left: 140, top: 536, width: 800, height: 390 })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(join(OUT, 'whitening-before-after.jpg'));
  console.log('plate: whitening-before-after.jpg 800x390');
}

console.log(`icons: 32, 180, 192, 512, maskable-512 · logo-224 · violet ${bg.r},${bg.g},${bg.b}`);
