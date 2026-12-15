# Brand spec — "The Shade Wall"

Viola is a dental and aesthetic clinic on one floor. The design takes the one object that belongs
to both halves of the practice — the VITA shade guide — and makes it the site's structure: sixteen
porcelain tabs, stepped from A1 to D4, used as the hero interaction and as the source of the page's
warm neutral palette. Nothing else is decorative.

## Palette

Sampled from the clinic's own logo and the shade guide, not chosen from memory.

| Token | oklch | ≈ hex | Role |
| --- | --- | --- | --- |
| `--color-paper` | `96.3% 0.01 72.7` | `#F5F1E9` | Page ground |
| `--color-paper-2` | `98.6% 0.006 84.6` | `#FCFAF6` | Raised surfaces, inputs |
| `--color-paper-3` | `92% 0.021 74.7` | `#E9E2D6` | Quiet bands, hover fills |
| `--color-ink` | `21.1% 0.027 308.7` | `#1E1A24` | Headlines, body |
| `--color-ink-2` | `33% 0.029 308` | `#3B3543` | Secondary text |
| `--color-muted` | `46% 0.024 308` | `#6A6373` | Captions, metadata |
| `--color-rule` | `86% 0.016 75` | `#D9D0BF` | Hairlines, dividers |
| `--color-accent` | `48.4% 0.152 295` | `#6747AA` | Primary action, links, active state |
| `--color-accent-deep` | `38.3% 0.129 295.8` | `#4C2F86` | Hover, eyebrow text |
| `--color-brass` | `65.8% 0.082 73.7` | `#B08D4F` | Hairline accent only — never a fill |
| shade A1–D4 | 16 tokens | see `public/tokens.css` | The guide, and nothing else |

Rules: violet is the only saturated colour on the page; brass appears as a 1 px rule or a numeral,
never as a button. Body text on paper, and white on violet, both clear WCAG AA at their used sizes.

## Type

- **Display — Bodoni Moda** (self-hosted, variable). Large sizes only: hero, page titles, section
  heads. Weight 400, tracking `-0.015em`, line-height 1.05–1.15. The high contrast is the luxury
  signal; it is never used below 24 px.
- **Body — Rubik.** 16 px base, 1.65 line-height, measure 62ch. Interface labels and buttons are
  Rubik at 14 px.
- **Arabic display — Amiri.** Applied through `:root[lang="ar"]`, tracking reset to 0, body
  line-height 1.75. Latin treatment names inside Arabic pages keep `dir="ltr"` so they do not
  mirror into nonsense.
- Labels are sentence case. No uppercase tracking, no all-caps eyebrows.

## Layout

- 1320 px container, 56 px gutter (28 px under 60 rem, 20 px under 40 rem).
- Structure comes from full-width hairlines and open space, not cards or shadows. Radii are 3 px;
  only the appointment status pill is fully rounded.
- Vertical rhythm is generous on purpose: 104 / 136 / 168 px between sections, because the site
  has few elements and each one should be read.
- Two-column blocks break to one column at 60 rem; the hero stacks with the shade wall first on
  phones, because the interaction is the argument.

## The signature: 16-step shade guide

`public/site.js` renders the guide as sixteen buttons. Choosing a tab:

- moves a thin brass marker to the chosen step and shows the shade name plus a one-line note;
- dims the other tabs by opacity only (no layout shift);
- is keyboard operable — arrow keys move between tabs, `Home`/`End` jump to the ends, and each tab
  exposes `aria-pressed`;
- has a readable fallback: with JavaScript off, the wall is a static row of sixteen swatches with
  their names, not an empty box.

The same component is mirrored in Arabic with Arabic notes, not translated labels alone.

## Motion

- Tokens: 120 ms micro, 220 ms short, 420 ms long; `cubic-bezier(0.16, 1, 0.3, 1)` for entrances.
- Only `transform`, `opacity` and `background-color` animate. Nothing bounces, nothing loops.
- Hover is a 1 px rule thickening or a 2 % darkening — no lifts, no scale on buttons.
- `prefers-reduced-motion: reduce` removes transitions and the marker's travel, leaving instant
  state changes.

## Voice

- Plain, specific, unhurried. "Teeth and skin, one floor." Not "Your journey to a perfect smile."
- No superlatives, no "world-class", no promises about outcomes, no invented statistics.
- No prices on marketing pages. The line is: a quote follows the examination.
- Arabic is written as Arabic, not as translated English: same facts, natural syntax, no
  transliterated brand voice.
- Reviews are quoted verbatim from Google Maps and linked to their source. The register publishes
  thirty of thirty-one written reviews, including the 1★, with no average printed. Nothing is
  paraphrased, translated or tidied.

## The register (reviews page)

The reviews page is a dated register, not a testimonial wall. Every row carries a number, a date, a
star glyph and the reviewer's screen name; the quote is set in the display face at 24 px, or at 18 px
when it runs past 200 characters, so long reviews stay readable instead of becoming a poster.

- Three groups — Dental, Aesthetic, The clinic — each opening on a 2 px violet rule with a
  one-line count note. Grouping follows what the review names, never what would balance the page.
- Rows run newest first, numbered 01–30 continuously across groups; both language editions share
  the numbering so a reader can compare them line for line.
- The single 1★ review sits alone after the register, under its own heading, in the same
  typography as the rest. It is not boxed, tinted red, or paired with a counter-quote.
- Stars are `--color-accent-deep` (9.38:1 on paper). `--color-brass-deep` measured 4.43:1 and was
  rejected for text.
- Quotes hang from their own reading edge: English left, Arabic right, in both editions, with
  `dir` set per review so a mid-paragraph emoji or Latin name keeps its order.
- Arabic quote marks open with `”` and close with `“`, the way Arabic reads; English uses `“…”`.

## Icons and share cards

- The icon is the knot monogram alone, on the violet sampled from the source file rather than from
  the token, so artwork and padding meet without a seam. The wordmark is dropped below 100 px — it
  turns into four grey pixels — and nothing is redrawn.
- The share card is a poster of the site, not a separate design: eyebrow and address bound the top,
  the headline sits low in the display face, and the sixteen VITA chips run under a hairline with
  `VITA classical` at the far end. It is rendered from the live page, so it cannot drift.
- `og:type`, `og:site_name`, `og:image` and `twitter:card summary_large_image` on every page, with
  Arabic pages pointing at the Arabic card and describing it in Arabic. No `og:title` or
  `og:description`: crawlers fall back to `<title>` and the description, and one source of truth
  beats two copies of the same sentence.
- Two crops of the same mark, chosen by size: the footer takes the icon at 46 px beside a wordmark
  already set in the display face, the visit block takes the full lockup at 112 px and reads as the
  sign on the wall.

## Photography

- There is one photograph. It is a before/after frame cropped out of the clinic's own whitening
  poster, and it sits at the foot of the dental catalogue beside the prices note — the result and
  the caveat about quoting after an examination, read together.
- Seven by seven columns against five, bottom-aligned, so the caption and the note share a baseline
  under the image. The photo is `border-radius: var(--radius-card)` and nothing else: no frame, no
  shadow, no tint, no hover. The page supplies the mood; the photograph supplies the room.
- The caption states which side is which, because a before/after with no labels is a claim. In
  Arabic the sides are named in reading order — right first.
- Everything else waits. The posters are designed collateral with the headline burned in, and a
  strip of six of them would read as an Instagram dump.

## Floor rules (Hallmark, always on)

No gradient text. No glassmorphism. No emoji as icons. No generic three-card feature grid. No
invented testimonials, logos, ratings or "trusted by" rows. No stock photography. No autoplay
carousels. No fake dashboard screenshots. Content that is not known is not shown.

## Targets

- Every control is at least 44 px tall: the wordmark, the five nav links, the language switch, every
  footer row, the sixteen shade chips and every button.
- The height is padding, not an invisible overlay. At 14 px a link sits in a 20 px line box, so the
  box you can see is the box you can hit. An overlay would have been free visually and dishonest
  functionally — and on a stacked list the overlays overlap, which hands half a link's area to its
  neighbour.
- The underline under a nav link is a pseudo-element rather than a border, so it stays 6 px under
  the word when the box around it grows to 44 px. Same rule in the portal.
- Links inside running text keep their line box. "Open in Google Maps" or the phone number in a
  sentence is what WCAG's inline exception is for; padding those would wreck the paragraph.
- The footer's 4 px gap is gone and the height moved into the row: two links used to be 21 px apart,
  which is a coin toss with a thumb. The cost is real — the footer is ~110 px taller on desktop and
  ~500 px taller on a phone — and it is paid, because the phone number and WhatsApp are down there.
- The wordmark keeps its baseline pair; its 44 px comes from 8 px of padding rather than
  `min-block-size`, which would have dropped the sub-line off the "Viola" baseline.
- The portal is held to the same floor: the sign-in / register tabs, the sign-out button, the filter
  chips, the small "Cancel" buttons and the phone link beside "Book" are 44 px. The phone and
  WhatsApp in the portal's footer are 15 px because they sit in a sentence with `·` between them —
  the inline exception again.

## Lint record

`sloplint --render` over the ten marketing pages (EN + AR), final pass:

- **0 FAIL, 0 REFLEX, 5 WARN, 4 NOTE**
- `WARN F1` straight apostrophes ×2 — inside quoted reviews ("…making sure I'm completely
  comfortable…"). The text is the reviewer's; changing it would break the promise the page makes.
- `WARN 58` word budget at 1440 px: `dental.html` 92 and `aesthetic.html` 92 words on the densest
  screen, which is the treatment table meeting the doctor roster (a comparison table of
  three-to-six-word descriptions, not a paragraph). 1280×800, 1920×1080 and 375 px all pass.
- `WARN F15` three column gaps (64 / 40 / 24 px) across multi-column sections: section-level,
  component-level and inline metadata are different scales on purpose.
- `NOTE 58` on both reviews pages: 264 words on a register screen, 1,269 on the page. The register
  declares `copy: verbatim` in `public/reviews.css`, so the word-count gates read quoted evidence
  rather than marketing copy. A dated register is meant to be long; that is the page's argument.

Fix made in this pass: the one photograph sits at the foot of the dental catalogue, and its caption
was cut from 16 words to 12 so the screen it lands on stays at the 92 words recorded above. Making
the wordmark and the standalone text links 44 px targets rewrote the home page's first screen, and
the word-budget warning that used to fire there at 82 words no longer does.

Earlier fixes, still standing: reviewer badge moved to its own line (one middle dot, as Google shows it);
`letter-spacing` removed from the numbered gutter; the reviews lede cut from 16 words to 11; the
catalogue section closes with 64 px of its own air so the roster starts on a separate screen;
register CSS moved out of `styles.css` into `public/reviews.css`.

Earlier fixes, still standing: treatment rows 40 → 48 px padding, price callout 40 → 64 px from the
table, one redundant word in the contact booking line.

