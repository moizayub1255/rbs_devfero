# Business Portal — Royal Business Solution

A full-stack business management portal: leads, customers, HR (employees, attendance, leave, payroll), tasks, objections, a role/permission-based login system, and a real-time team + direct-message chat with read receipts and image sharing.

**Stack:** React (Vite) + Tailwind CSS · Node.js + Express · Supabase (PostgreSQL) · Socket.io · Cloudinary (chat/avatar images) · JWT + bcrypt auth.

---

## 1. Project structure

```
business-portal/
├── backend/     Express API + Socket.io server
│   ├── schema.sql        ← run this in Supabase first
│   ├── .env.example
│   └── ...
└── frontend/    React (Vite) app
    ├── .env.example
    └── ...
```

Everything is connected to the database — there is no dummy/mock data. Every page reads and writes through the backend API.

---

## 2. Set up Supabase

1. Create a free project at https://supabase.com.
2. Open the **SQL Editor** in your project and paste the entire contents of `backend/schema.sql`, then run it. This creates every table (users, employees, attendance, leaves, payroll, leads, customers, tasks, objections, chat channels/messages, direct messages, notifications) plus the 5 default chat channels.
3. Go to **Project Settings → API** and copy:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` key (⚠️ NOT the anon key) → `SUPABASE_SERVICE_ROLE_KEY`

The service role key must **only** ever live in `backend/.env` — never in the frontend.

For an existing portal database, also run `backend/migrations/20261007_sales_records.sql` in the Supabase SQL Editor to add the management-only sales records table.

---

## 3. Set up Cloudinary (for chat images)

1. Create a free account at https://cloudinary.com.
2. From your dashboard, copy your **Cloud name**, **API Key**, and **API Secret** into `backend/.env`.

---

## 4. Backend setup

```bash
cd backend
cp .env.example .env
# fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CLOUDINARY_*, JWT_SECRET
npm install
npm run seed:admin   # creates your first admin login (reads SEED_ADMIN_* from .env)
npm run dev          # starts the API + Socket.io server on http://localhost:5000
```

`JWT_SECRET` can be any long random string, e.g. generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Set `SALES_RECORD_ENCRYPTION_KEY` to a separate random 32-byte hex key before starting the backend. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Keep it backed up and private; it is required to encrypt newly entered portal passwords and must not be rotated without re-encrypting existing records.

## 5. Frontend setup

```bash
cd frontend
cp .env.example .env
# VITE_API_URL and VITE_SOCKET_URL default to localhost:5000 — fine for local dev
npm install
npm run dev           # http://localhost:5173
```

---

## 6. First login

Whatever you set as `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `backend/.env` before running `npm run seed:admin` is your first admin account. Log in with it, then use **Admin → Manage Logins** to create every other login (employees, managers, etc.) and control exactly which tabs each person can see via the **Permissions** button.

---

## 7. How the permission system works

- **Admin** and **Manager** roles always have full access to everything — the permissions checklist doesn't apply to them.
- Every other login (`role: employee`) is gated by a `permissions` JSON object stored on their user row: `dashboard, tasks, objections, attendance, leave, payroll, team_chat, employees, leads, customers, manage_logins`.
- By default, a newly created login has `dashboard, tasks, objections, attendance, leave, payroll, team_chat` turned on and the rest off — matching the brief. Toggle any of them from **Manage Logins → Permissions**.
- A disabled login (`status: inactive`) is blocked at both login time and on every subsequent API call, even with a still-valid token.

---

## 8. How employee vs admin dashboards connect

Almost every page (Attendance, Leave, Payroll, Leads, Customers, Tasks, Objections, Team Chat) is the **same shared React page and the same database tables** for both admin and employee — the backend automatically scopes what each person sees:

- Admin/Manager: sees everything, with extra columns (assignee, created by) and full CRUD.
- Employee: sees only their own attendance/leave/payroll/leads/customers/tasks, and can add their own.

That means anything an employee adds (a lead, a task, an attendance mark) shows up immediately in the admin's view of the same data — there's only one dataset.

---

## 9. Real-time features (Socket.io)

- Team chat channels (General / HR / Sales / Objections / Management) — visibility is filtered server-side by department, admins/managers see all.
- Direct messages with delivered/seen receipts (double grey tick → double blue tick), typing indicators, and image attachments (via Cloudinary).
- Live in-app notifications (new task assigned, leave request accepted/rejected, etc.) with a sound + toast + bell badge.
- Online/offline presence dots next to teammates.

---

## 10. Deploying

- **Backend**: any Node host (Render, Railway, Fly.io, a VPS). Set the same env vars from `.env.example`, expose port 5000 (or whatever `PORT` you set), and set `CLIENT_URL` to your deployed frontend origin (for CORS + socket.io CORS).
- **Frontend**: any static host (Vercel, Netlify). Set `VITE_API_URL` and `VITE_SOCKET_URL` to your deployed backend URL, then `npm run build` and deploy the `dist/` folder.

---

## 11. Notes

- Dark/light theme follows the visiting device's OS setting automatically (`prefers-color-scheme`) — there's no manual toggle, per the spec.
- No emojis anywhere in the UI — icons only (via `lucide-react`).
- Fully responsive: sidebar collapses to a slide-over drawer on mobile/tablet, tables scroll horizontally on small screens.
