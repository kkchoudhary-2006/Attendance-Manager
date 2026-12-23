'use strict';

const {
  getLocalDateStr,
  getLocalMonthStr,
  isValidDateStr,
  isValidMonthStr,
  isSunday,
  getMonthDates,
  isStaffEligibleOnDate,
  calculateMonthPayroll,
} = require('./logic');
const {
  getStorageMode,
  createEmptyDb,
  loadDb,
  saveDb,
  addAudit,
  generateId,
  normalizeDb,
  autoLockPastDays,
  buildDemoDb,
} = require('./storage');

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(payload);
}

function sendError(res, status, message, code = 'ERROR') {
  sendJson(res, status, { error: message, code });
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  // Vercel sometimes pre-parses req.body as an object
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(req.body.trim() ? JSON.parse(req.body) : {});
    } catch (_) {
      return Promise.reject(new Error('INVALID_JSON'));
    }
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? JSON.parse(text) : {});
      } catch (_) {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildDayResponse(db, dateStr, todayStr) {
  const sun = isSunday(dateStr);
  const isPast = dateStr < todayStr;
  const isToday = dateStr === todayStr;
  const isFuture = dateStr > todayStr;
  const meta = db.dayMeta[dateStr] || { locked: false, lockedAt: null, reason: null, updatedAt: null };
  const locked = Boolean(isPast || meta.locked);
  const records = db.attendance[dateStr] || {};

  const entries = db.staff
    .filter((s) => isStaffEligibleOnDate(s, dateStr))
    .map((s) => ({
      staffId: s.id,
      name: s.name,
      role: s.role || 'Staff',
      phone: s.phone || '',
      payType: s.payType,
      salary: s.salary,
      active: s.active,
      joinDate: s.joinDate,
      status: sun ? 'sunday_off' : records[s.id] || null,
    }));

  const counts = {
    total: entries.length,
    present: sun ? 0 : entries.filter((e) => e.status === 'present').length,
    absent: sun ? 0 : entries.filter((e) => e.status === 'absent').length,
    unmarked: sun ? 0 : entries.filter((e) => !e.status).length,
    sundayPaidOff: sun ? entries.length : 0,
  };

  return {
    date: dateStr,
    today: todayStr,
    isSunday: sun,
    isPast,
    isToday,
    isFuture,
    locked,
    editable: Boolean(isToday && !sun && !meta.locked),
    meta: {
      locked,
      lockedAt: meta.lockedAt || null,
      reason: meta.reason || (isPast ? 'auto' : null),
      updatedAt: meta.updatedAt || null,
    },
    counts,
    entries,
  };
}

function buildMonthMatrix(db, monthStr, todayStr) {
  const dates = getMonthDates(monthStr);
  const days = dates.map((d) => {
    const sun = isSunday(d);
    const meta = db.dayMeta[d] || {};
    const isPast = d < todayStr;
    const isToday = d === todayStr;
    const isFuture = d > todayStr;
    return {
      date: d,
      dayNum: Number(d.slice(8, 10)),
      weekday: new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
        .toLocaleDateString('en-US', { weekday: 'short' }),
      isSunday: sun,
      isPast,
      isToday,
      isFuture,
      locked: Boolean(isPast || meta.locked),
      lockedAt: meta.lockedAt || null,
      reason: meta.reason || (isPast && db.attendance[d] ? 'auto' : null),
    };
  });

  const rows = db.staff
    .filter((s) => s.active || dates.some((d) => isStaffEligibleOnDate(s, d)))
    .map((s) => {
      let present = 0;
      let absent = 0;
      let paidSundays = 0;
      let unmarkedPast = 0;

      const cells = dates.map((d) => {
        if (!isStaffEligibleOnDate(s, d)) {
          return { date: d, status: 'not_joined' };
        }
        if (isSunday(d)) {
          if (d <= todayStr) paidSundays++;
          return { date: d, status: 'sunday_off' };
        }
        if (d > todayStr) {
          return { date: d, status: 'future' };
        }
        const rec = db.attendance[d]?.[s.id] || null;
        if (rec === 'present') {
          present++;
          return { date: d, status: 'present' };
        }
        if (rec === 'absent') {
          absent++;
          return { date: d, status: 'absent' };
        }
        if (d < todayStr) {
          unmarkedPast++;
          return { date: d, status: 'unmarked_past' };
        }
        return { date: d, status: 'unmarked_today' };
      });

      return {
        staffId: s.id,
        name: s.name,
        role: s.role || 'Staff',
        active: s.active,
        joinDate: s.joinDate,
        leftDate: s.leftDate || null,
        summary: { present, absent, paidSundays, unmarkedPast },
        cells,
      };
    });

  return { month: monthStr, today: todayStr, days, rows };
}

async function handleApi(req, res, url) {
  const method = req.method;
  const pathname = url.pathname;
  const storageMode = getStorageMode();
  const db = await loadDb();
  const todayStr = getLocalDateStr();

  // GET /api/state
  if (method === 'GET' && pathname === '/api/state') {
    const todayDay = buildDayResponse(db, todayStr, todayStr);
    const activeStaffCount = db.staff.filter((s) => s.active).length;
    const totalStaffCount = db.staff.length;
    return sendJson(res, 200, {
      today: todayStr,
      currentMonth: getLocalMonthStr(),
      timezone: process.env.SHOP_TIMEZONE || 'Asia/Kolkata',
      storageMode,
      isDemo: db.isDemo,
      settings: db.settings,
      activeStaffCount,
      totalStaffCount,
      todayDay,
      recentAudit: db.auditLog.slice(0, 15),
    });
  }

  // GET /api/attendance/day?date=YYYY-MM-DD
  if (method === 'GET' && pathname === '/api/attendance/day') {
    const dateStr = url.searchParams.get('date') || todayStr;
    if (!isValidDateStr(dateStr)) {
      return sendError(res, 400, 'Invalid date format. Use YYYY-MM-DD.', 'INVALID_DATE');
    }
    return sendJson(res, 200, buildDayResponse(db, dateStr, todayStr));
  }

  // POST /api/attendance/mark
  if (method === 'POST' && pathname === '/api/attendance/mark') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, 400, 'Invalid request body.', e.message);
    }

    const dateStr = body.date || todayStr;
    if (!isValidDateStr(dateStr)) {
      return sendError(res, 400, 'Invalid date format.', 'INVALID_DATE');
    }
    if (dateStr < todayStr) {
      return sendError(
        res,
        403,
        'Past dates are permanently saved and locked. Attendance cannot be changed after the day has passed.',
        'DATE_LOCKED_PAST'
      );
    }
    if (dateStr > todayStr) {
      return sendError(res, 400, 'You can only mark attendance for today.', 'FUTURE_DATE');
    }
    if (isSunday(dateStr)) {
      return sendError(
        res,
        400,
        'Sundays are automatic free paid leave for all staff and cannot be marked absent or present.',
        'SUNDAY_PAID_LEAVE'
      );
    }
    if (db.dayMeta[dateStr]?.locked) {
      return sendError(
        res,
        403,
        "Today's attendance has been finalized and locked. It can no longer be changed.",
        'DATE_LOCKED_MANUAL'
      );
    }

    const updates = Array.isArray(body.marks)
      ? body.marks
      : body.staffId
        ? [{ staffId: body.staffId, status: body.status }]
        : [];

    if (updates.length === 0) {
      return sendError(res, 400, 'No attendance marks provided.', 'NO_MARKS');
    }

    if (!db.attendance[dateStr]) {
      db.attendance[dateStr] = {};
    }

    let applied = 0;
    for (const item of updates) {
      const staff = db.staff.find((s) => s.id === item.staffId);
      if (!staff) {
        return sendError(res, 404, `Staff member not found: ${item.staffId}`, 'STAFF_NOT_FOUND');
      }
      if (!isStaffEligibleOnDate(staff, dateStr)) {
        return sendError(
          res,
          400,
          `${staff.name} is not active/eligible on ${dateStr}.`,
          'STAFF_INELIGIBLE'
        );
      }
      if (item.status === null || item.status === '') {
        delete db.attendance[dateStr][staff.id];
        applied++;
      } else if (item.status === 'present' || item.status === 'absent') {
        db.attendance[dateStr][staff.id] = item.status;
        applied++;
      } else {
        return sendError(res, 400, 'Status must be "present", "absent", or null.', 'INVALID_STATUS');
      }
    }

    const nowIso = new Date().toISOString();
    db.dayMeta[dateStr] = {
      ...(db.dayMeta[dateStr] || {}),
      locked: false,
      lockedAt: null,
      reason: null,
      updatedAt: nowIso,
    };

    if (updates.length > 1) {
      addAudit(db, 'DAY_BULK_UPDATED', dateStr, `Updated attendance for ${applied} staff member(s).`);
    }

    await saveDb(db);
    return sendJson(res, 200, buildDayResponse(db, dateStr, todayStr));
  }

  // POST /api/attendance/lock
  if (method === 'POST' && pathname === '/api/attendance/lock') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, 400, 'Invalid request body.', e.message);
    }

    const dateStr = body.date || todayStr;
    if (!isValidDateStr(dateStr)) {
      return sendError(res, 400, 'Invalid date format.', 'INVALID_DATE');
    }
    if (dateStr < todayStr) {
      return sendError(res, 403, 'Past dates are already permanently locked.', 'DATE_LOCKED_PAST');
    }
    if (dateStr > todayStr) {
      return sendError(res, 400, 'Cannot lock a future date.', 'FUTURE_DATE');
    }
    if (isSunday(dateStr)) {
      return sendError(res, 400, 'Sundays are automatic paid leave and do not need locking.', 'SUNDAY_PAID_LEAVE');
    }
    if (db.dayMeta[dateStr]?.locked) {
      return sendJson(res, 200, buildDayResponse(db, dateStr, todayStr));
    }

    const dayView = buildDayResponse(db, dateStr, todayStr);
    if (dayView.entries.length === 0) {
      return sendError(res, 400, 'Add at least one active staff member before locking attendance.', 'NO_STAFF');
    }
    if (dayView.counts.unmarked > 0 && !body.allowPartial) {
      return sendError(
        res,
        400,
        `Please mark all staff members before locking (${dayView.counts.unmarked} unmarked remaining).`,
        'UNMARKED_STAFF'
      );
    }

    const nowIso = new Date().toISOString();
    db.dayMeta[dateStr] = {
      locked: true,
      lockedAt: nowIso,
      reason: 'manual',
      updatedAt: nowIso,
    };
    addAudit(
      db,
      'DAY_LOCKED',
      dateStr,
      `Locked attendance permanently (${dayView.counts.present} Present, ${dayView.counts.absent} Absent, ${dayView.counts.unmarked} Unmarked).`
    );
    await saveDb(db);
    return sendJson(res, 200, buildDayResponse(db, dateStr, todayStr));
  }

  // GET /api/attendance/month?month=YYYY-MM
  if (method === 'GET' && pathname === '/api/attendance/month') {
    const monthStr = url.searchParams.get('month') || getLocalMonthStr();
    if (!isValidMonthStr(monthStr)) {
      return sendError(res, 400, 'Invalid month format. Use YYYY-MM.', 'INVALID_MONTH');
    }
    return sendJson(res, 200, buildMonthMatrix(db, monthStr, todayStr));
  }

  // GET /api/payroll?month=YYYY-MM
  if (method === 'GET' && pathname === '/api/payroll') {
    const monthStr = url.searchParams.get('month') || getLocalMonthStr();
    if (!isValidMonthStr(monthStr)) {
      return sendError(res, 400, 'Invalid month format. Use YYYY-MM.', 'INVALID_MONTH');
    }
    return sendJson(res, 200, {
      ...calculateMonthPayroll(db, monthStr, todayStr),
      currencySymbol: db.settings.currencySymbol,
      shopName: db.settings.shopName,
    });
  }

  // GET /api/payroll/export?month=YYYY-MM
  if (method === 'GET' && pathname === '/api/payroll/export') {
    const monthStr = url.searchParams.get('month') || getLocalMonthStr();
    if (!isValidMonthStr(monthStr)) {
      return sendError(res, 400, 'Invalid month format. Use YYYY-MM.', 'INVALID_MONTH');
    }
    const payroll = calculateMonthPayroll(db, monthStr, todayStr);
    const headers = [
      'Staff Name',
      'Role',
      'Phone',
      'Status',
      'Join Date',
      'Pay Type',
      'Base Salary/Wage',
      'Per-Day Rate',
      'Present Days',
      'Absent Days',
      'Paid Sundays (To Date)',
      'Total Paid Days (To Date)',
      'Unmarked Past Days',
      'Absent Deduction',
      'Earned Salary (To Date)',
      'Projected Full Month Salary',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const r of payroll.rows) {
      lines.push(
        [
          r.name,
          r.role,
          r.phone,
          r.active ? 'Active' : 'Archived',
          r.joinDate,
          r.payType === 'monthly' ? 'Monthly' : 'Daily',
          r.baseSalary,
          r.perDayRate,
          r.presentDays,
          r.absentDays,
          r.paidSundaysToDate,
          r.paidDaysToDate,
          r.unmarkedPastDays,
          r.absentDeduction,
          r.earnedToDate,
          r.projectedFullMonth,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    const filename = `payroll-${monthStr}.csv`;
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    });
    return res.end('\uFEFF' + lines.join('\r\n'));
  }

  // GET /api/staff
  if (method === 'GET' && pathname === '/api/staff') {
    return sendJson(res, 200, { staff: db.staff });
  }

  // POST /api/staff
  if (method === 'POST' && pathname === '/api/staff') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, 400, 'Invalid request body.', e.message);
    }

    const name = String(body.name || '').trim();
    const role = String(body.role || '').trim() || 'Staff';
    const phone = String(body.phone || '').trim().slice(0, 20);
    const payType = body.payType === 'daily' ? 'daily' : 'monthly';
    const salary = Number(body.salary);
    const joinDate = body.joinDate ? String(body.joinDate).trim() : todayStr;

    if (!name || name.length > 80) {
      return sendError(res, 400, 'Please enter a valid staff name (1–80 characters).', 'INVALID_NAME');
    }
    if (!Number.isFinite(salary) || salary < 0 || salary > 10000000) {
      return sendError(res, 400, 'Please enter a valid salary/wage amount.', 'INVALID_SALARY');
    }
    if (!isValidDateStr(joinDate)) {
      return sendError(res, 400, 'Please enter a valid joining date.', 'INVALID_JOIN_DATE');
    }

    const staffMember = {
      id: generateId('stf'),
      name,
      role: role.slice(0, 60),
      phone,
      payType,
      salary: Math.round(salary * 100) / 100,
      joinDate,
      active: true,
      leftDate: null,
      createdAt: new Date().toISOString(),
    };

    db.staff.push(staffMember);
    addAudit(
      db,
      'STAFF_ADDED',
      todayStr,
      `Added ${staffMember.name} (${staffMember.role}, ${staffMember.payType === 'monthly' ? `${db.settings.currencySymbol}${staffMember.salary}/mo` : `${db.settings.currencySymbol}${staffMember.salary}/day`}).`
    );
    await saveDb(db);
    return sendJson(res, 201, { staff: staffMember });
  }

  // PUT /api/staff/:id
  const staffMatch = pathname.match(/^\/api\/staff\/([^/]+)$/);
  if (method === 'PUT' && staffMatch) {
    const id = decodeURIComponent(staffMatch[1]);
    const member = db.staff.find((s) => s.id === id);
    if (!member) {
      return sendError(res, 404, 'Staff member not found.', 'STAFF_NOT_FOUND');
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, 400, 'Invalid request body.', e.message);
    }

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name || name.length > 80) {
        return sendError(res, 400, 'Invalid staff name.', 'INVALID_NAME');
      }
      member.name = name;
    }
    if (body.role !== undefined) {
      member.role = String(body.role).trim().slice(0, 60) || 'Staff';
    }
    if (body.phone !== undefined) {
      member.phone = String(body.phone).trim().slice(0, 20);
    }
    if (body.payType !== undefined) {
      member.payType = body.payType === 'daily' ? 'daily' : 'monthly';
    }
    if (body.salary !== undefined) {
      const salary = Number(body.salary);
      if (!Number.isFinite(salary) || salary < 0 || salary > 10000000) {
        return sendError(res, 400, 'Invalid salary amount.', 'INVALID_SALARY');
      }
      member.salary = Math.round(salary * 100) / 100;
    }
    if (body.joinDate !== undefined) {
      const joinDate = String(body.joinDate).trim();
      if (!isValidDateStr(joinDate)) {
        return sendError(res, 400, 'Invalid joining date.', 'INVALID_JOIN_DATE');
      }
      member.joinDate = joinDate;
    }

    addAudit(db, 'STAFF_UPDATED', todayStr, `Updated details for ${member.name}.`);
    await saveDb(db);
    return sendJson(res, 200, { staff: member });
  }

  // POST /api/staff/:id/archive
  const archiveMatch = pathname.match(/^\/api\/staff\/([^/]+)\/archive$/);
  if (method === 'POST' && archiveMatch) {
    const id = decodeURIComponent(archiveMatch[1]);
    const member = db.staff.find((s) => s.id === id);
    if (!member) {
      return sendError(res, 404, 'Staff member not found.', 'STAFF_NOT_FOUND');
    }
    member.active = false;
    member.leftDate = todayStr;
    addAudit(db, 'STAFF_ARCHIVED', todayStr, `Archived ${member.name}. Past attendance & salary history preserved.`);
    await saveDb(db);
    return sendJson(res, 200, { staff: member });
  }

  // POST /api/staff/:id/restore
  const restoreMatch = pathname.match(/^\/api\/staff\/([^/]+)\/restore$/);
  if (method === 'POST' && restoreMatch) {
    const id = decodeURIComponent(restoreMatch[1]);
    const member = db.staff.find((s) => s.id === id);
    if (!member) {
      return sendError(res, 404, 'Staff member not found.', 'STAFF_NOT_FOUND');
    }
    member.active = true;
    member.leftDate = null;
    addAudit(db, 'STAFF_RESTORED', todayStr, `Reactivated ${member.name}.`);
    await saveDb(db);
    return sendJson(res, 200, { staff: member });
  }

  // PUT /api/settings
  if (method === 'PUT' && pathname === '/api/settings') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, 400, 'Invalid request body.', e.message);
    }
    if (body.shopName !== undefined) {
      const s = String(body.shopName).trim();
      if (!s) return sendError(res, 400, 'Shop name cannot be empty.', 'INVALID_SHOP_NAME');
      db.settings.shopName = s.slice(0, 80);
    }
    if (body.currencySymbol !== undefined) {
      const c = String(body.currencySymbol).trim();
      if (!c) return sendError(res, 400, 'Currency symbol cannot be empty.', 'INVALID_CURRENCY');
      db.settings.currencySymbol = c.slice(0, 6);
    }
    db.settings.sundayPaidLeave = true;
    addAudit(db, 'SETTINGS_UPDATED', todayStr, `Updated shop settings (${db.settings.shopName}, ${db.settings.currencySymbol}).`);
    await saveDb(db);
    return sendJson(res, 200, { settings: db.settings });
  }

  // GET /api/audit
  if (method === 'GET' && pathname === '/api/audit') {
    return sendJson(res, 200, { auditLog: db.auditLog });
  }

  // GET /api/backup
  if (method === 'GET' && pathname === '/api/backup') {
    const filename = `attendance-backup-${todayStr}.json`;
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    });
    return res.end(JSON.stringify(db, null, 2));
  }

  // POST /api/backup/restore
  if (method === 'POST' && pathname === '/api/backup/restore') {
    let body;
    try {
      body = await readJsonBody(req, 5 * 1024 * 1024);
    } catch (e) {
      return sendError(res, 400, 'Invalid JSON backup file.', e.message);
    }
    if (!body || typeof body !== 'object' || !Array.isArray(body.staff)) {
      return sendError(res, 400, 'Invalid backup structure. Expected a valid attendance backup JSON.', 'INVALID_BACKUP');
    }
    const restored = normalizeDb(body);
    autoLockPastDays(restored, todayStr);
    addAudit(restored, 'BACKUP_RESTORED', todayStr, `Restored backup with ${restored.staff.length} staff record(s).`);
    await saveDb(restored);
    return sendJson(res, 200, { ok: true, staffCount: restored.staff.length });
  }

  // POST /api/demo/load
  if (method === 'POST' && pathname === '/api/demo/load') {
    const demo = buildDemoDb(todayStr);
    await saveDb(demo);
    return sendJson(res, 200, { ok: true, isDemo: true });
  }

  // POST /api/demo/clear
  if (method === 'POST' && pathname === '/api/demo/clear') {
    const empty = createEmptyDb();
    await saveDb(empty);
    return sendJson(res, 200, { ok: true, isDemo: false });
  }

  return sendError(res, 404, 'API endpoint not found.', 'NOT_FOUND');
}

module.exports = {
  handleApi,
  sendError,
  sendJson,
};
