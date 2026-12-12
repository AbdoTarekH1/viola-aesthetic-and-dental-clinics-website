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
- Reviews are quoted verbatim and linked to their source. There are three, not a wall of five-star
  cards.

## Floor rules (Hallmark, always on)

No gradient text. No glassmorphism. No emoji as icons. No generic three-card feature grid. No
invented testimonials, logos, ratings or "trusted by" rows. No stock photography. No autoplay
carousels. No fake dashboard screenshots. Content that is not known is not shown.

## Lint record

`sloplint --render` over the ten marketing pages (EN + AR), final pass:

- **0 FAIL, 0 REFLEX, 2 WARN**
- `WARN 58` word budget at 1440 px: `dental.html` 85 words, `aesthetic.html` 94 words on the
  densest screen. That screen is where the treatment table, the price callout and the doctor
  roster meet — a comparison table of three-to-six-word descriptions and a three-column roster,
  not a paragraph. 1280×800, 1920×1080 and 375 px all pass. Accepted rather than inflating
  whitespace further; closing 94 would mean cutting doctor descriptions for the metric.
- Fixes made against earlier warnings: treatment rows 40 → 48 px padding, price callout 40 → 64 px
  from the table, band 136 → 176 px from the section above, one redundant word in the contact
  booking line.

