# Staff Attendance & Payroll Manager

A clean, zero-dependency web app for managing daily staff attendance, enforcing permanent daily locks, automatically granting paid Sundays, and calculating salaries.

## Local Quick Start

Requires Node.js 18+.

```bash
npm start
```

Then open **http://localhost:3000** in your browser. Locally, all data is saved safely on disk in `data/attendance.json` (with atomic writes).

## Deploy on Vercel (Recommended)

This project is pre-configured for Vercel via `vercel.json` and `api/index.js` with **Upstash Redis / Vercel KV** cloud storage (zero extra npm dependencies required).

1. **Push this repository to GitHub** and import it into **Vercel** (`Add New → Project`).
2. **Connect persistent storage** (so attendance never gets wiped on restarts/redeploys):
   - In your Vercel project dashboard, go to **Storage → Create Database → Upstash Redis** (free tier available).
   - Connect it to your project — Vercel automatically sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`).
3. **Optional timezone variable:**
   - Dates default to **`Asia/Kolkata` (IST)** so midnight locking matches your shop's day instead of UTC.
   - To change it, add `SHOP_TIMEZONE` in Vercel **Settings → Environment Variables**.
4. **Redeploy** once after attaching Redis.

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
- **Reports & Backups:**
  - Interactive **Monthly Attendance Sheet** with clickable read-only day snapshots.
  - Printable **Salary Slips** per staff member.
  - **Export CSV** for monthly payroll.
  - **JSON Backup & Restore** plus a full **Audit Log** of locks and updates.
