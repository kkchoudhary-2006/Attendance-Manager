-- Shop Attendance & Payroll Manager — PostgreSQL Schema
-- Compatible with Neon Postgres, Supabase Postgres, Railway, Render, and local PostgreSQL.
-- Note: The app also runs these CREATE TABLE IF NOT EXISTS statements automatically on first request.

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  shop_name TEXT NOT NULL DEFAULT 'My Shop',
  currency_symbol TEXT NOT NULL DEFAULT '₹',
  sunday_paid_leave BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO settings (id, shop_name, currency_symbol, sunday_paid_leave, is_demo)
VALUES (1, 'My Shop', '₹', TRUE, FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Staff',
  phone TEXT NOT NULL DEFAULT '',
  pay_type TEXT NOT NULL CHECK (pay_type IN ('monthly', 'daily')),
  salary NUMERIC(12, 2) NOT NULL CHECK (salary >= 0),
  join_date TEXT NOT NULL CHECK (join_date ~ '^\d{4}-\d{2}-\d{2}$'),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  left_date TEXT CHECK (left_date IS NULL OR left_date ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance (
  date TEXT NOT NULL CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  staff_id TEXT NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (date, staff_id)
);

CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_staff_id ON attendance(staff_id);

CREATE TABLE IF NOT EXISTS day_meta (
  date TEXT PRIMARY KEY CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  locked_at TIMESTAMPTZ,
  reason TEXT CHECK (reason IS NULL OR reason IN ('manual', 'auto')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  action TEXT NOT NULL,
  date TEXT,
  details TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_log_timestamp ON audit_log(timestamp DESC);
