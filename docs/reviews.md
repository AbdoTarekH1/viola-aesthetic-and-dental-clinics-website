# Reviews: where they come from and how they are published

The reviews page is the one place on the site where the clinic does not write the words. That
makes it the page most likely to drift into marketing, so the whole pipeline is fixed: one data
file, one generator, no hand-typed quotes.

## Source

Everything comes from the clinic's public Google Maps listing:

<https://www.google.com/maps/place/Viola_clinic/@30.0451812,31.4673419,17z/data=!4m6!3m5!1s0x1458238530c932f9:0xfde60cd7c98c0ef3!8m2!3d30.0451812!4d31.4673419>

- **Captured** 9 December 2026, exported with ExportComments.com as `google-reviews.xlsx`.
- **45 reviews** on the listing at that moment; **31 carry text**; **14 were posted with no words**
  and cannot be quoted.
- Ratings across the 45: 42 × 5★, 2 × 4★, 1 × 1★.
- Dates run 22 June 2022 → 28 November 2026.
- No aggregate average is published anywhere on the site. A number kept in the repo would be wrong
  within a week; the live figure sits on the listing, and the page links to it.

## What is published

30 of the 31 written reviews. The one left out is a doctor at the clinic recommending it, which is
not a patient account. Nothing else is filtered — not the 4★, not the 1★, not the long ones, not
the ones that misspell a doctor's name.

| Group | Rows | What puts a review there |
| --- | --- | --- |
| Dental | 6 | The text names a dentist or a dental treatment |
| Aesthetic | 13 | The text names skin, injectables, laser or an aesthetic doctor |
| The clinic | 10 | The text praises the place, the staff or the prices, no branch |
| One that isn't five stars | 1 | The single 1★ review, in its own closing section |

Grouping follows what each review actually says, so generic praise is not pushed into a branch it
does not mention. Within each group rows run newest first, and both language editions use the same
order and the same numbering (01–30).

## Rules the page keeps

1. **Verbatim.** Text is stored exactly as Google returned it. No paraphrasing, no trimming, no
   fixing of spelling, punctuation or spacing — including `best of the best;professional`.
2. **Own language.** 15 reviews are Arabic and 15 English. Each is shown in the language it was
   written in, with `lang` and `dir` set per review, on both the English and the Arabic page.
   Nothing is machine-translated.
3. **Own identity.** Reviewer name and Google badge ("Local Guide · 257 reviews") appear as
   displayed on the listing. Reviewer profile photos are not reproduced.
4. **Nothing hidden.** Long reviews are set as prose at a smaller size, never collapsed or
   truncated. Paragraph breaks from the original are kept as separate paragraphs.
5. **No curation of mood.** The 1★ is published in full, on its own, after the 30 — not buried, not
   softened, not balanced by an extra 5★ beside it.

The page states these rules in a four-step legend under the register, and the footer of every page
says reviews are reproduced verbatim from Google Maps.

## Files

| Path | Role |
| --- | --- |
| `data/reviews.json` | The 30 published reviews, verbatim, plus source URL, capture date and counts |
| `scripts/build-reviews.mjs` | Renders the register and the home-page pair into the HTML |
| `public/reviews.html`, `public/ar/reviews.html` | Pages; generated markup sits between `<!-- reviews:*:start -->` and `<!-- reviews:*:end -->` |
| `public/index.html`, `public/ar/index.html` | Home quotes, between `<!-- home-quotes:start/end -->` |

## Regenerating

```
node scripts/build-reviews.mjs
```

The script reads `data/reviews.json`, rewrites the marked blocks in the four pages, and prints the
entry count for each. It is idempotent: running it twice changes nothing. It throws rather than
render a page whose numbering or markers are wrong.

**Never type a review into HTML.** If a review is added, remove it, or a detail is corrected:

1. Edit `data/reviews.json` — that file is the only source.
2. Run the generator.
3. Check the page, then commit both.

## Shape of a row

```json
{
  "author": "Adam A. Elsayigh",
  "badge": "Local Guide · 20 reviews",
  "date": "2026-06-01",
  "rating": 1,
  "lang": "en",
  "branch": "one-star",
  "tag": "Dr. Omar",
  "text": "…"
}
```

`branch` is one of `dental`, `aesthetic`, `clinic`, `one-star`. `tag` is the doctor or subject the
reviewer named, as they spelled it; it is `null` when they named nobody. `badge` is `null` when
Google shows no badge.

## Settled questions

- **"Logyen" is correct.** The clinic confirmed the spelling of Dr. Logyen Al Khawaga, so the site
  copy stands. Reviewers write Logayn, Logine and لجين; those stay exactly as they typed them,
  because the page reproduces reviews verbatim. The note under the legend — *"Doctor names inside
  the quotes appear as the reviewer spelled them… The clinic writes Logyen."* — is what reconciles
  the two, and it now reads as a correction rather than an open question.
- **Dr. Lama carries no surname.** The build's existing form is right: reviews naming her are
  published as written and the doctor entry is `Dr. Lama`. Her appointment lengths remain
  provisional demo data, like every other duration in the seed.

## Deciding not to do things

- **No "as seen on Instagram" quotes.** Earlier drafts mixed Instagram testimonials in. They are
  unverifiable by a reader and carry no rating, so the page now uses Google Maps only.
- **No average, no count badge, no "4.9★ from 45 reviews" seal.** All three go stale and all three
  invite the reader to stop reading the evidence.
- **No reviewer photos.** Faces on a marketing page imply consent the clinic cannot evidence.
