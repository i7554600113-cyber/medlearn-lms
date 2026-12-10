# Deploy MedLearn LMS on Railway (free tier)

Railway-only deployment (as requested). No code or credentials are in this repo —
everything secret goes in as Railway environment variables.

## 1. Create the Railway project

1. Go to https://railway.app and sign in (use the **same Google/GitHub account**
   you want the project under — a free Railway account includes a trial credit
   and a free Postgres service).
2. **New Project → Deploy from GitHub repo** → choose **`medlearn-lms`**
   (https://github.com/i7554600113-cyber/medlearn-lms).
3. Railway detects the Node app and builds it (`npm run build`).

## 2. Add PostgreSQL

1. In the project, **+ New → Database → Add PostgreSQL**.
2. Railway automatically creates a `DATABASE_URL` variable and links it to the
   web service. No manual value needed.
3. On first boot the app runs `scripts/start.js`, which applies `db/schema.sql`
   and seeds **Semester 1 + Semester 2 (12 subjects)**. The database starts
   empty otherwise — no fake student/teacher records.

## 3. Get the public URL

1. Select the web service → **Settings → Networking → Generate Domain**.
2. Open the generated `https://<name>.up.railway.app` URL. First visit asks you
   to **create the first admin account**. Then register students, approve
   enrollments, add teachers, etc.

## 4. Real email OTP — Gmail App Password (free)

Without this step, OTP codes are shown on screen with an honest
"no mail server connected" notice. To send real emails:

1. **Google Account → Security → 2-Step Verification → turn ON**
   (an App Password cannot be created without 2-Step Verification).
2. **Google Account → Security → App passwords** (search "App passwords" if
   hidden) → create one, app name e.g. `MedLearn LMS` → Google shows a
   **16-character password**. Copy it now — it is shown only once.
   **This is NOT your Gmail login password. Never share it or commit it.**
3. In Railway, select the web service → **Variables** → add:
   - `SMTP_HOST` = `smtp.gmail.com`
   - `SMTP_PORT` = `587`
   - `SMTP_USER` = your Gmail address (e.g. `you@gmail.com`)
   - `SMTP_PASS` = the 16-character App Password (no spaces)
   - `SMTP_FROM` = your Gmail address (optional)
4. **Redeploy** the service (Railway redeploys automatically when variables
   change). Register a test student: the OTP should now arrive by Gmail and
   the on-screen code notice disappears.

Troubleshooting: if Gmail rejects the login, re-check that 2-Step Verification
is on, the App Password has no spaces, and `SMTP_USER` is the same account
that created the App Password. Gmail's free SMTP limit is about 500 emails/day.

## 5. Live AI Tutor (optional, free tier)

1. Get a free key at https://aistudio.google.com/apikey (Google AI Studio).
2. In Railway → Variables → add `GEMINI_API_KEY` = the key.
3. Redeploy. Without the key, the tutor answers from the built-in study bank
   and labels its answers as study-bank answers.

## 6. Verify the live deployment

1. Open the public URL → create the first admin.
2. Register a student (Gmail OTP) → verify → log in.
3. Student requests Semester 1 enrollment → admin approves it.
4. Admin adds a teacher and assigns Anatomy (Semester 1).
5. Teacher uploads a material and creates a quiz.
6. Student opens the subject, sees the material, takes the quiz and gets an
   instant result.

## Notes

- `npm start` runs `scripts/start.js` → `init-db.mjs` (idempotent) → `next start`.
- Railway free-tier services sleep/restart on inactivity depending on plan;
  the database persists in the managed Postgres service.
- Never commit `.env` — the repo ships only `.env.example`.
