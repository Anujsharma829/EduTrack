# EduTrack – Student Management System (MERN-style: Express + MongoDB + Vanilla JS)

A complete, role-based student management system with secure authentication, fee management and a live database viewer.

## Features
| Area | What it does |
|---|---|
| **Authentication** | Register, login (JWT), remember-me, logout, **forgot / reset password** (30-min single-use token), change password, brute-force lockout (5 wrong attempts → 15 min), rate limiting |
| **Authorization (RBAC)** | 3 roles – **Admin** (everything), **Staff** (students, fees, attendance), **Student** (own profile, fees & attendance only). Enforced on the **server** for every route, and UI adapts to the role |
| **Students** | Add / edit / delete, auto roll no (`EDU20260001`), search, filters, sort, pagination, CSV export, detail page |
| **Fee structure** | Courses have fee components (Tuition, Exam, Lab…); per-student discount; payable / paid / due / status computed automatically |
| **Payments** | Collect fee (cash/UPI/card/bank/cheque), over-payment blocked, printable receipt, payment history with filters, pending-dues report, void payment (admin) |
| **Teachers, Courses, Attendance** | CRUD, daily attendance sheet per course, attendance % summary |
| **Dashboard** | Live stats, 6-month collection chart, students-per-course chart, recent payments, activity log (audit trail) |
| **Database page (admin)** | Shows DB name, host, status, every collection with document counts + fields, browse stored documents, **download JSON backup** (password hashes never exposed) |
| **Profile & Settings** | Edit profile, light/dark theme, rows per page, change password, institute settings (name, currency, academic year, open/close registration) |
| **Users page (admin)** | Create users, change roles, disable accounts, reset passwords. Last-admin & self-demotion are protected |

## Where is the data saved?
In **MongoDB**, database `edutrack` (set by `MONGO_URI` in `backend/.env`). Collections: `users`, `students`, `courses`, `teachers`, `payments`, `attendances`, `settings`, `activitylogs`, `counters`.
Passwords are stored only as **bcrypt hashes**. Open **Admin → Database** in the app (or MongoDB Compass) to see the data.

## Run locally
Requirements: Node.js 18+ and MongoDB running locally (or a free MongoDB Atlas URI).

```bash
cd backend
npm install
cp .env.example .env        # edit MONGO_URI / JWT_SECRET if needed
npm run seed                # optional: demo data (courses, students, payments, attendance)
npm start                   # → http://localhost:5000
```
Open **http://localhost:5000** (the backend serves the frontend, so no CORS problems).

### Demo logins (after `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@edutrack.com | Admin@123 |
| Staff | staff@edutrack.com | Staff@123 |
| Student | student@edutrack.com | Student@123 |

Without seeding: the **first account you register becomes the Admin**; everyone after that registers as a Student, and the admin can promote them from *Users & Roles*.

### Forgot password
Enter your email on the forgot page. If SMTP is configured in `.env` an email is sent. Otherwise (development) the reset link is printed in the server console **and shown on the page** so you can demo the flow.

## Project structure
```
backend/
  server.js            app setup, security middleware, routes, DB connection
  seed.js              demo data
  models/              User, Student, Course, Teacher, Payment, Attendance, Setting, ActivityLog, Counter
  routes/              auth, users, students, courses, teachers, payments, attendance, dashboard, settings, database
  middleware/          auth.js (protect + authorize), error.js
  utils/               fee calculation, mailer, helpers
frontend/
  index.html register.html forgot.html reset.html   auth screens
  app.html             single-page app shell (hash router)
  js/                  common.js, app.js (core), views-main/ops/admin.js
  css/style.css        design system incl. dark mode & responsive layout
```

## API overview (all under `/api`, JWT in `Authorization: Bearer <token>`)
- `POST /auth/register · /auth/login · /auth/forgot-password · /auth/reset-password` – public
- `GET|PUT /auth/me · PUT /auth/change-password`
- `/students` (admin, staff; delete = admin) · `/courses` · `/teachers` · `/payments` (+ `/payments/dues`) · `/attendance` (+ `/summary`)
- `/users` (admin) · `/settings` (+ public `/settings/public`) · `/dashboard/stats` · `/dashboard/me` (student)
- `/database/overview · /database/collections/:name · /database/backup` (admin)

## Security notes
bcrypt password hashing · JWT with server-side user re-check on every request (disabled users / changed passwords invalidate old tokens) · helmet headers + CSP · rate limiting on auth routes · account lockout · hashed single-use reset tokens · input validation (Mongoose) · field whitelisting on every write · no inline scripts (CSP-friendly).

## Deploying
Set `NODE_ENV=production`, a strong `JWT_SECRET`, a MongoDB Atlas `MONGO_URI`, and `CLIENT_URL` (your public URL) on Render/Railway. SMTP settings are needed for real reset emails.
