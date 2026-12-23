'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SCHEMA_PATH = path.join(__dirname, '..', 'db', 'schema.sql');

let poolInstance = null;
let poolConnectionString = null;
let schemaInitialized = false;

function getPostgresUrl() {
  return (
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    ''
  ).trim();
}

function getPool() {
  const connectionString = getPostgresUrl();
  if (!connectionString) return null;

  if (poolInstance && poolConnectionString === connectionString) {
    return poolInstance;
  }

  let Pool;
  try {
    ({ Pool } = require('pg'));
  } catch (err) {
    const missing = new Error(
      'PostgreSQL driver "pg" is not installed yet. Run `npm install` (Vercel installs it automatically on deploy).'
    );
    missing.status = 500;
    missing.code = 'PG_DRIVER_MISSING';
    throw missing;
  }

  const isLocal =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1');

  poolInstance = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 3,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 10000,
  });
  poolConnectionString = connectionString;
  schemaInitialized = false;
  return poolInstance;
}

async function ensureSchema(pool) {
  if (schemaInitialized) return;
  const sql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  await pool.query(sql);
  schemaInitialized = true;
}

function toIso(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

async function loadFromPostgres() {
  const pool = getPool();
  await ensureSchema(pool);

  const [settingsRes, staffRes, attRes, metaRes, auditRes] = await Promise.all([
    pool.query('SELECT shop_name, currency_symbol, sunday_paid_leave, is_demo FROM settings WHERE id = 1'),
    pool.query('SELECT id, name, role, phone, pay_type, salary, join_date, active, left_date, created_at FROM staff ORDER BY created_at ASC, id ASC'),
    pool.query('SELECT date, staff_id, status FROM attendance ORDER BY date ASC, staff_id ASC'),
    pool.query('SELECT date, locked, locked_at, reason, updated_at FROM day_meta ORDER BY date ASC'),
    pool.query('SELECT id, timestamp, action, date, details FROM audit_log ORDER BY timestamp DESC LIMIT 500'),
  ]);

  const sRow = settingsRes.rows[0] || {
    shop_name: 'My Shop',
    currency_symbol: '₹',
    sunday_paid_leave: true,
    is_demo: false,
  };

  const staff = staffRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role || 'Staff',
    phone: r.phone || '',
    payType: r.pay_type === 'daily' ? 'daily' : 'monthly',
    salary: Number(r.salary) || 0,
    joinDate: r.join_date,
    active: Boolean(r.active),
    leftDate: r.left_date || null,
    createdAt: toIso(r.created_at),
  }));

  const attendance = {};
  for (const r of attRes.rows) {
    if (!attendance[r.date]) attendance[r.date] = {};
    attendance[r.date][r.staff_id] = r.status;
  }

  const dayMeta = {};
  for (const r of metaRes.rows) {
    dayMeta[r.date] = {
      locked: Boolean(r.locked),
      lockedAt: toIso(r.locked_at),
      reason: r.reason || null,
      updatedAt: toIso(r.updated_at),
    };
  }

  const auditLog = auditRes.rows.map((r) => ({
    id: r.id,
    timestamp: toIso(r.timestamp),
    action: r.action,
    date: r.date || null,
    details: r.details,
  }));

  return {
    version: 1,
    isDemo: Boolean(sRow.is_demo),
    settings: {
      shopName: sRow.shop_name || 'My Shop',
      currencySymbol: sRow.currency_symbol || '₹',
      sundayPaidLeave: true,
    },
    staff,
    attendance,
    dayMeta,
    auditLog,
  };
}

/**
 * Persists state atomically in a single PostgreSQL transaction.
 * Works safely across concurrent requests from phones, tablets, and shop PCs.
 */
async function saveToPostgres(db) {
  const pool = getPool();
  await ensureSchema(pool);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO settings (id, shop_name, currency_symbol, sunday_paid_leave, is_demo, updated_at)
       VALUES (1, $1, $2, TRUE, $3, NOW())
       ON CONFLICT (id) DO UPDATE SET
         shop_name = EXCLUDED.shop_name,
         currency_symbol = EXCLUDED.currency_symbol,
         sunday_paid_leave = TRUE,
         is_demo = EXCLUDED.is_demo,
         updated_at = NOW()`,
      [db.settings.shopName, db.settings.currencySymbol, Boolean(db.isDemo)]
    );

    const staffIds = db.staff.map((s) => s.id);
    if (staffIds.length === 0) {
      await client.query('DELETE FROM attendance');
      await client.query('DELETE FROM day_meta');
      await client.query('DELETE FROM staff');
    } else {
      await client.query('DELETE FROM staff WHERE NOT (id = ANY($1::text[]))', [staffIds]);
      for (const s of db.staff) {
        await client.query(
          `INSERT INTO staff (id, name, role, phone, pay_type, salary, join_date, active, left_date, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT (id) DO UPDATE SET
             name = EXCLUDED.name,
             role = EXCLUDED.role,
             phone = EXCLUDED.phone,
             pay_type = EXCLUDED.pay_type,
             salary = EXCLUDED.salary,
             join_date = EXCLUDED.join_date,
             active = EXCLUDED.active,
             left_date = EXCLUDED.left_date`,
          [
            s.id,
            s.name,
            s.role || 'Staff',
            s.phone || '',
            s.payType === 'daily' ? 'daily' : 'monthly',
            Number(s.salary) || 0,
            s.joinDate,
            Boolean(s.active),
            s.leftDate || null,
            s.createdAt || new Date().toISOString(),
          ]
        );
      }
    }

    // Sync attendance rows cleanly
    const attDates = Object.keys(db.attendance || {});
    if (attDates.length === 0) {
      await client.query('DELETE FROM attendance');
    } else {
      const keepPairs = [];
      for (const dateStr of attDates) {
        const dayMap = db.attendance[dateStr] || {};
        for (const [staffId, status] of Object.entries(dayMap)) {
          if (status === 'present' || status === 'absent') {
            keepPairs.push(`${dateStr}::${staffId}`);
            await client.query(
              `INSERT INTO attendance (date, staff_id, status, updated_at)
               VALUES ($1, $2, $3, NOW())
               ON CONFLICT (date, staff_id) DO UPDATE SET
                 status = EXCLUDED.status,
                 updated_at = NOW()`,
              [dateStr, staffId, status]
            );
          }
        }
      }
      if (keepPairs.length === 0) {
        await client.query('DELETE FROM attendance');
      } else {
        await client.query(
          "DELETE FROM attendance WHERE NOT ((date || '::' || staff_id) = ANY($1::text[]))",
          [keepPairs]
        );
      }
    }

    // Sync day_meta
    const metaDates = Object.keys(db.dayMeta || {});
    if (metaDates.length === 0) {
      await client.query('DELETE FROM day_meta');
    } else {
      await client.query('DELETE FROM day_meta WHERE NOT (date = ANY($1::text[]))', [metaDates]);
      for (const dateStr of metaDates) {
        const m = db.dayMeta[dateStr];
        await client.query(
          `INSERT INTO day_meta (date, locked, locked_at, reason, updated_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (date) DO UPDATE SET
             locked = EXCLUDED.locked,
             locked_at = EXCLUDED.locked_at,
             reason = EXCLUDED.reason,
             updated_at = EXCLUDED.updated_at`,
          [
            dateStr,
            Boolean(m.locked),
            m.lockedAt || null,
            m.reason === 'manual' || m.reason === 'auto' ? m.reason : null,
            m.updatedAt || new Date().toISOString(),
          ]
        );
      }
    }

    // Sync audit log (keep latest 500)
    const logs = Array.isArray(db.auditLog) ? db.auditLog.slice(0, 500) : [];
    if (logs.length === 0) {
      await client.query('DELETE FROM audit_log');
    } else {
      const logIds = logs.map((l) => l.id);
      await client.query('DELETE FROM audit_log WHERE NOT (id = ANY($1::text[]))', [logIds]);
      for (const l of logs) {
        await client.query(
          `INSERT INTO audit_log (id, timestamp, action, date, details)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO NOTHING`,
          [l.id, l.timestamp || new Date().toISOString(), l.action, l.date || null, l.details || '']
        );
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  getPostgresUrl,
  loadFromPostgres,
  saveToPostgres,
};
