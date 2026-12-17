# Viola Aesthetic & Dental Clinics

A bilingual (English / Arabic, RTL-aware) clinic platform for Viola in First Settlement 9,
New Cairo: a public treatment catalogue with live appointment booking, plus patient, doctor,
reception and admin workspaces.

- **Frontend** — one React 19 + Vite + Tailwind CSS v4 single-page app (`frontend/`) serving both
  the public site (`#top`) and the clinic portal (`#portal`).
- **API** — Node 22+, Express 4, Prisma 6, PostgreSQL on Supabase, zod, helmet, bcryptjs, jose
  (signed httpOnly cookie), libphonenumber-js.
- **Deployment** — one Vercel project: static `frontend/dist` + one serverless function
  (`api/[...path].js`) + a daily cron sweep.

Clinic facts (address, phone, WhatsApp, Instagram, Facebook, Google Maps link) live in
`frontend/src/data/clinicSeed.ts`. Copy avoids unsupported claims, prices are not published, and
treatment durations are provisional seed values that are not displayed on the public site.

## Quick start

```bash
npm install
npm --prefix frontend install
cp .env.example .env          # fill DATABASE_URL, JWT_SECRET, CRON_SECRET
npx prisma migrate deploy     # or: npx prisma migrate dev
npm run seed
npm run build                 # builds frontend/dist
npm run dev                   # API + built SPA on http://localhost:3000
```

For frontend hot reload, keep `npm run dev` running for the API and start Vite in a second
terminal:

```bash
npm run dev:web               # http://localhost:5173, proxies /api to http://localhost:3000
```

### Demo accounts

Seeded by `npm run seed`:

| Role | Email | Password |
| --- | --- | --- |
| Patient | `patient@demo.violaclinics.eg` | `ViolaPatient2026!` |
| Reception | `reception@violaclinics.eg` | `ViolaStaff2026!` |
| Admin | `admin@violaclinics.eg` | `ViolaStaff2026!` |
| Doctor | `youmna.alkhawaga@violaclinics.eg` | `ViolaStaff2026!` |

New patient registrations start with no appointments.

### Demo walkthrough

1. Open `/` — browse the treatment catalogue, search and filter by category, then follow a
   treatment into booking. Switch to `العربية` to flip the page to RTL.
2. Under **Book**, or while signed in as the demo patient, choose treatment → doctor → date →
   open slot, add a contact phone, optionally tick the visit-reminder preference, and confirm.
   The appointment gets a reference and appears in **My Appointments** in `#portal`.
3. As the patient, cancel an appointment or toggle the visit-reminder preference; both persist.
4. Sign in as reception to manage the master calendar, change statuses, reschedule into another
   open slot, and view the reminder queue.
5. Sign in as a doctor to see assigned visits and create EMR records.
6. Run the reminder sweep manually:

   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/reminders
   ```

## How booking works

Availability is derived per request, never stored:

```
clinic open hours ∩ doctor's shift − active appointments
  stepped by the treatment duration, minus a 60-minute lead time
```

- Times are stored in UTC and rendered in the clinic's day (`Africa/Cairo`). The API returns
  `localDate`, `localTime` and `endTime` so a browser in any time zone sees the clinic calendar.
- A patient can only book a doctor who performs the chosen treatment.
- Double booking is blocked twice: an in-transaction overlap check, and a PostgreSQL
  `EXCLUDE USING gist` constraint on `(doctorId, tstzrange(startsAt, endsAt))`. Two simultaneous
  requests for the same slot produce exactly one `201` and one `409`.
- Reminder preference is opt-in per appointment (checkbox off by default) and the reminder row is
  created in the same transaction as the booking. Delivery is a **dry run** until WhatsApp Cloud
  API credentials exist: the sweep marks each reminder `SENT` (dry run) or `SKIPPED` (cancelled
  appointment) and records why. Reminder records carry appointment date, time and location only —
  never clinical notes.
- Seed doctor schedules (e.g. Sat–Thu 14:30–22:30, Friday closed) and treatment durations are
  provisional demo data.

## API

All routes are JSON. Auth is a signed httpOnly cookie (`viola_session`, 7 days) with a
`sessionVersion` counter so logout invalidates every issued token. The cookie is `sameSite=lax`
by default; when `ALLOWED_ORIGINS` is set in production it becomes `sameSite=none; secure` so a
cross-origin client can send it. Leave `ALLOWED_ORIGINS` empty for the same-origin deployment.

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
| `PATCH` | `/api/appointments/:id/reminder` | owner | Turn the appointment reminder preference on/off |
| `GET` | `/api/appointments/doctor` | doctor | Appointments assigned to the signed-in doctor |
| `GET` | `/api/appointments?doctorId=&status=` | reception/admin | Master clinic calendar (`ALL` for no filter) |
| `PATCH` | `/api/appointments/:id/status` | doctor/reception/admin | Change status; doctors may only set `COMPLETED` or `NO_SHOW` on their own visits |
| `PATCH` | `/api/appointments/:id/reschedule` | reception/admin | Move to another open slot; updates pending reminders and audit log |
| `GET` | `/api/emr/patients` | doctor | Patients with a non-cancelled visit to this doctor |
| `GET` | `/api/emr/patients/:patientId` | doctor | That patient's clinical records, newest first |
| `POST` | `/api/emr` | doctor | Create a clinical record; an attached appointment is marked `COMPLETED` |
| `GET` | `/api/reminders?status=` | reception/admin | Reminder monitor with appointment and patient details |
| `POST` | `/api/cron/reminders` | `Bearer CRON_SECRET` | Run the reminder sweep now |
| `GET` | `/api/cron/reminders` | `Bearer CRON_SECRET` | Same sweep, for Vercel Cron |

Errors are uniform: `{ "error": { "message": "...", "code": "..." } }`.

## Frontend notes

- Hash routing: the public site lives at `#top` (sections `#treatments`, `#specialists`,
  `#book`, `#location`) and the portal at `#portal`.
- Fonts (Cormorant Garamond, Plus Jakarta Sans, IBM Plex Mono, Cairo) are self-hosted in
  `frontend/public/fonts/`; there are no external font requests.
- Icons, favicon, `site.webmanifest` and OG share images live in `frontend/public/`.
- Clinic photos are optimised WebP files in `frontend/src/assets/images/`; gallery captions are
  factual ("From the clinic's own posts.") and no off-policy images are bundled.
- `VITE_API_BASE_URL` is optional; when unset the SPA calls same-origin `/api`.

## Deployment (Vercel + Supabase)

1. Create a Supabase project, copy the **session pooler** connection string (port 5432,
   `sslmode=require`) into `DATABASE_URL`.
2. In Vercel, import the repo and set `DATABASE_URL`, `JWT_SECRET`, `CRON_SECRET` (optionally
   `JWT_ISSUER`, `ALLOWED_ORIGINS`). `JWT_ISSUER` defaults to `viola-clinics`.
3. Deploy. `vercel.json` installs both package trees, runs `prisma generate`, builds the frontend
   into `frontend/dist`, and serves that folder statically. Every `/api/*` call lands in the
   single function `api/[...path].js`. Vercel's router only gives that filename one path segment,
   so `vercel.json` rewrites deeper paths to it as `/api/__?__p=auth/me` and the entry restores
   the real URL before Express sees it — delete that rewrite and every nested route 404s.
4. Run `npx prisma migrate deploy` once against the production database (locally, with the
   production `DATABASE_URL`), then `npm run seed` if you want demo accounts in the deployment.
5. Vercel Cron calls `GET /api/cron/reminders` daily at 12:00 UTC with
   `Authorization: Bearer $CRON_SECRET` (Vercel adds it automatically when the variable exists).

**Hobby plan caveats:** cron runs at most once a day and may fire any time within that hour;
serverless functions are capped (30 s configured, 60 s is the Hobby ceiling); the Hobby plan is
for non-commercial use. A real clinic deployment needs Pro for frequent reminders and a WhatsApp
Business Cloud API number. Until then the sweep is a dry run by design. Supabase's free tier
pauses a project after about a week without queries, which takes the API down until resumed from
the dashboard; a clinic running this needs a paid database.

**Live demo:** `https://viola-aesthetic-and-dental-clinics.vercel.app`

## Tests

```bash
npm test
```

Vitest runs the frontend utility/unit tests (`frontend/src/utils/scheduling.test.ts`) and the API
integration suite (`tests/appointments.test.js`). The integration suite talks to the real database
in `.env` and cleans up its own users; it covers the catalogue, auth guards, slot generation,
validation, the parallel double-booking race, cancellation, and the reminder toggle.

CI does not run the suite because it needs a live Postgres. It installs both package trees, runs
`prisma validate` against a placeholder, and builds the frontend. A red check means the schema or
the build broke.

## Repository map

```
api/[...path].js         Vercel serverless entry (Express app)
server/                  env, Prisma client, auth, availability, routes
prisma/                  schema, migrations, seed
frontend/                React + Vite SPA (public site + portal), fonts, icons, OG images
tests/                   API integration tests
.github/workflows/       CI: install, prisma validate, frontend build
vercel.json              install/build/output, /api rewrite, cron
```
