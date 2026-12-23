# Staff Attendance & Payroll Manager

A clean web app for managing daily staff attendance, enforcing permanent daily locks, automatically granting paid Sundays, and calculating salaries — backed by a real shared **PostgreSQL database** so your phone, tablet, and shop PC always stay in sync.

## Local Quick Start

Requires Node.js 18+.

```bash
npm start
```

Then open **http://localhost:3000** in your browser. Locally without `DATABASE_URL`, data is saved safely on disk in `data/attendance.json` (with atomic writes). To test with PostgreSQL locally, copy `.env.example` to `.env`, set `DATABASE_URL`, and run `npm install` first.

## Deploy on Vercel + PostgreSQL Database (Recommended)

This project is pre-configured for Vercel (`vercel.json` + `api/index.js`) with a normalized PostgreSQL schema (`db/schema.sql`) that **creates its own tables automatically** on first request.

1. **Push this repository to GitHub** and import it into **Vercel** (`Add New → Project`).
2. **Add a PostgreSQL database** (takes ~1 minute):
   - In your Vercel project dashboard, go to **Storage → Create Database → Neon Postgres** (or **Supabase Postgres** — both have free tiers).
   - Connect it to your project — Vercel automatically sets `POSTGRES_URL` / `DATABASE_URL`.
   - *(Optional alternative: **Upstash Redis** also works automatically if connected.)*
3. **Optional timezone variable:**
   - Dates default to **`Asia/Kolkata` (IST)** so midnight locking matches your shop's day instead of UTC.
   - To change it, add `SHOP_TIMEZONE` in Vercel **Settings → Environment Variables**.
4. **Redeploy** once after connecting the database. Tables (`settings`, `staff`, `attendance`, `day_meta`, `audit_log`) are created automatically — no manual SQL needed!

### Database Schema (`db/schema.sql`)

| Table | Purpose |
| --- | --- |
| `settings` | Shop name, currency symbol, paid Sunday policy |
| `staff` | Unlimited staff records (monthly/daily pay, join/leave dates) |
| `attendance` | Attendance marks (`PRIMARY KEY (date, staff_id)`, `CHECK (status IN ('present','absent'))`) |
| `day_meta` | Daily lock status, lock timestamp, and manual/auto lock reason |
| `audit_log` | Append-only history of locks, staff changes, and backups |

## Core Rules Built In

- **Unlimited Staff:** Add any number of staff members with **Monthly Salary** or **Daily Wage**, phone, role, and joining date. Archive staff who leave without losing their history.
- **Today-Only Marking & Permanent Lock:** Mark each staff member **Present** or **Absent** during the current day. Changes save immediately and **automatically lock permanently after midnight** (or click **Finalize & Lock Today** to lock right away). Past dates are enforced read-only on both the UI and backend server (`403 Forbidden`).
- **Automatic Paid Sundays:** Sundays are automatically treated as free paid leave for eligible staff (`joinDate <= Sunday`) and cannot be marked absent.
- **Automatic Salary Calculation:**
  - **Monthly Salary:** `Per-Day Rate = Monthly Salary ÷ Days in Month`.
  - **Daily Wage:** `Per-Day Rate = Daily Wage`.
  - **Earned to Date:** `(Present Days + Paid Sundays to Date) × Per-Day Rate`.
  - **Absent Deduction:** `Absent Days × Per-Day Rate`.
  - **Projected Full Month:** `(Eligible Days in Month − Absent Days) × Per-Day Rate`.
- **Reports & Backups:** Interactive Monthly Attendance Sheet, printable Salary Slips, CSV Export, JSON Backup & Restore, and Audit Log.
