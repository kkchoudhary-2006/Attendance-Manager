'use strict';

const DEFAULT_TIMEZONE = process.env.SHOP_TIMEZONE || 'Asia/Kolkata';

/**
 * Format a Date object as YYYY-MM-DD in the shop's configured timezone
 * (defaults to Asia/Kolkata so Vercel's UTC clock never shifts dates).
 */
function getLocalDateStr(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch (_) {
    // Fallback to runtime local clock if invalid timezone env var is passed
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalMonthStr(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  return getLocalDateStr(date, timeZone).slice(0, 7);
}

function isValidDateStr(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function isValidMonthStr(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}$/.test(str)) return false;
  const [, m] = str.split('-').map(Number);
  return m >= 1 && m <= 12;
}

function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function isSunday(dateStr) {
  return parseLocalDate(dateStr).getDay() === 0;
}

function getDaysInMonth(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function getMonthDates(monthStr) {
  const count = getDaysInMonth(monthStr);
  const dates = [];
  for (let d = 1; d <= count; d++) {
    dates.push(`${monthStr}-${String(d).padStart(2, '0')}`);
  }
  return dates;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function isStaffEligibleOnDate(staff, dateStr) {
  if (!staff || !staff.joinDate) return false;
  if (dateStr < staff.joinDate) return false;
  if (!staff.active && staff.leftDate && dateStr > staff.leftDate) return false;
  return true;
}

/**
 * Compute monthly salary breakdown for a single staff member.
 *
 * Rules:
 * - Sundays are automatic FREE PAID LEAVE for eligible staff (joinDate <= sunday <= leftDate).
 * - Monthly salary: perDayRate = salary / daysInMonth.
 *   - Paid days so far = presentDays + paidSundaysToDate.
 *   - Earned to date = paidDaysToDate * perDayRate.
 *   - Absent deduction = absentDays * perDayRate.
 *   - Projected full month = (eligibleDaysInMonth - absentDays) * perDayRate.
 * - Daily wage: perDayRate = salary.
 *   - Paid days so far = presentDays + paidSundaysToDate.
 *   - Earned to date = paidDaysToDate * perDayRate.
 *   - Absent deduction (unpaid value) = absentDays * perDayRate.
 *   - Projected full month = (eligibleDaysInMonth - absentDays) * perDayRate.
 */
function calculateStaffPayroll(staff, monthStr, attendance, todayStr) {
  const dates = getMonthDates(monthStr);
  const daysInMonth = dates.length;
  const isMonthly = staff.payType === 'monthly';
  const baseSalary = Number(staff.salary) || 0;
  const perDayRate = isMonthly ? baseSalary / daysInMonth : baseSalary;

  let eligibleDaysInMonth = 0;
  let eligibleDaysToDate = 0;
  let presentDays = 0;
  let absentDays = 0;
  let paidSundaysToDate = 0;
  let paidSundaysTotal = 0;
  let unmarkedPastDays = 0;
  let unmarkedToday = 0;
  let futureWorkingDays = 0;

  for (const dateStr of dates) {
    if (!isStaffEligibleOnDate(staff, dateStr)) continue;
    eligibleDaysInMonth++;

    const sun = isSunday(dateStr);
    const isPast = dateStr < todayStr;
    const isToday = dateStr === todayStr;
    const isFuture = dateStr > todayStr;

    if (sun) {
      paidSundaysTotal++;
      if (!isFuture) {
        paidSundaysToDate++;
        eligibleDaysToDate++;
      }
      continue;
    }

    if (!isFuture) {
      eligibleDaysToDate++;
    } else {
      futureWorkingDays++;
      continue;
    }

    const dayRecords = attendance[dateStr] || {};
    const status = dayRecords[staff.id];

    if (status === 'present') {
      presentDays++;
    } else if (status === 'absent') {
      absentDays++;
    } else if (isPast) {
      unmarkedPastDays++;
    } else if (isToday) {
      unmarkedToday++;
    }
  }

  const paidDaysToDate = presentDays + paidSundaysToDate;
  const earnedToDate = roundMoney(paidDaysToDate * perDayRate);
  const absentDeduction = roundMoney(absentDays * perDayRate);
  const unmarkedPastValue = roundMoney(unmarkedPastDays * perDayRate);
  const fullMonthBase = roundMoney(eligibleDaysInMonth * perDayRate);
  const projectedFullMonth = roundMoney(Math.max(0, (eligibleDaysInMonth - absentDays) * perDayRate));

  const markedWorkingDays = presentDays + absentDays;
  const attendancePercent =
    markedWorkingDays > 0 ? Math.round((presentDays / markedWorkingDays) * 100) : null;

  return {
    staffId: staff.id,
    name: staff.name,
    role: staff.role || 'Staff',
    phone: staff.phone || '',
    active: Boolean(staff.active),
    joinDate: staff.joinDate,
    leftDate: staff.leftDate || null,
    payType: isMonthly ? 'monthly' : 'daily',
    baseSalary: roundMoney(baseSalary),
    perDayRate: roundMoney(perDayRate),
    daysInMonth,
    eligibleDaysInMonth,
    eligibleDaysToDate,
    presentDays,
    absentDays,
    paidSundaysToDate,
    paidSundaysTotal,
    paidDaysToDate,
    unmarkedPastDays,
    unmarkedToday,
    futureWorkingDays,
    earnedToDate,
    absentDeduction,
    unmarkedPastValue,
    fullMonthBase,
    projectedFullMonth,
    attendancePercent,
  };
}

function calculateMonthPayroll(db, monthStr, todayStr) {
  const rows = db.staff
    .map((staff) => calculateStaffPayroll(staff, monthStr, db.attendance, todayStr))
    .filter((row) => row.eligibleDaysInMonth > 0 || row.active);

  const summary = rows.reduce(
    (acc, r) => {
      acc.staffCount += 1;
      acc.totalEarnedToDate = roundMoney(acc.totalEarnedToDate + r.earnedToDate);
      acc.totalProjectedFullMonth = roundMoney(acc.totalProjectedFullMonth + r.projectedFullMonth);
      acc.totalAbsentDeductions = roundMoney(acc.totalAbsentDeductions + r.absentDeduction);
      acc.totalPresentDays += r.presentDays;
      acc.totalAbsentDays += r.absentDays;
      acc.totalPaidSundaysToDate += r.paidSundaysToDate;
      acc.totalPaidSundaysFull += r.paidSundaysTotal;
      acc.totalUnmarkedPastDays += r.unmarkedPastDays;
      return acc;
    },
    {
      staffCount: 0,
      totalEarnedToDate: 0,
      totalProjectedFullMonth: 0,
      totalAbsentDeductions: 0,
      totalPresentDays: 0,
      totalAbsentDays: 0,
      totalPaidSundaysToDate: 0,
      totalPaidSundaysFull: 0,
      totalUnmarkedPastDays: 0,
    }
  );

  return { month: monthStr, today: todayStr, summary, rows };
}

module.exports = {
  getLocalDateStr,
  getLocalMonthStr,
  isValidDateStr,
  isValidMonthStr,
  parseLocalDate,
  isSunday,
  getDaysInMonth,
  getMonthDates,
  roundMoney,
  isStaffEligibleOnDate,
  calculateStaffPayroll,
  calculateMonthPayroll,
};
