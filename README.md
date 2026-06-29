# 📚 ClassTrack AI

**A three-tier classroom task platform where teachers post daily tasks, students submit
handwritten photos / PDFs / typed text, and AI grades every submission with clear,
specific feedback — turned into clean PDF reports for both teachers and students.**

Built with **React** (frontend) + **Node.js / Express** (backend) + **MySQL** (database),
powered by the **Groq API** for AI grading.

---

## Table of contents

1. [What this app does](#1-what-this-app-does)
2. [Tech stack & architecture](#2-tech-stack--architecture)
3. [Project structure](#3-project-structure)
4. [Prerequisites](#4-prerequisites)
5. [Setup — step by step](#5-setup--step-by-step)
6. [Default / seeded logins](#6-default--seeded-logins)
7. [How the roles work](#7-how-the-roles-work)
8. [API reference](#8-api-reference)
9. [About the Groq AI grading](#9-about-the-groq-ai-grading)
10. [PDF reports](#10-pdf-reports)
11. [Design system](#11-design-system)
12. [Security notes & production hardening](#12-security-notes--production-hardening)
13. [Troubleshooting](#13-troubleshooting)
14. [Possible next features](#14-possible-next-features)

---

## 1. What this app does

- **Admin** creates **teacher** accounts and creates **classrooms**, each with a unique
  auto-generated join code (e.g. `K7P2QXNB`).
- The teacher shares that code with their class.
- **Students** register themselves with **their name + the classroom code + a new
  password**, and from then on log in with **classroom code + name + password**.
- **Teachers** post daily **tasks** (a title, instructions, max score, optional due date)
  to their classroom.
- **Students** submit their response to a task as a **handwritten photo (JPG/PNG)**, a
  **PDF**, a **.txt file**, or simply **typed text**.
- The backend sends the submission to the **Groq API**:
  - Typed text / `.txt` / digital PDFs → sent directly to a Groq text model.
  - Photos → sent to a Groq **vision** model, which reads the handwriting and grades it
    in one pass.
  - Either way, the AI returns a **score**, a **summary**, a list of **strengths**, and a
    list of **specific things to improve**.
- **Teachers** get a colorful PDF report covering the whole classroom — every student,
  every task, every score, at a glance — perfect for tracking progress.
- **Students** get their own PDF report: an overview of their average score and a clear,
  encouraging breakdown of what to work on next.

## 2. Tech stack & architecture

This is a classic **three-tier** web application:

```
┌─────────────────────┐      HTTPS/JSON       ┌──────────────────────┐      SQL      ┌─────────────┐
│   Presentation tier  │  ───────────────────▶ │  Application tier    │ ────────────▶ │  Data tier  │
│   React + Vite        │ ◀───────────────────  │  Node.js + Express   │ ◀──────────── │   MySQL     │
│   (frontend/)          │                       │  (backend/)           │                │ (test.sql)  │
└─────────────────────┘                       └──────────┬───────────┘                └─────────────┘
                                                           │
                                                           ▼
                                                   ┌───────────────┐
                                                   │   Groq API     │
                                                   │ (AI grading)    │
                                                   └───────────────┘
```

- **Frontend** — React 18 + Vite, plain CSS (no framework) using a custom design system,
  `react-router-dom` for routing, `axios` for API calls, `lucide-react` for icons.
- **Backend** — Node.js + Express REST API, JWT auth, `multer` for file uploads,
  `groq-sdk` for AI calls, `pdfkit` for generating PDF reports, `pdf-parse` for reading
  text out of PDF submissions.
- **Database** — MySQL 8 (schema in [`database/test.sql`](database/test.sql)).

## 3. Project structure

```
classroom-ai/
├── README.md
├── database/
│   └── test.sql                 # full MySQL schema
├── backend/
│   ├── server.js                # Express app entrypoint
│   ├── seed.js                  # creates default admin/teacher/classroom
│   ├── .env.example
│   ├── config/db.js             # MySQL connection pool
│   ├── middleware/
│   │   ├── auth.js              # JWT auth + role guard
│   │   ├── upload.js            # multer config for file uploads
│   │   └── errorHandler.js
│   ├── controllers/
│   │   ├── authController.js    # admin/teacher login, student register/login
│   │   ├── adminController.js   # manage teachers & classrooms
│   │   ├── teacherController.js # tasks, submissions, classroom PDF report
│   │   └── studentController.js # submit tasks, view feedback, personal PDF report
│   ├── services/
│   │   ├── groqService.js       # Groq AI grading (text + vision)
│   │   ├── pdfService.js        # PDF report generation (pdfkit)
│   │   └── fileTextExtractor.js # reads .txt / PDF text, base64-encodes images
│   ├── routes/                  # authRoutes, adminRoutes, teacherRoutes, studentRoutes
│   ├── utils/                   # JWT helpers, classroom code generator
│   └── uploads/                 # uploaded student files (created at runtime)
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── .env.example
    └── src/
        ├── main.jsx / App.jsx
        ├── api/client.js        # axios instance with auth token interceptor
        ├── context/AuthContext.jsx
        ├── components/          # DashboardLayout, FileDropzone, ScoreStamp, etc.
        ├── pages/                # Landing, *Login, *Register, *Dashboard
        └── styles/index.css     # the whole design system lives here
```

## 4. Prerequisites

- **Node.js** 18+ and npm
- **MySQL** 8.0+ (or a compatible MariaDB)
- A free **Groq API key** — get one at https://console.groq.com/keys

## 5. Setup — step by step

### 5.1 Database

```bash
mysql -u root -p < database/test.sql
```

This creates the `classtrack_ai` database and all tables. It does **not** insert any
passwords directly (passwords must be bcrypt-hashed, which needs Node) — that's what the
seed script below is for.

### 5.2 Backend

```bash
cd backend
cp .env.example .env
# edit .env: set your MySQL credentials and your GROQ_API_KEY

npm install
npm run seed     # creates a default admin, a sample teacher, and a sample classroom
npm run dev       # starts the API on http://localhost:5000 (nodemon, auto-restarts)
```

`npm run seed` is idempotent — it skips anything that already exists, so it's safe to run
more than once.

### 5.3 Frontend

```bash
cd frontend
cp .env.example .env
# edit .env if your backend isn't on http://localhost:5000

npm install
npm run dev       # starts the app on http://localhost:5173
```

Open **http://localhost:5173** in your browser.

## 6. Default / seeded logins

After running `npm run seed` in `backend/`:

| Role    | Identifier                          | Password      |
|---------|--------------------------------------|---------------|
| Admin   | `admin@classtrack.ai`                | `Admin@123`   |
| Teacher | `teacher@classtrack.ai`              | `Teacher@123` |
| Sample classroom | code `DEMO1234` (Grade 8 - Mathematics) | — register a student against this code |

**Change these passwords (or remove the seed data) before deploying anywhere real.**

## 7. How the roles work

### Admin
- Logs in with email + password.
- Creates **teacher** accounts (name, email, a temporary password to share with them).
- Creates **classrooms** and assigns them to a teacher — this auto-generates a unique,
  unambiguous 8-character join code (no `0/O` or `1/I/L` confusion).
- Sees platform-wide stats (teachers, classrooms, students, tasks, submissions, average
  AI score).

### Teacher
- Logs in with email + password (account created by an admin).
- Sees the classroom(s) assigned to them.
- Posts daily **tasks**: title, instructions (also given to the AI as grading context),
  max score, optional due date.
- Sees a **roster** per task: every student, their submission status, their AI score, and
  a "View" button for the full AI feedback (summary, strengths, improvements, and the
  transcribed/extracted text of what the student submitted).
- Can **re-run AI analysis** on a submission if it failed the first time.
- Downloads a full **classroom PDF report**.

### Student
- **Registers once**: name + classroom code (from their teacher) + a new password they
  choose.
- **Logs in** with: classroom code + name + password. *(The code is required at login,
  not just registration — names aren't unique across classrooms, so the code disambiguates
  which classroom/account to check, the same way it did at registration.)*
- Sees every task posted to their classroom, with a status (not submitted / submitted /
  AI reviewing / graded).
- Submits a task by **uploading a file** (photo, PDF, or .txt) and/or **typing an answer**.
  Resubmitting replaces the previous attempt and triggers fresh AI analysis.
- Once graded, sees: score, a written summary, what they did well, and what to improve.
- Downloads their own **personal progress PDF report**.

## 8. API reference

All protected routes require `Authorization: Bearer <token>`.

| Method & path | Who | Description |
|---|---|---|
| `POST /api/auth/admin/login` | public | Admin login |
| `POST /api/auth/teacher/login` | public | Teacher login |
| `POST /api/auth/student/register` | public | `{ name, classCode, password }` |
| `POST /api/auth/student/login` | public | `{ name, classCode, password }` |
| `GET /api/admin/stats` | admin | Platform-wide counts |
| `POST /api/admin/teachers` | admin | Create a teacher |
| `GET /api/admin/teachers` | admin | List teachers |
| `PATCH /api/admin/teachers/:id/toggle-active` | admin | Enable/disable a teacher |
| `POST /api/admin/classrooms` | admin | Create a classroom (auto code) |
| `GET /api/admin/classrooms` | admin | List classrooms |
| `GET /api/teacher/classrooms` | teacher | Classrooms assigned to me |
| `GET /api/teacher/classrooms/:id/tasks` | teacher | Tasks in a classroom |
| `POST /api/teacher/classrooms/:id/tasks` | teacher | Post a new task |
| `GET /api/teacher/tasks/:id/submissions` | teacher | Roster + submissions for a task |
| `POST /api/teacher/submissions/:id/reanalyze` | teacher | Re-run AI grading |
| `GET /api/teacher/classrooms/:id/report` | teacher | Download classroom PDF report |
| `GET /api/student/tasks` | student | Tasks for my classroom |
| `POST /api/student/tasks/:id/submit` | student | Submit (multipart: `file`, `typedText`) |
| `GET /api/student/submissions` | student | My submission history + AI feedback |
| `GET /api/student/report` | student | Download my personal PDF report |

## 9. About the Groq AI grading

`backend/services/groqService.js` does two things:

1. **Text submissions** (typed answers, `.txt` files, text-extractable PDFs) go to a Groq
   **text** model (`GROQ_TEXT_MODEL`, default `openai/gpt-oss-120b`).
2. **Photo submissions** go to a Groq **vision** model (`GROQ_VISION_MODEL`) that reads the
   handwriting in the image *and* grades it in the same call.

Both calls use Groq's JSON mode and ask for a strict schema:

```json
{
  "transcribed_text": "...",
  "score": 0-100,
  "summary": "...",
  "strengths": ["...", "..."],
  "improvements": ["...", "..."]
}
```

> ⚠️ **Important — verify your vision model before going live.** Groq's hosted model
> lineup changes often, and vision-capable models in particular get deprecated and
> replaced. As of this writing, `meta-llama/llama-4-scout-17b-16e-instruct` is still
> documented as Groq's example vision model — **but Groq announced on 17 Jun 2026 that
> this exact model is being deprecated for free/developer-tier accounts.** Before
> deploying, check **https://console.groq.com/docs/vision** and
> **https://console.groq.com/docs/deprecations** for the current vision-capable model and
> update `GROQ_VISION_MODEL` in your `.env` accordingly. The code itself doesn't need to
> change — just the model id.

## 10. PDF reports

Generated server-side with `pdfkit` in `backend/services/pdfService.js`, streamed directly
to the browser (no temp files left on disk):

- **Classroom report** (teacher): an overview panel, a scannable per-task table of every
  student's score, and a detailed feedback section per student.
- **Personal report** (student): overview + average score, a "where to focus next" list
  built from recurring improvement themes, and full task-by-task feedback.

Both use the same maroon/cream palette as the UI, with color-coded score chips (green ≥
75%, amber ≥ 50%, red below).

## 11. Design system

The whole UI is built around two brand colors:

- **`#990302`** (deep maroon) — brand color, sidebar, primary buttons, ink accents.
- **`#EBE2E0`** (warm cream) — page background.

Signature touches (see `frontend/src/styles/index.css`):

- **"Notebook paper" cards** — a maroon margin line + faint ruled lines, echoing the
  handwritten-homework theme of the product.
- **"Grade stamp" score badges** — a rotated dashed circle, like a teacher's rubber stamp,
  color-coded green/amber/red.
- Typography: **Fraunces** (display headings), **Inter** (body/UI), **JetBrains Mono**
  (class codes & scores).

## 12. Security notes & production hardening

This is a learning/project-scale build. Before using it for real student data, consider:

- Move uploaded files (and generated PDFs) to object storage (S3, GCS, etc.) instead of
  local disk.
- Add rate limiting (e.g. `express-rate-limit`) on auth routes.
- Add HTTPS termination (reverse proxy / load balancer) — JWTs should never travel over
  plain HTTP.
- Rotate `JWT_SECRET` and keep it out of source control (already gitignored via `.env`).
- Add file-content validation beyond MIME type (e.g. magic-byte checks) before trusting
  uploads.
- Add audit logging for admin actions (teacher creation, classroom creation).
- Consider email verification / invite-link flows for teacher accounts instead of an
  admin-set temporary password shared out-of-band.

## 13. Troubleshooting

- **"MySQL connection failed" on backend start** → check `DB_HOST` / `DB_USER` /
  `DB_PASSWORD` / `DB_NAME` in `backend/.env`, and that MySQL is running.
- **Student registration says "no classroom found"** → the code is case-sensitive-safe (it's
  uppercased automatically) but must match exactly; ask the teacher/admin to re-copy it
  from the Classrooms screen.
- **AI grading stuck on "AI reviewing…"** → check the backend terminal logs; it usually
  means `GROQ_API_KEY` is missing/invalid, or the model id in `.env` no longer exists (see
  section 9). The teacher can hit **Retry** on a failed submission once fixed.
- **CORS errors in the browser console** → make sure `CLIENT_URL` in `backend/.env` matches
  the URL the frontend is actually running on.

## 14. Possible next features

- Email/SMS notifications when a task is posted or graded.
- Bulk CSV import of students into a classroom.
- Teacher-editable override of an AI score before it's finalized.
- Class-wide analytics (score trends over time, per-topic weak spots).
- Multi-teacher classrooms / co-teaching.
- Dark mode.

---

Built as a learning/portfolio project. Pull requests and ideas welcome. 🎓
