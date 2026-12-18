# Viola Aesthetic & Dental Clinics

A bilingual (English and Arabic) clinic website and management platform for Viola Aesthetic & Dental Clinics in First Settlement 9, New Cairo. The project combines a public treatment catalogue and appointment-booking experience with role-based workspaces for patients, doctors, reception staff, and administrators.

**Live application:** [https://viola-aesthetic-and-dental-clinics-559mnk7j2.vercel.app/  ](https://viola-aesthetic-and-dental-clinics.vercel.app/)
**Repository:** https://github.com/AbdoTarekH1/viola-dental-branding-website

> This is a demonstration project. Seeded schedules, treatment durations, demo accounts, and sample clinical data are for testing. Do not use the demo deployment or demo credentials for real patient information.

## Features

### Public website
- Bilingual English/Arabic interface with right-to-left (RTL) layout support.
- Treatment catalogue grouped into dental, orthodontics, and aesthetics.
- Search and category filtering.
- Doctor and treatment information.
- Appointment booking flow with doctor, treatment, date, and available time-slot selection.
- Clinic contact and location information.

### Patient workspace
- Register and sign in.
- View personal appointments and booking references.
- Cancel eligible appointments.
- Enable or disable the optional visit-reminder preference for an appointment.

### Reception workspace
- View and filter the clinic appointment calendar.
- Confirm, complete, cancel, or mark eligible appointments as no-show.
- Reschedule active appointments into available slots.
- View the reminder queue.

### Doctor workspace and clinical records
- View appointments assigned to the signed-in doctor.
- Access patient records only where the doctor has an eligible appointment relationship.
- Create clinical records for an appointment only after that appointment is marked **COMPLETED**.
- Clinical-record endpoints are doctor-only; reception and admin roles do not have access to them.

### Administration
- Admin access to the clinic appointment-management workspace.
- Role-based authorization is enforced by the API, not only by frontend navigation.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4 |
| Backend | Node.js 22+, Express 4 |
| Database | PostgreSQL, Supabase in the hosted deployment |
| Data access | Prisma 6 |
| Validation | Zod |
| Authentication | bcryptjs password hashing, signed HTTP-only session cookie, jose |
| Security | Helmet, role-based route authorization, validated request payloads |
| Testing | Vitest, Supertest, PostgreSQL 16 in GitHub Actions |
| Hosting | Vercel serverless function + static frontend |

## Demo accounts

The following accounts are created by the Prisma seed script. The hosted demo database must have been seeded for these credentials to work.

**Patient**

| Role | Email | Password |
| --- | --- | --- |
| Patient | `patient@demo.violaclinics.eg` | `ViolaPatient2026!` |

**Clinic staff**

All seeded staff accounts use the password `ViolaStaff2026!`.

| Role | Email |
| --- | --- |
| Reception | `reception@violaclinics.eg` |
| Admin | `admin@violaclinics.eg` |
| Doctor — Khaled Mourad | `khaled.mourad@violaclinics.eg` |
| Doctor — Omar Galal | `omar.galal@violaclinics.eg` |
| Doctor — Lama | `lama@violaclinics.eg` |
| Doctor — Alaa Al Khawaga | `alaa.alkhawaga@violaclinics.eg` |
| Doctor — Youmna Al Khawaga | `youmna.alkhawaga@violaclinics.eg` |
| Doctor — Logyen Al Khawaga | `logyen.alkhawaga@violaclinics.eg` |

New patient registrations start without appointments. Seeded demo accounts and passwords are public demonstration credentials; never reuse them in a real deployment.

## Demo walkthrough

1. Open the live application and explore the treatment catalogue. Switch between English and Arabic to check the RTL experience.
2. Sign in as the demo patient. Book a future available slot, then open the patient workspace to view the appointment and its reference.
3. Sign in as reception. Find the appointment, confirm it, and test the permitted status changes or rescheduling.
4. Sign in as the assigned doctor. View assigned appointments. Mark an eligible confirmed visit as completed before creating a clinical record.
5. Sign in as admin and review the administrative appointment workspace.
6. If reminder consent is enabled, inspect the reminder queue. Reminder delivery is currently dry-run only; no WhatsApp message is sent.

## Project structure

```text
api/
  [...path].js          Vercel serverless entry point
server/
  app.js                Express application
  dev.js                Local development server
  env.js                Environment configuration
  lib/                  Prisma, auth, availability, time, phone and HTTP helpers
  middleware/           Authentication and authorization middleware
  routes/               Auth, services, doctors, appointments, EMR, reminders and cron
prisma/
  schema.prisma         Database schema
  migrations/           Versioned PostgreSQL migrations
  seed.js               Clinic reference data and demo accounts
frontend/
  src/                  React application, pages, components and utilities
  public/               Static assets and self-hosted fonts
tests/
  appointments.test.js  Appointment and reminder integration tests
  emr.test.js           Clinical-record authorization tests
.github/workflows/
  ci.yml                PostgreSQL-backed GitHub Actions pipeline
vercel.json             Vercel build, routing and cron configuration
```

## Run locally

### Requirements

- Node.js 22 or later.
- npm.
- PostgreSQL database (local PostgreSQL or a separate development Supabase project).

### Install dependencies

From the repository root:

```bash
npm ci
npm ci --prefix frontend
```

### Configure environment

Create a root `.env` file based on `.env.example` and set values for your own development database and secrets:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
JWT_SECRET="replace-with-a-long-random-development-secret"
JWT_ISSUER="viola-clinics"
CRON_SECRET="replace-with-a-long-random-cron-secret"
NODE_ENV="development"
PORT=3000
ALLOWED_ORIGINS=""
```

Use a dedicated development database. Do not put production database credentials in a local `.env` file, commit secrets, or use the public demo credentials for real users. The `.env` file is git-ignored.

### Apply migrations and seed

```bash
npx prisma migrate deploy
npm run seed
```

The seed script creates clinic hours, treatments, doctor profiles and schedules, plus the demo patient, reception, admin and doctor accounts. It uses upserts for the seeded records.

### Start the application

```bash
npm run dev
```

The API and built frontend are served at http://localhost:3000.

For frontend hot reload, run the API in one terminal:

```bash
npm run dev
```

Then start Vite in a second terminal:

```bash
npm run dev:web
```

Vite runs at http://localhost:5173 and proxies API requests to the local backend.

### Useful scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local API and application server |
| `npm run dev:web` | Start the Vite development server |
| `npm run build` | Type-check and build the frontend |
| `npm test` | Run the Vitest test suite |
| `npm run seed` | Seed clinic reference data and demo accounts |
| `npx prisma migrate deploy` | Apply committed migrations |
| `npx prisma migrate dev` | Create/apply migrations during development |
| `npx prisma generate` | Generate the Prisma client |

## Booking and scheduling

Appointment availability is calculated by the API for each request. It is based on clinic opening hours and the selected doctor's schedule, minus active appointments, using the treatment's configured duration and a 60-minute booking lead time.

- The clinic timezone is `Africa/Cairo`.
- Times are stored in UTC and formatted for the clinic's local calendar.
- Patients can only select doctors assigned to the chosen treatment.
- Booking checks availability before creation and uses a PostgreSQL exclusion constraint to prevent overlapping appointments under concurrent requests.
- A successful booking receives a reference such as `VC-XXXXXXXX` and starts with status `PENDING`.
- The allowed status flow is `PENDING → CONFIRMED → COMPLETED`, with cancellation available from active states and `NO_SHOW` available from `CONFIRMED`. Terminal states cannot be reopened through the status endpoint.
- Only pending or confirmed appointments can be rescheduled.

Seeded clinic hours are Saturday–Thursday, 14:30–22:30, with Friday closed. Doctor schedules and treatment durations are sample configuration and should be confirmed with the clinic before any real operational use.

## Reminder behavior

Reminders are opt-in per appointment. When a patient enables the preference, the API creates a pending reminder scheduled 24 hours before the appointment. Disabling consent or moving an appointment into a terminal status skips pending reminders. The cron sweep also skips reminders whose appointments are no longer active or have already started.

**WhatsApp delivery has not been implemented.** The reminder sweep is deliberately dry-run only:
- Eligible reminders are counted as simulated.
- No WhatsApp message is sent.
- Eligible reminders remain `PENDING`; the sweep does not mark them `SENT`.
- Ineligible reminders are marked `SKIPPED` with a reason.

The Vercel Cron configuration invokes `GET /api/cron/reminders` daily at 12:00 UTC. The endpoint requires the `CRON_SECRET` bearer token. A real messaging integration will need a WhatsApp Business Cloud API implementation, secure credentials, and delivery/retry handling.

## Clinical-record rules

- EMR routes require the `DOCTOR` role.
- A doctor must have an appointment relationship with the patient to access that patient's records.
- A clinical record can be attached to an appointment only when the appointment belongs to that doctor and patient and its status is `COMPLETED`.
- Cancelled and no-show appointments are rejected. Pending and confirmed appointments are not yet eligible.
- Creating a clinical record does not automatically complete an appointment; the appointment status must already be completed.
- Clinical records contain sensitive information. Use synthetic data only in this demonstration environment.

## API overview

All API endpoints return JSON. Authentication uses a signed HTTP-only `viola_session` cookie with a seven-day lifetime. A session-version check supports invalidating existing sessions on logout.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check and database round-trip |
| POST | `/api/auth/register` | Public | Register a patient |
| POST | `/api/auth/login` | Public | Start a session |
| POST | `/api/auth/logout` | Signed-in user | End the session |
| GET | `/api/auth/me` | Signed-in user | Get the current user |
| GET | `/api/services` | Public | List/filter treatments |
| GET | `/api/doctors` | Public | List doctors, optionally filtered by treatment |
| GET | `/api/clinic-hours` | Public | Get clinic opening hours |
| GET | `/api/appointments/availability` | Public | Get available slots |
| POST | `/api/appointments` | Patient | Book an appointment |
| GET | `/api/appointments/mine` | Patient | List the patient's appointments |
| PATCH | `/api/appointments/:id/cancel` | Owner or staff | Cancel an active appointment |
| PATCH | `/api/appointments/:id/reminder` | Appointment owner | Update reminder consent |
| GET | `/api/appointments/doctor` | Doctor | List the doctor's assigned appointments |
| GET | `/api/appointments` | Reception or admin | List/filter the clinic calendar |
| PATCH | `/api/appointments/:id/status` | Doctor, reception or admin | Apply an allowed status transition |
| PATCH | `/api/appointments/:id/reschedule` | Reception or admin | Reschedule an active appointment |
| GET | `/api/emr/patients` | Doctor | List patients linked to the doctor |
| GET | `/api/emr/patients/:patientId` | Doctor | Read an authorized patient's clinical records |
| POST | `/api/emr` | Doctor | Create a record for an eligible completed appointment |
| GET | `/api/reminders` | Reception or admin | View/filter reminder records |
| GET/POST | `/api/cron/reminders` | Cron secret | Run the dry-run reminder sweep |

Availability expects `doctorId`, `serviceId`, and `date` query parameters. Appointment and EMR request bodies are validated by the API. Errors use a consistent shape:

```json
{
  "error": {
    "message": "Description of the error",
    "code": "ERROR_CODE"
  }
}
```

## Deployment

The application is deployed as one Vercel project:
- The frontend is built into `frontend/dist` and served as static assets.
- `api/[...path].js` is the Express serverless entry point.
- `vercel.json` configures the build, API rewrite, function duration, and daily cron schedule.
- PostgreSQL is hosted separately (Supabase in the current deployment).

Configure these environment variables in Vercel:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Session signing secret |
| `CRON_SECRET` | For cron | Protect the reminder endpoint |
| `JWT_ISSUER` | No | Token issuer; defaults to `viola-clinics` |
| `ALLOWED_ORIGINS` | No | Comma-separated allowed origins when cross-origin access is required |

Keep the production database URL scoped to the Production environment. Do not expose production database credentials to Preview deployments. Use a separate staging database if Preview deployments need working database-backed API routes.

For a new deployment, provision the database, configure environment variables, deploy the application, apply Prisma migrations to the target database, and seed only if demo/reference data is wanted. Never run the seed script against a live clinic database without reviewing its effects first.

## Tests and continuous integration

Run the full suite with:

```bash
npm test
```

The integration tests require a reachable PostgreSQL database configured through `DATABASE_URL`, plus test JWT and cron secrets. Do not run them against production data.

GitHub Actions runs on pushes to `main` and pull requests. The workflow:
1. Starts an isolated PostgreSQL 16 service.
2. Installs root and frontend dependencies.
3. Validates the Prisma schema.
4. Applies database migrations and seeds the CI database.
5. Runs the frontend scheduling tests and API integration tests.
6. Builds the frontend.

The hardening suite covers appointment status transitions, rescheduling restrictions, reminder consent validation and dry-run behavior, as well as EMR authorization and completed-appointment requirements. The CI workflow uses its own ephemeral database and test-only secrets; it does not connect to the production Supabase database.

## Security and production-readiness notes

- Never commit `.env` files, database credentials, signing secrets, or real patient data.
- Use unique, high-entropy secrets in every environment.
- Keep production database credentials in the Vercel Production environment only.
- Demo passwords are intentionally public and must not be used for real accounts.
- Reminder delivery is not live; the cron endpoint only performs a dry run.
- Seeded doctor schedules and treatment durations are sample values pending operational confirmation.
- Before real clinical use, complete a separate security, privacy, legal, backup/recovery, monitoring, and operational review appropriate to the clinic and applicable regulations.

## License

No license is currently specified in this repository. Contact the repository owner before reusing or redistributing the project.
