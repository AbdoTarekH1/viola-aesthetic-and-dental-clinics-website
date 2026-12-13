# Assets

Two build scripts turn the clinic's own artwork into everything the site serves. Both write into
`public/assets/`, and every output is committed, so a clone builds and deploys without the
originals.

## Icons and logo

```
node scripts/build-assets.mjs --src "../Project Images"
```

Source: `viola-purple-logo.jpg`, the 747 px violet lockup the clinic publishes on Instagram — the
knot monogram, "Viola Clinics" in white, the brass chevron.

| Output | Size | Used for |
| --- | --- | --- |
| `icon-32.png` | 32 | `<link rel="icon">` |
| `icon-180.png` | 180 | `apple-touch-icon`, and the footer mark at 46 CSS px |
| `icon-192.png`, `icon-512.png` | 192, 512 | `site.webmanifest` |
| `icon-maskable-512.png` | 512 | manifest, `purpose: maskable` — mark inside the 80% safe circle |
| `logo-224.png` | 224 | the visit block on the home and contact pages, at 112 CSS px |

The icons crop to a square around the monogram alone. At 32 px the lockup's wordmark is four grey
pixels, so it is left out; the knot, the R mark and the chevron are what survive. The crop box lives
at the top of the script.

Two sizes, two crops, on purpose. The **footer** sets 46 CSS px beside a wordmark already set in
the display face, so it takes the icon — the mark filling the tile, the same file the browser uses
for the tab. The **visit block** is 112 CSS px and reads as the physical sign on the mall wall, so
it takes the whole lockup. A 46 px copy of the lockup is a violet square with a smudge on it.

The background of every icon is the violet sampled from the source file's own corner, not the
stylesheet token, so padding and artwork meet with no seam.

**Nothing is traced or redrawn.** Both scripts only crop, resize and pad. A vector original is still
the right answer and still unsupplied.

The older mark — a lotus outline over "VIOLA CLINIC" — appears in
`viola-logo-white-bg.jpg` and is **not used**. It is a different identity from the lockup on the
clinic's posters, packaging and Instagram, and two marks on one site would read as a mistake.

## The one photograph

```
node scripts/build-assets.mjs --src "../Project Images"
```

`whitening-before-after.jpg`, 800 × 390, 45 KB, is the only photograph on the site.

The clinic's files are designed posters — headline, offer, logo, all burned in — so they cannot be
used as photographs. One is the exception: `teeth-whitning.jpg` carries a before/after frame as a
clean rounded rectangle with no type inside it. The script crops inside that frame and nothing else.
The result sits at the foot of the dental catalogue, beside the prices note, so the result and the
caveat about quoting after an examination are read together.

The crop box is in `build-assets.mjs` beside the icon box. If the source file is replaced, re-check
the box before rebuilding: it is measured to the frame, and the frame is not in the same place on
every poster.

`veneers.jpg` was considered and rejected. It holds a shade guide in a gloved hand, but at 640 px
wide, white on white, with the tab tips clipped — and the site already owns that motif as the drawn,
interactive shade rail on the home page. A dim photograph beside a deliberately drawn instrument
weakens the signature rather than reinforcing it.

## Link preview cards

```
node scripts/build-og.mjs
```

Two cards, `og-en.jpg` and `og-ar.jpg`, 1200 × 630, about 25 KB each.

They are not drawn separately. The script serves `public/` on an ephemeral port, opens the real home
page, settles the webfonts, then injects the card markup into that page and screenshots it at twice
size. So the type, the violet and the shade rail are the site's own values, and the card cannot
drift from the site the way a hand-built image would.

The composition is the poster: the eyebrow and the address bound the top, the headline sits low in
Bodoni (Amiri in Arabic), and the sixteen VITA chips run under a hairline with their label at the
far end. The violet is `rgb(102, 70, 169)` — sampled from the logo, which is why the card is a
shade off the `--color-accent` token. The card is generated from the logo, so the logo's own violet
is the right one.

`CHROME_PATH` overrides the browser location.

## Head

Every page carries the same block after `theme-color`: the icon, the touch icon, the manifest,
`og:type`, `og:site_name`, `og:image` with its dimensions and alt text, and
`twitter:card summary_large_image`.

Arabic pages point at `og-ar.jpg` and describe it in Arabic. Paths to local files are relative
(`../assets/…` from `/ar/`), which is why the block repeats rather than living in one include.

## Rebuilding

| Asset | Command | Runs in CI |
| --- | --- | --- |
| Reviews pages and home quotes | `npm run build:reviews` | no — output is committed |
| Icons, logo and the photograph | `npm run build:assets` | no — needs the source folder |
| Link preview cards | `npm run build:og` | no — needs Chrome |
| Patient portal | `npm run build` | yes |

None of the three asset scripts run in CI: two need files that are not in the repository and the
third needs a browser. Their outputs are reviewed as part of the diff.

`sharp` and `puppeteer-core` are dev dependencies. They add about 15 MB to a Vercel install and are
never imported by the serverless function.
