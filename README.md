# Study House — Production

A complete Learning Management System for medical & BS students, with three
portals: **Student**, **Teacher** and **Admin**.

- **Stack:** Next.js 15 (App Router) + PostgreSQL (`pg`) + bcrypt password hashing
- **Auth:** Gmail registration with 6-digit OTP (10-min expiry, 60s resend cooldown,
  max 5 attempts), forgot/reset password via the same OTP flow, HTTP-only sessions.
- **Enrollment:** students request Semester 1 or 2; admin approves/rejects; courses,
  materials, quizzes and WhatsApp links unlock only after approval.
- **Semesters (seeded):** Semester 1 — Anatomy, Physiology, Biochemistry, English,
  Computer, Pakistan Studies. Semester 2 — Anatomy, Physiology, Biochemistry,
  English, Fehm-ul-Quran, Islamiat.
- **Quizzes:** timed MCQs, auto-submit on timeout, instant auto-marking + answer review.
- **AI Tutor:** live Google Gemini answers when `GEMINI_API_KEY` is set; otherwise a
  built-in study bank (labelled as such — never pretends a live model answered).
- **Extras:** mind maps, private student notes, announcements, notifications,
  WhatsApp group links per semester, file/link material uploads.

## Quick start (local)

```bash
cp .env.example .env        # set DATABASE_URL to a local Postgres
npm install
npm run db:init             # creates schema + seeds 2 semesters / 12 subjects
npm run build
npm start                   # http://localhost:3000
```

First visit asks you to create the **first admin account** (only when no users
exist). The database starts empty — no fake student/teacher records are seeded.

## Deploy on Railway (free tier)

See **[DEPLOY.md](DEPLOY.md)** — it covers the Railway Postgres service,
environment variables, and the Gmail App Password setup for real email OTP.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (Railway sets this automatically) |
| `SMTP_HOST` / `SMTP_PORT` | No | Gmail SMTP (defaults `smtp.gmail.com` / `587`) |
| `SMTP_USER` / `SMTP_PASS` | No | Gmail address + **App Password** (not your login password) |
| `SMTP_FROM` | No | Display sender (defaults to `SMTP_USER`) |
| `GEMINI_API_KEY` | No | Google Gemini key for live AI Tutor answers |

**OTP email honesty:** if `SMTP_USER`/`SMTP_PASS` are not set, no email is sent.
The 6-digit code is shown on screen with a clear notice: *"No mail server
connected — OTP is shown here for testing; set SMTP env vars for real email
delivery."* The app never claims an email was sent when it was not.

## Project layout

```
src/app/            Next.js pages + API routes (one route per resource)
src/app/api/        auth, setup, semesters, enrollments, materials, quizzes,
                    attempts, announcements, whatsapp, teachers, students,
                    admin, mindmaps, notes, ai-tutor, progress, notifications
src/lib/            db (pg pool), auth (sessions), otp, mail (Nodemailer),
                    ai (Gemini + study bank)
src/components/     App.tsx — the full portal UI (auth + 3 dashboards)
db/schema.sql       PostgreSQL schema (all entities)
scripts/            init-db.mjs (schema + seed), start.js (Railway boot)
```

## Install as a phone app (iPhone & Android — free, no App Store needed)

Study House is a PWA (installable web app). It runs on iPhone and Android from the same public link — no App Store / Play Store account needed:

- **iPhone (Safari):** open the public link → Share button → "Add to Home Screen" → the Study House icon appears on the home screen and opens full-screen like an app.
- **Android (Chrome):** open the public link → menu (⋮) → "Install app" / "Add to Home screen" → the Study House icon appears in the app drawer.

A native App Store / Play Store app is a separate step: it needs a paid Apple Developer account ($99/year) or Google Play account ($25 one-time), plus a native wrapper build — ask if you want that later.
