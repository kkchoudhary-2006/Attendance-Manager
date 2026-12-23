'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { getLocalDateStr, getMonthDates, isSunday, getLocalMonthStr } = require('./logic');
const { getPostgresUrl, loadFromPostgres, saveToPostgres } = require('./postgres');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'attendance.json');
const REDIS_KEY = process.env.ATTENDANCE_REDIS_KEY || 'attendance_manager_db_v1';

function getRedisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  if (url && token) {
    return { url: url.replace(/\/+$/, ''), token };
  }
  return null;
}

function getStorageMode() {
  if (getPostgresUrl()) return 'postgres';
  if (getRedisConfig()) return 'redis';
  if (process.env.VERCEL) return 'unconfigured';
  return 'file';
}

function createEmptyDb() {
  return {
    version: 1,
    isDemo: false,
    settings: {
      shopName: 'My Shop',
      currencySymbol: '₹',
      sundayPaidLeave: true,
    },
    staff: [],
    attendance: {}, // { 'YYYY-MM-DD': { [staffId]: 'present' | 'absent' } }
    dayMeta: {},    // { 'YYYY-MM-DD': { locked: boolean, lockedAt: string, reason: 'manual'|'auto', updatedAt: string } }
    auditLog: [],   // [{ id, timestamp, action, date, details }]
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeDbAtomic(db) {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function normalizeDb(raw) {
  const base = createEmptyDb();
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: 1,
    isDemo: Boolean(raw.isDemo),
    settings: {
      shopName:
        typeof raw.settings?.shopName === 'string' && raw.settings.shopName.trim()
          ? raw.settings.shopName.trim().slice(0, 80)
          : base.settings.shopName,
      currencySymbol:
        typeof raw.settings?.currencySymbol === 'string' && raw.settings.currencySymbol.trim()
          ? raw.settings.currencySymbol.trim().slice(0, 6)
          : base.settings.currencySymbol,
      sundayPaidLeave: true,
    },
    staff: Array.isArray(raw.staff) ? raw.staff : [],
    attendance: raw.attendance && typeof raw.attendance === 'object' ? raw.attendance : {},
    dayMeta: raw.dayMeta && typeof raw.dayMeta === 'object' ? raw.dayMeta : {},
    auditLog: Array.isArray(raw.auditLog) ? raw.auditLog : [],
  };
}

/**
 * Automatically lock any past date (< today) so the rule
 * "after that day it cannot be changed" is permanently persisted.
 */
function autoLockPastDays(db, todayStr) {
  let changed = false;
  const nowIso = new Date().toISOString();
  const allDates = new Set([...Object.keys(db.attendance), ...Object.keys(db.dayMeta)]);
  const sortedPast = [...allDates].filter((d) => d < todayStr).sort();

  for (const dateStr of sortedPast) {
    const meta = db.dayMeta[dateStr];
    if (!meta || !meta.locked) {
      db.dayMeta[dateStr] = {
        ...(meta || {}),
        locked: true,
        lockedAt: meta?.lockedAt || nowIso,
        reason: meta?.reason || 'auto',
      };
      addAudit(db, 'DAY_AUTO_LOCKED', dateStr, 'Automatically locked after day ended.');
      changed = true;
    }
  }
  return changed;
}

async function redisCommand(commandArray) {
  const cfg = getRedisConfig();
  if (!cfg) {
    const err = new Error('Persistent cloud storage is not configured yet.');
    err.code = 'STORAGE_UNCONFIGURED';
    throw err;
  }
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commandArray),
    cache: 'no-store',
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload.error) {
    throw new Error(payload.error || `Redis REST error (${res.status})`);
  }
  return payload.result;
}

async function loadDb() {
  const mode = getStorageMode();
  const todayStr = getLocalDateStr();

  if (mode === 'postgres') {
    const db = await loadFromPostgres();
    if (autoLockPastDays(db, todayStr)) {
      await saveToPostgres(db);
    }
    return db;
  }

  if (mode === 'redis') {
    const rawStr = await redisCommand(['GET', REDIS_KEY]);
    const db = rawStr ? normalizeDb(JSON.parse(rawStr)) : createEmptyDb();
    if (!rawStr) {
      await redisCommand(['SET', REDIS_KEY, JSON.stringify(db)]);
    } else if (autoLockPastDays(db, todayStr)) {
      await redisCommand(['SET', REDIS_KEY, JSON.stringify(db)]);
    }
    return db;
  }

  if (mode === 'unconfigured') {
    // Return empty DB for safe read-only preview on Vercel before Redis is attached
    return createEmptyDb();
  }

  // Local disk mode
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const empty = createEmptyDb();
    writeDbAtomic(empty);
    return empty;
  }
  try {
    const content = fs.readFileSync(DB_FILE, 'utf8');
    const db = normalizeDb(JSON.parse(content));
    if (autoLockPastDays(db, todayStr)) {
      writeDbAtomic(db);
    }
    return db;
  } catch (err) {
    console.error('Failed to read database, backing up corrupted file:', err);
    const backupPath = `${DB_FILE}.corrupt.${Date.now()}.bak`;
    try {
      fs.copyFileSync(DB_FILE, backupPath);
    } catch (_) {}
    const empty = createEmptyDb();
    writeDbAtomic(empty);
    return empty;
  }
}

async function saveDb(db) {
  const mode = getStorageMode();
  if (mode === 'postgres') {
    await saveToPostgres(db);
    return;
  }
  if (mode === 'redis') {
    await redisCommand(['SET', REDIS_KEY, JSON.stringify(db)]);
    return;
  }
  if (mode === 'unconfigured') {
    const err = new Error(
      'Cloud database not connected yet. In Vercel Dashboard → Storage → add Neon Postgres (or Upstash Redis), connect it to this project, and redeploy.'
    );
    err.status = 503;
    err.code = 'STORAGE_UNCONFIGURED';
    throw err;
  }
  writeDbAtomic(db);
}

function addAudit(db, action, date, details) {
  db.auditLog.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action,
    date: date || null,
    details,
  });
  if (db.auditLog.length > 500) {
    db.auditLog = db.auditLog.slice(0, 500);
  }
}

function generateId(prefix = 'stf') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function buildDemoDb(todayStr = getLocalDateStr()) {
  const db = createEmptyDb();
  db.isDemo = true;
  db.settings = {
    shopName: 'Sunrise General Store',
    currencySymbol: '₹',
    sundayPaidLeave: true,
  };

  const monthStr = todayStr.slice(0, 7) || getLocalMonthStr();
  const firstOfMonth = `${monthStr}-01`;
  const midJoinDay = Number(todayStr.slice(8, 10)) > 10 ? `${monthStr}-08` : firstOfMonth;

  db.staff = [
    {
      id: 'stf_demo1',
      name: 'Rajesh Sharma',
      role: 'Store Manager',
      phone: '9876543210',
      payType: 'monthly',
      salary: 18000,
      joinDate: firstOfMonth,
      active: true,
      leftDate: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stf_demo2',
      name: 'Priya Nair',
      role: 'Billing Cashier',
      phone: '9820112233',
      payType: 'monthly',
      salary: 14500,
      joinDate: firstOfMonth,
      active: true,
      leftDate: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stf_demo3',
      name: 'Amit Verma',
      role: 'Sales Associate',
      phone: '9911223344',
      payType: 'daily',
      salary: 550,
      joinDate: firstOfMonth,
      active: true,
      leftDate: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stf_demo4',
      name: 'Sunita Devi',
      role: 'Stock Helper',
      phone: '9765432109',
      payType: 'daily',
      salary: 480,
      joinDate: firstOfMonth,
      active: true,
      leftDate: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stf_demo5',
      name: 'Karan Patel',
      role: 'Delivery Executive',
      phone: '9845098450',
      payType: 'monthly',
      salary: 12000,
      joinDate: midJoinDay,
      active: true,
      leftDate: null,
      createdAt: new Date().toISOString(),
    },
  ];

  const dates = getMonthDates(monthStr);
  const nowIso = new Date().toISOString();

  dates.forEach((dateStr, idx) => {
    if (dateStr >= todayStr) return;
    if (isSunday(dateStr)) return;

    const record = {};
    db.staff.forEach((s, sIdx) => {
      if (dateStr < s.joinDate) return;
      const isAbsent =
        (sIdx === 1 && idx % 11 === 4) ||
        (sIdx === 2 && idx % 7 === 2) ||
        (sIdx === 3 && idx % 9 === 5) ||
        (sIdx === 4 && idx % 8 === 3);
      record[s.id] = isAbsent ? 'absent' : 'present';
    });

    if (Object.keys(record).length > 0) {
      db.attendance[dateStr] = record;
      db.dayMeta[dateStr] = {
        locked: true,
        lockedAt: `${dateStr}T23:59:59.000Z`,
        reason: idx % 2 === 0 ? 'manual' : 'auto',
        updatedAt: nowIso,
      };
    }
  });

  addAudit(db, 'DEMO_LOADED', todayStr, 'Loaded sample shop staff and locked past attendance for current month.');
  return db;
}

module.exports = {
  DB_FILE,
  getStorageMode,
  createEmptyDb,
  loadDb,
  saveDb,
  addAudit,
  generateId,
  normalizeDb,
  autoLockPastDays,
  buildDemoDb,
};
