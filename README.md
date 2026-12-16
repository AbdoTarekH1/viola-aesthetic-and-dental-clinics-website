# Viola Aesthetic & Dental Clinics

A working clinic platform for Viola (First Settlement, New Cairo): a bilingual marketing site,
a patient portal that books real appointments, and the Express/PostgreSQL API behind both.

Built for the CSE-4 Web Programming project proposal, phases 0–2:

| Phase | Scope | State |
| --- | --- | --- |
| 0 | Data model, migrations, seed | Done |
| 1 | Marketing site + service catalogue, EN/AR | Done |
| 2 | Accounts, booking, patient portal | Done |
| 3 | Doctor EMR, reception calendar, WhatsApp delivery | Next round |

Nothing about the clinic is invented. Hours, address, phone, doctor names and specialities come
from the clinic; treatment durations in the seed are provisional and are deliberately not shown on
marketing pages. A quote follows the examination, as the clinic itself says.

## Stack

- **API** — Node 22+, Express 4, Prisma 6, PostgreSQL on Supabase (session pooler), zod, helmet,
  bcryptjs, jose (signed httpOnly cookie), libphonenumber-js.
- **Marketing site** — hand-written HTML, CSS and one small script. No framework, no build step.
- **Patient portal** — React 18 + Vite, React Router, no UI kit. Built into `public/app/`.
- **Deployment** — one Vercel project: static `public/` + one serverless function (`api/[...path].js`).

## Quick start

```bash
npm install
npm --prefix portal install
cp .env.example .env          # fill DATABASE_URL, JWT_SECRET, CRON_SECRET
npx prisma migrate deploy      # or: npx prisma migrate dev
npm run seed
npm run dev                    # API + marketing site on http://localhost:3000
```

The portal is built into `public/app/`, so `npm run dev` is enough to use it at
`http://localhost:3000/app/`. If that folder is missing (a fresh clone — the build is not tracked),
run `npm run build:portal` once. To work on the portal with hot reload:

```bash
npm run dev:portal             # Vite on :5173, proxies /api and /assets to :3000
```

The marketing site is available at `/` and `/ar/`. Every page reads its language from
`<html lang>`, so the Arabic edition is a sibling folder (`public/ar/`), not a runtime translation.

### Demo accounts

Seeded by `npm run seed`:

| Role | Email | Password |
| --- | --- | --- |
| Patient | `patient@demo.violaclinics.eg` | `ViolaPatient2026!` |
| Reception | `reception@violaclinics.eg` | `ViolaStaff2026!` |
| Admin | `admin@violaclinics.eg` | `ViolaStaff2026!` |

Reception and admin accounts can log in but their screens are phase 3. The patient account has
sample appointments; new registrations start empty.

### Demo walkthrough (about four minutes)

1. Open `/` — click any tab on the shade rail; the card, group and note change. Switch to
   `العربية` and the page flips to RTL with Amiri and Arabic shade notes.
2. Open `/app/`, sign in as the demo patient. **Book**: treatment → doctor → day and time →
   confirm. The reference (e.g. `VC-4EC536EC`) and the appointment appear under **My appointments**.
3. On that appointment: toggle the WhatsApp reminder, then cancel it. Both persist across a
   reload; the cancelled card dims and the pending reminder is skipped.
4. Show the sweep: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/reminders`.
5. Double booking: `npm test` — the race test prints one `201` and one `409` for the same slot.

## How booking works

Availability is derived per request, never stored:

```
clinic open hours ∩ doctor's shift − active appointments
  stepped by the treatment duration, minus a 60-minute lead time
```

- Times are stored in UTC and rendered in the clinic's day (`Africa/Cairo`). The API also returns
  `localDate`, `localTime` and `endTime` so a browser in any time zone shows the clinic's calendar.
- Friday is closed; the seed shifts are Sat–Thu 14:30–22:30.
- A patient can only book a doctor who performs the chosen treatment.
- Double booking is blocked twice: an in-transaction overlap check, and a PostgreSQL
  `EXCLUDE USING gist` constraint on `(doctorId, tstzrange(startsAt, endsAt))`. Two simultaneous
  requests for the same slot produce exactly one `201` and one `409` — covered by a test.
- WhatsApp reminders are opt-in per appointment and created in the same transaction as the
  booking. Delivery is a dry run until WhatsApp Cloud API credentials exist; the sweep marks each
  reminder `SENT` (dry-run) or `SKIPPED` (appointment cancelled) and records why.

## API

All routes are JSON. Auth is a signed httpOnly cookie (`viola_session`, 7 days), with a
`sessionVersion` counter so logout invalidates every issued token. The cookie is `sameSite=lax`
by default; when `ALLOWED_ORIGINS` is set in production it becomes `sameSite=none; secure` so a
cross-origin portal can send it. `ALLOWED_ORIGINS` is a comma-separated allowlist of browser
origins; leave it empty for the same-origin deployment.

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | — | Liveness + database round-trip |
| `POST` | `/api/auth/register` | — | Create a patient account |
| `POST` | `/api/auth/login` | — | Start a session |
| `POST` | `/api/auth/logout` | — | End the session everywhere |
| `GET` | `/api/auth/me` | cookie | Current user |
| `GET` | `/api/services?category=&q=` | — | Catalogue (`DENTAL`, `ORTHODONTICS`, `AESTHETICS`) |
| `GET` | `/api/doctors?serviceId=` | — | Doctors, filtered to those who perform a treatment |
| `GET` | `/api/clinic-hours` | — | Weekly hours in clinic time |
| `GET` | `/api/appointments/availability?doctorId=&serviceId=&date=` | — | Open slots for one day |
| `POST` | `/api/appointments` | patient | Book a slot (`201`, `409` if just taken) |
| `GET` | `/api/appointments/mine` | patient | Own appointments, newest first |
| `PATCH` | `/api/appointments/:id/cancel` | owner/staff | Cancel; skips pending reminders |
| `PATCH` | `/api/appointments/:id/reminder` | owner | Turn the WhatsApp reminder on/off |
| `GET` | `/api/appointments/doctor` | doctor | Appointments assigned to the signed-in doctor |
| `GET` | `/api/appointments?doctorId=&status=` | reception/admin | Master clinic calendar (`ALL` for no filter) |
| `PATCH` | `/api/appointments/:id/status` | doctor/reception/admin | Change status; doctors may only set `COMPLETED` or `NO_SHOW` on their own visits |
| `PATCH` | `/api/appointments/:id/reschedule` | reception/admin | Move to another open slot; updates pending reminders and audit log |
| `GET` | `/api/emr/patients` | doctor | Patients with a non-cancelled visit to this doctor |
| `GET` | `/api/emr/patients/:patientId` | doctor | That patient's clinical records, newest first |
| `POST` | `/api/emr` | doctor | Create a clinical record; an attached appointment is marked `COMPLETED` |
| `GET` | `/api/reminders?status=` | reception/admin | Reminder monitor with appointment and patient details |
| `POST` | `/api/cron/reminders` | `Bearer CRON_SECRET` | Run the reminder sweep now (demo button) |
| `GET` | `/api/cron/reminders` | `Bearer CRON_SECRET` | Same sweep, for Vercel Cron |

Errors are uniform: `{ "error": { "message": "...", "code": "..." } }`.

## Marketing site

Five pages, twice:

| EN | AR | Content |
| --- | --- | --- |
| `index.html` | `ar/index.html` | Hero, shade-guide interaction, treatments, doctors, reviews, visit |
| `dental.html` | `ar/dental.html` | Dental and orthodontic treatments |
| `aesthetic.html` | `ar/aesthetic.html` | Aesthetic treatments |
| `reviews.html` | `ar/reviews.html` | Thirty Google reviews in a dated register |
| `contact.html` | `ar/contact.html` | Address, map, phone, WhatsApp, hours |

- Arabic pages set `lang="ar" dir="rtl"` and load Amiri for display type; Latin treatment names keep
  `dir="ltr"` so the mirrored rows stay readable.
- Fonts are self-hosted in `public/assets/fonts/` (Bodoni Moda, Rubik, Amiri), so the site renders
  correctly offline and without a third-party font request.
- Booking is WhatsApp or a phone call — the marketing pages do not pretend to hold a live
  calendar. The portal is the real booking path.
- `public/site.js` is the only marketing script: it renders the interactive VITA shade guide and
  the current opening status. CSP is `script-src 'self'`; there is no inline script anywhere.

## Data model

`prisma/schema.prisma` — users (patient/reception/doctor/admin), doctor profiles and weekly
shifts, treatments with category and duration, clinic hours, appointments with a generated
reference, reminders, and an audit log. The overlap constraint is a raw-SQL migration
(`prisma/migrations/*_appointment_no_overlap`).

Re-run `npm run seed` is destructive for catalogue rows and demo accounts; it is meant for a
fresh database, not for production data.

## Deployment (Vercel + Supabase)

1. Create a Supabase project, copy the **session pooler** connection string (port 5432,
   `sslmode=require`) into `DATABASE_URL`.
2. In Vercel, import the repo and set the same environment variables plus `JWT_SECRET` and
   `CRON_SECRET` (any 32+ byte random string). `JWT_ISSUER` defaults to `viola-clinics`.
3. Deploy. `vercel.json` installs the portal, runs `prisma generate`, builds the portal into
   `public/app/`, and serves `public/` statically. Every `/api/*` call lands in the single function
   `api/[...path].js`. Vercel's router only gives that filename one path segment, so `vercel.json`
   rewrites deeper paths to it as `/api/__?__p=auth/me` and the entry restores the real URL before
   Express sees it - delete that rewrite and every nested route 404s.
4. Run `npx prisma migrate deploy` once against the production database (locally, with the
   production `DATABASE_URL`), then `npm run seed` if you want demo accounts in the deployed demo.
5. Vercel Cron calls `GET /api/cron/reminders` daily at 12:00 UTC with
   `Authorization: Bearer $CRON_SECRET` (Vercel adds it automatically when the variable exists).

**Hobby plan caveats, for the record:** cron runs at most once a day and may fire any time within
that hour; serverless functions are capped (30 s is configured, 60 s is the Hobby ceiling), and the
Hobby plan is for non-commercial use. A real clinic deployment needs Pro for frequent reminders and
a WhatsApp Business Cloud API number. Until then the sweep is a dry run by design.

**Live demo:** `https://viola-aesthetic-and-dental-clinics.vercel.app` - static pages plus the same
Express app behind one serverless function. Supabase's free tier pauses a project after about a week
without queries, which takes the API down until it is resumed from the dashboard; a clinic running
this needs a paid database.

**The share-card URL:** `og:image` and `og:url` are absolute and point at
`https://viola-aesthetic-and-dental-clinics.vercel.app`, the host the project serves from — checked
against the live deployment, not assumed. It appears in ten heads and in this line; attaching a
custom domain means one find-and-replace.

## Tests

```bash
npm test
```

`tests/appointments.test.js` runs against the real database (Supabase) and cleans up its own
users. It covers the catalogue, auth guards, slot generation, validation, the parallel
double-booking race, cancellation, and the reminder toggle.

CI does not run the suite: the tests need a live Postgres, and the runner has none. It installs both
package trees, runs `prisma validate` against the placeholder in the workflow, and builds the
portal. A red check means the schema or the build broke, not the clinic.

## Known placeholders

- **Photography** — the site is type-led; no stock photos. There is one image: a before/after
  whitening frame cropped out of the clinic's own poster, at the foot of the dental catalogue. The
  seven frames the site is designed around, what each must show and where it lands are in
  `docs/photos.md`.
- **Logo** — there is no vector original. What ships is derived from the clinic's own 747 px violet
  lockup by `scripts/build-assets.mjs`: a cropped monogram for the icons and a 224 px tile for the
  footer and visit blocks. Nothing is traced or redrawn. See `docs/assets.md`.
- **Treatment durations** — provisional seed values; the portal shows them as `{{n}} min`, the
  marketing site shows none.
- **Doctor names** — `Dr. Logyen Al Khawaga` is the clinic's spelling, confirmed; reviewers write
  Logayn, Logine and لجين, and the page keeps their spelling inside the quote with a note. Dr. Lama
  carries no surname: the clinic uses the first name alone.
- **Reviews** — all 31 Google reviews that carry text are used. Thirty are published on
  `reviews.html`, grouped dental / aesthetic / the clinic and dated newest first, with the single
  one-star review kept in its own closing section; the one left out is the clinic's own doctor's.
  Fourteen reviews were posted with no words at all and cannot be quoted. Text is never translated,
  shortened or tidied, and the reviewer name and badge are as Google shows them. No average rating
  is printed, because a stored number would go stale. Details in `docs/reviews.md`.
- **Prices** — none published; the site states that a quote follows the examination.

## Deviations from the proposal

- Reminders use **Vercel Cron** instead of `node-cron` in a long-running process, because the
  deployment target is serverless. The sweep endpoint is also callable manually, which is how the
  demo shows it working.
- Sessions use a signed JWT cookie with a `sessionVersion` column instead of a session table —
  fewer round-trips per request on serverless and instant global logout.
- The portal i18n is a small in-house provider (dictionary + `dir` switch) rather than
  react-i18next, keeping the portal dependency list to React, React DOM and React Router.

## Repository map

```
api/[...path].js         Vercel serverless entry (Express app)
server/                  env, Prisma client, auth, availability, routes
prisma/                  schema, migrations, seed
public/                  marketing site (EN + ar/), assets, portal build (app/)
portal/                  React + Vite patient portal source
data/reviews.json        the 30 published reviews, verbatim from the Google export
tests/                   API integration tests
scripts/                 build-assets.mjs, build-og.mjs, build-reviews.mjs
docs/                    asset pipeline, photo brief, review provenance
.hallmark/               design decisions and lint record
.github/workflows/       CI: install, `prisma validate`, portal build
```
