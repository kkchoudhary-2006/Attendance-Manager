import { api } from './api.js';
import {
  escapeHtml,
  getInitials,
  formatMoney,
  formatLongDate,
  formatShortDate,
  formatMonthLabel,
  shiftMonth,
  formatTimestamp,
  toast,
  openModal,
} from './utils.js';

const ICONS = {
  check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
  sunSm: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  download: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  upload: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  printer: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  users: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  chevLeft: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
  chevRight: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
  alert: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  fileText: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
};

const state = {
  view: 'today',
  today: null,
  currentMonth: null,
  selectedMonth: null,
  storageMode: 'file',
  isDemo: false,
  settings: { shopName: 'My Shop', currencySymbol: '₹', sundayPaidLeave: true },
  activeStaffCount: 0,
  todayDay: null,
  staff: [],
  matrix: null,
  payroll: null,
  auditLog: [],
  searchToday: '',
  searchStaff: '',
  staffFilter: 'active',
};

const viewContainer = document.getElementById('viewContainer');

function updateChrome() {
  document.getElementById('sidebarShopName').textContent = state.settings.shopName;
  document.getElementById('mobileShopName').textContent = state.settings.shopName;
  document.getElementById('navStaffCount').textContent = state.activeStaffCount;
  if (state.today) {
    document.getElementById('mobileDateLabel').textContent = formatShortDate(state.today);
  }
  const storageBanner = document.getElementById('storageBanner');
  if (storageBanner) {
    storageBanner.classList.toggle('hidden', state.storageMode !== 'unconfigured');
  }
  const demoBanner = document.getElementById('demoBanner');
  demoBanner.classList.toggle('hidden', !state.isDemo);

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });
}

async function refreshState() {
  const data = await api.getState();
  state.today = data.today;
  state.currentMonth = data.currentMonth;
  if (!state.selectedMonth) state.selectedMonth = data.currentMonth;
  state.storageMode = data.storageMode || 'file';
  state.isDemo = data.isDemo;
  state.settings = data.settings;
  state.activeStaffCount = data.activeStaffCount;
  state.todayDay = data.todayDay;
  updateChrome();
}

async function switchView(view) {
  state.view = view;
  updateChrome();
  viewContainer.innerHTML = '<div class="loading-state">Loading…</div>';
  try {
    if (view === 'today') {
      await refreshState();
      renderTodayView();
    } else if (view === 'history') {
      state.matrix = await api.getMonthMatrix(state.selectedMonth);
      renderHistoryView();
    } else if (view === 'payroll') {
      state.payroll = await api.getPayroll(state.selectedMonth);
      renderPayrollView();
    } else if (view === 'staff') {
      const res = await api.getStaff();
      state.staff = res.staff;
      state.activeStaffCount = res.staff.filter((s) => s.active).length;
      updateChrome();
      renderStaffView();
    } else if (view === 'settings') {
      await refreshState();
      const res = await api.getAudit();
      state.auditLog = res.auditLog;
      renderSettingsView();
    }
  } catch (err) {
    viewContainer.innerHTML = `<div class="card card-pad"><p style="color:#b91c1c;margin:0;">${escapeHtml(err.message)}</p></div>`;
    toast(err.message, 'error');
  }
}

/* ==================== TODAY'S ROLL CALL ==================== */

function renderTodayView() {
  const day = state.todayDay;
  const cur = state.settings.currencySymbol;
  const filteredEntries = day.entries.filter((e) => {
    const q = state.searchToday.trim().toLowerCase();
    if (!q) return true;
    return e.name.toLowerCase().includes(q) || e.role.toLowerCase().includes(q);
  });

  const hasStaff = day.entries.length > 0;
  const pctPresent = day.counts.total ? Math.round((day.counts.present / day.counts.total) * 100) : 0;
  const pctAbsent = day.counts.total ? Math.round((day.counts.absent / day.counts.total) * 100) : 0;
  const markedCount = day.counts.present + day.counts.absent;

  let bannerHtml = '';
  if (day.isSunday) {
    bannerHtml = `
      <div class="sunday-hero">
        <div class="sunday-icon">${ICONS.sun}</div>
        <h2>Today is Sunday — Paid Free Leave</h2>
        <p>Sundays are automatically treated as paid day off for all ${day.counts.total} active staff member${day.counts.total === 1 ? '' : 's'}. No attendance marking is needed and full pay is credited automatically.</p>
        <div class="empty-actions">
          <button class="btn btn-secondary" id="goHistoryBtn" type="button">View Monthly Sheet</button>
          <button class="btn btn-primary" id="goPayrollBtn" type="button">View Salary &amp; Payroll</button>
        </div>
      </div>
    `;
  } else if (day.locked) {
    const lockNote = day.meta.reason === 'manual'
      ? `Finalized &amp; locked on ${escapeHtml(formatTimestamp(day.meta.lockedAt))}`
      : 'Locked automatically after day ended';
    bannerHtml = `
      <div class="status-banner locked">
        <div class="banner-left">
          ${ICONS.lock}
          <span><strong>Today's attendance is permanently locked.</strong> ${lockNote}. Records can no longer be changed.</span>
        </div>
        <span class="badge badge-locked">${ICONS.lock} Read Only</span>
      </div>
    `;
  } else if (hasStaff) {
    bannerHtml = `
      <div class="status-banner open">
        <div class="banner-left">
          ${ICONS.unlock}
          <span><strong>Open for today only</strong> — changes save immediately and lock permanently at midnight, or click <em>Finalize &amp; Lock</em> when done.</span>
        </div>
        <button class="btn btn-dark btn-sm" id="lockDayBtn" type="button">${ICONS.lock} Finalize &amp; Lock Today</button>
      </div>
    `;
  }

  let bodyHtml = '';
  if (!hasStaff) {
    bodyHtml = `
      <div class="card">
        <div class="empty-state">
          <div class="empty-icon">${ICONS.users}</div>
          <h3>Add your shop staff to get started</h3>
          <p>Add any number of staff members with monthly salary or daily wage. Then mark them Present or Absent each morning — past days lock automatically and Sundays stay paid leave.</p>
          <div class="empty-actions">
            <button class="btn btn-primary" id="emptyAddStaffBtn" type="button">${ICONS.plus} Add First Staff Member</button>
            <button class="btn btn-secondary" id="loadDemoBtn" type="button">Try with Sample Data</button>
          </div>
        </div>
      </div>
    `;
  } else if (day.isSunday) {
    bodyHtml = `
      <div class="card">
        <div class="toolbar">
          <div style="font-weight:600;color:var(--text);">Staff on Paid Sunday Leave (${day.counts.total})</div>
          <span class="badge badge-sunday">${ICONS.sunSm} Paid Leave</span>
        </div>
        <div class="roll-list">
          ${day.entries.map((e) => `
            <div class="roll-row">
              <div class="staff-identity">
                <div class="avatar">${escapeHtml(getInitials(e.name))}</div>
                <div>
                  <div class="staff-name">${escapeHtml(e.name)}</div>
                  <div class="staff-meta">
                    <span>${escapeHtml(e.role)}</span>
                    <span>•</span>
                    <span>${e.payType === 'monthly' ? `${formatMoney(e.salary, cur)}/mo` : `${formatMoney(e.salary, cur)}/day`}</span>
                  </div>
                </div>
              </div>
              <span class="badge badge-sunday">${ICONS.sunSm} Paid Off</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="card">
        <div class="toolbar">
          <div class="search-input">
            ${ICONS.search}
            <input type="search" id="searchTodayInput" placeholder="Search staff by name or role…" value="${escapeHtml(state.searchToday)}" />
          </div>
          <div class="toolbar-right">
            ${day.editable ? `
              <button class="btn btn-secondary btn-sm" id="markAllPresentBtn" type="button">${ICONS.check} Mark All Present</button>
            ` : ''}
          </div>
        </div>
        <div class="roll-list">
          ${filteredEntries.length === 0 ? `
            <div class="empty-state" style="padding:32px;">
              <p style="margin:0;">No staff match "${escapeHtml(state.searchToday)}".</p>
            </div>
          ` : filteredEntries.map((e) => `
            <div class="roll-row">
              <div class="staff-identity">
                <div class="avatar">${escapeHtml(getInitials(e.name))}</div>
                <div>
                  <div class="staff-name">${escapeHtml(e.name)}</div>
                  <div class="staff-meta">
                    <span>${escapeHtml(e.role)}</span>
                    <span>•</span>
                    <span>${e.payType === 'monthly' ? `${formatMoney(e.salary, cur)}/mo` : `${formatMoney(e.salary, cur)}/day`}</span>
                    ${!e.status && !day.locked ? '<span class="badge badge-warn">Not marked yet</span>' : ''}
                  </div>
                </div>
              </div>
              <div class="mark-group">
                <button
                  class="mark-btn present ${e.status === 'present' ? 'active' : ''}"
                  type="button"
                  data-mark-staff="${escapeHtml(e.staffId)}"
                  data-mark-status="present"
                  ${day.editable ? '' : 'disabled'}
                >
                  ${ICONS.check} Present
                </button>
                <button
                  class="mark-btn absent ${e.status === 'absent' ? 'active' : ''}"
                  type="button"
                  data-mark-staff="${escapeHtml(e.staffId)}"
                  data-mark-status="absent"
                  ${day.editable ? '' : 'disabled'}
                >
                  ${ICONS.x} Absent
                </button>
              </div>
            </div>
          `).join('')}
        </div>
        <div class="progress-wrap">
          <div style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">
            Marked: ${markedCount} / ${day.counts.total} staff
          </div>
          <div class="progress-track" aria-label="Attendance progress">
            <div class="progress-seg present" style="width:${pctPresent}%"></div>
            <div class="progress-seg absent" style="width:${pctAbsent}%"></div>
          </div>
          <div style="font-size:12px;color:var(--text-muted);">
            ${day.counts.present} Present • ${day.counts.absent} Absent • ${day.counts.unmarked} Pending
          </div>
        </div>
      </div>
    `;
  }

  viewContainer.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Today's Roll Call</h1>
        <p class="page-subtitle">${escapeHtml(formatLongDate(day.date))}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="addStaffHeaderBtn" type="button">${ICONS.plus} Add Staff</button>
      </div>
    </div>

    ${hasStaff ? `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Active Staff</div>
          <div class="stat-value">${day.counts.total}</div>
          <div class="stat-meta">Eligible today</div>
        </div>
        <div class="stat-card present">
          <div class="stat-label">${day.isSunday ? 'Paid Sunday Off' : 'Present Today'}</div>
          <div class="stat-value">${day.isSunday ? day.counts.sundayPaidOff : day.counts.present}</div>
          <div class="stat-meta">${day.isSunday ? 'Automatic paid leave' : 'Full day counted'}</div>
        </div>
        <div class="stat-card absent">
          <div class="stat-label">Absent Today</div>
          <div class="stat-value">${day.counts.absent}</div>
          <div class="stat-meta">${day.isSunday ? 'No deductions on Sunday' : 'Deducted from salary'}</div>
        </div>
        <div class="stat-card ${day.isSunday ? 'sunday' : ''}">
          <div class="stat-label">${day.locked ? 'Day Status' : 'Pending'}</div>
          <div class="stat-value">${day.isSunday ? 'Off' : day.locked ? 'Saved' : day.counts.unmarked}</div>
          <div class="stat-meta">${day.isSunday ? 'Free paid leave' : day.locked ? 'Permanently locked' : 'Still unmarked'}</div>
        </div>
      </div>
    ` : ''}

    ${bannerHtml}
    ${bodyHtml}
  `;

  document.getElementById('addStaffHeaderBtn')?.addEventListener('click', () => openStaffModal());
  document.getElementById('emptyAddStaffBtn')?.addEventListener('click', () => openStaffModal());
  document.getElementById('goHistoryBtn')?.addEventListener('click', () => switchView('history'));
  document.getElementById('goPayrollBtn')?.addEventListener('click', () => switchView('payroll'));

  document.getElementById('loadDemoBtn')?.addEventListener('click', async () => {
    try {
      await api.loadDemo();
      toast('Sample shop data loaded. Try marking today or inspect past locked days!', 'success');
      await switchView('today');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  const searchInput = document.getElementById('searchTodayInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchToday = e.target.value;
      const pos = e.target.selectionStart;
      renderTodayView();
      const refreshed = document.getElementById('searchTodayInput');
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(pos, pos);
      }
    });
  }

  viewContainer.querySelectorAll('[data-mark-staff]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const staffId = btn.dataset.markStaff;
      const clickedStatus = btn.dataset.markStatus;
      const currentEntry = state.todayDay.entries.find((e) => e.staffId === staffId);
      const nextStatus = currentEntry?.status === clickedStatus ? null : clickedStatus;
      try {
        state.todayDay = await api.markAttendance({
          date: state.todayDay.date,
          staffId,
          status: nextStatus,
        });
        renderTodayView();
      } catch (err) {
        toast(err.message, 'error');
        await refreshState();
        renderTodayView();
      }
    });
  });

  document.getElementById('markAllPresentBtn')?.addEventListener('click', async () => {
    const marks = state.todayDay.entries.map((e) => ({ staffId: e.staffId, status: 'present' }));
    if (marks.length === 0) return;
    try {
      state.todayDay = await api.markAttendance({ date: state.todayDay.date, marks });
      toast(`Marked all ${marks.length} staff members as Present.`, 'success');
      renderTodayView();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('lockDayBtn')?.addEventListener('click', () => {
    openLockConfirmModal();
  });
}

function openLockConfirmModal() {
  const day = state.todayDay;
  const hasUnmarked = day.counts.unmarked > 0;
  const { close, card } = openModal(`
    <div class="modal-header">
      <h3 class="modal-title">Finalize &amp; Lock Today's Attendance</h3>
      <button class="btn-icon" data-close-modal type="button" aria-label="Close">${ICONS.x}</button>
    </div>
    <div class="modal-body">
      <p style="margin:0 0 14px;color:var(--text-secondary);">
        Once locked, <strong>${escapeHtml(formatLongDate(day.date))}</strong> will be saved permanently and <strong>cannot be changed again</strong>.
      </p>
      <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px;">
        <div class="stat-card present" style="padding:12px;">
          <div class="stat-label">Present</div>
          <div class="stat-value" style="font-size:22px;">${day.counts.present}</div>
        </div>
        <div class="stat-card absent" style="padding:12px;">
          <div class="stat-label">Absent</div>
          <div class="stat-value" style="font-size:22px;">${day.counts.absent}</div>
        </div>
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">Unmarked</div>
          <div class="stat-value" style="font-size:22px;${hasUnmarked ? 'color:#c2410c;' : ''}">${day.counts.unmarked}</div>
        </div>
      </div>
      ${hasUnmarked ? `
        <div class="status-banner warn" style="margin-bottom:0;">
          <div class="banner-left">
            ${ICONS.alert}
            <span><strong>${day.counts.unmarked} staff member(s) are still unmarked.</strong> Close this dialog to mark them first, or lock as-is.</span>
          </div>
        </div>
      ` : ''}
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-close-modal type="button">Cancel</button>
      <button class="btn btn-dark" id="confirmLockBtn" type="button">
        ${ICONS.lock} ${hasUnmarked ? 'Lock Anyway' : 'Save & Lock Permanently'}
      </button>
    </div>
  `);

  card.querySelector('#confirmLockBtn').addEventListener('click', async () => {
    try {
      state.todayDay = await api.lockDay(day.date, hasUnmarked);
      close();
      toast("Today's attendance has been saved and permanently locked.", 'success');
      renderTodayView();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

/* ==================== MONTHLY SHEET ==================== */

function renderMonthPickerHtml() {
  return `
    <div class="month-picker">
      <button class="btn-icon" id="prevMonthBtn" type="button" aria-label="Previous month">${ICONS.chevLeft}</button>
      <input type="month" id="monthPickerInput" value="${escapeHtml(state.selectedMonth)}" />
      <button class="btn-icon" id="nextMonthBtn" type="button" aria-label="Next month">${ICONS.chevRight}</button>
    </div>
  `;
}

function bindMonthPicker(onChange) {
  document.getElementById('prevMonthBtn')?.addEventListener('click', () => {
    state.selectedMonth = shiftMonth(state.selectedMonth, -1);
    onChange();
  });
  document.getElementById('nextMonthBtn')?.addEventListener('click', () => {
    state.selectedMonth = shiftMonth(state.selectedMonth, 1);
    onChange();
  });
  document.getElementById('monthPickerInput')?.addEventListener('change', (e) => {
    if (e.target.value) {
      state.selectedMonth = e.target.value;
      onChange();
    }
  });
}

function cellSymbol(status) {
  switch (status) {
    case 'present': return 'P';
    case 'absent': return 'A';
    case 'sunday_off': return 'S';
    case 'unmarked_past': return '?';
    case 'unmarked_today': return '•';
    case 'future': return '';
    default: return '–';
  }
}

function cellTitle(status, date) {
  switch (status) {
    case 'present': return `${date}: Present (Locked if past)`;
    case 'absent': return `${date}: Absent (Locked if past)`;
    case 'sunday_off': return `${date}: Sunday — Paid Free Leave`;
    case 'unmarked_past': return `${date}: Unmarked past day (Locked)`;
    case 'unmarked_today': return `${date}: Today — Not marked yet`;
    case 'future': return `${date}: Upcoming`;
    default: return `${date}: Not employed yet`;
  }
}

function renderHistoryView() {
  const m = state.matrix;

  viewContainer.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Monthly Attendance Sheet</h1>
        <p class="page-subtitle">${escapeHtml(formatMonthLabel(m.month))} — Click any date to inspect the locked snapshot</p>
      </div>
      <div class="header-actions">
        ${renderMonthPickerHtml()}
      </div>
    </div>

    ${m.rows.length === 0 ? `
      <div class="card">
        <div class="empty-state">
          <div class="empty-icon">${ICONS.users}</div>
          <h3>No staff records for ${escapeHtml(formatMonthLabel(m.month))}</h3>
          <p>Add staff members in the Staff Directory to start tracking monthly attendance.</p>
          <button class="btn btn-primary" id="historyAddStaffBtn" type="button">${ICONS.plus} Add Staff</button>
        </div>
      </div>
    ` : `
      <div class="card" style="overflow:hidden;">
        <div class="table-wrap">
          <table class="matrix">
            <thead>
              <tr>
                <th class="sticky-col">Staff Member</th>
                ${m.days.map((d) => `
                  <th
                    class="day-head ${d.isSunday ? 'sunday' : ''} ${d.isToday ? 'today' : ''}"
                    data-inspect-date="${escapeHtml(d.date)}"
                    title="${escapeHtml(d.date)}${d.isSunday ? ' (Paid Sunday)' : d.locked ? ' (Locked)' : ''}"
                  >
                    <span class="day-num">${d.dayNum}</span>
                    <span class="day-wk">${escapeHtml(d.weekday.slice(0, 2))}</span>
                  </th>
                `).join('')}
                <th style="min-width:44px;">P</th>
                <th style="min-width:44px;">A</th>
                <th style="min-width:44px;">Sun</th>
              </tr>
            </thead>
            <tbody>
              ${m.rows.map((r) => `
                <tr>
                  <td class="sticky-col">
                    <div style="font-weight:600;">${escapeHtml(r.name)}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">
                      ${escapeHtml(r.role)}${r.active ? '' : ' • Archived'}
                    </div>
                  </td>
                  ${r.cells.map((c, idx) => {
                    const dayObj = m.days[idx];
                    const clickable = c.status !== 'future' && c.status !== 'not_joined';
                    return `
                      <td class="${dayObj.isSunday ? 'sunday-col' : ''}">
                        <span
                          class="cell-chip ${c.status}"
                          ${clickable ? `data-inspect-date="${escapeHtml(c.date)}"` : ''}
                          title="${escapeHtml(cellTitle(c.status, c.date))}"
                        >${cellSymbol(c.status)}</span>
                      </td>
                    `;
                  }).join('')}
                  <td style="font-weight:700;color:var(--present-solid);">${r.summary.present}</td>
                  <td style="font-weight:700;color:var(--absent-solid);">${r.summary.absent}</td>
                  <td style="font-weight:700;color:#b45309;">${r.summary.paidSundays}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="legend-row">
          <span class="legend-item"><span class="cell-chip present" style="cursor:default;">P</span> Present</span>
          <span class="legend-item"><span class="cell-chip absent" style="cursor:default;">A</span> Absent</span>
          <span class="legend-item"><span class="cell-chip sunday_off" style="cursor:default;">S</span> Sunday (Paid Leave)</span>
          <span class="legend-item"><span class="cell-chip unmarked_past" style="cursor:default;">?</span> Unmarked Past</span>
          <span class="legend-item"><span class="cell-chip unmarked_today" style="cursor:default;">•</span> Today (Pending)</span>
          <span class="legend-item" style="margin-left:auto;color:var(--text-muted);">${ICONS.lock} Past days are read-only &amp; permanently saved</span>
        </div>
      </div>
    `}
  `;

  bindMonthPicker(() => switchView('history'));
  document.getElementById('historyAddStaffBtn')?.addEventListener('click', () => openStaffModal());

  viewContainer.querySelectorAll('[data-inspect-date]').forEach((el) => {
    el.addEventListener('click', async () => {
      const dateStr = el.dataset.inspectDate;
      if (dateStr === state.today) {
        await switchView('today');
        return;
      }
      try {
        const dayData = await api.getDay(dateStr);
        openDaySnapshotModal(dayData);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

function openDaySnapshotModal(day) {
  const badge = day.isSunday
    ? `<span class="badge badge-sunday">${ICONS.sunSm} Paid Sunday</span>`
    : day.isFuture
      ? `<span class="badge badge-neutral">Upcoming</span>`
      : `<span class="badge badge-locked">${ICONS.lock} Permanently Locked</span>`;

  openModal(`
    <div class="modal-header">
      <div>
        <h3 class="modal-title">${escapeHtml(formatLongDate(day.date))}</h3>
        <div style="margin-top:6px;">${badge}</div>
      </div>
      <button class="btn-icon" data-close-modal type="button" aria-label="Close">${ICONS.x}</button>
    </div>
    <div class="modal-body">
      ${day.isPast && !day.isSunday && day.meta.lockedAt ? `
        <p style="margin:0 0 14px;font-size:12.5px;color:var(--text-muted);">
          Saved &amp; locked (${day.meta.reason === 'manual' ? 'finalized by owner' : 'auto-locked after day ended'}) • ${escapeHtml(formatTimestamp(day.meta.lockedAt))}. Read-only — cannot be edited.
        </p>
      ` : ''}
      ${day.entries.length === 0 ? `
        <p style="color:var(--text-muted);margin:0;">No eligible staff members on this date.</p>
      ` : `
        <div class="card" style="box-shadow:none;overflow:hidden;">
          <div class="roll-list">
            ${day.entries.map((e) => {
              let pill = '<span class="badge badge-warn">Unmarked</span>';
              if (e.status === 'present') pill = `<span class="badge badge-present">${ICONS.check} Present</span>`;
              else if (e.status === 'absent') pill = `<span class="badge badge-absent">${ICONS.x} Absent</span>`;
              else if (e.status === 'sunday_off') pill = `<span class="badge badge-sunday">${ICONS.sunSm} Paid Off</span>`;
              else if (day.isFuture) pill = '<span class="badge badge-neutral">Upcoming</span>';
              return `
                <div class="roll-row" style="padding:11px 14px;">
                  <div>
                    <div class="staff-name" style="font-size:13.5px;">${escapeHtml(e.name)}</div>
                    <div class="staff-meta">${escapeHtml(e.role)}</div>
                  </div>
                  ${pill}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `}
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-close-modal type="button">Close</button>
    </div>
  `);
}

/* ==================== SALARY & PAYROLL ==================== */

function renderPayrollView() {
  const p = state.payroll;
  const cur = p.currencySymbol || state.settings.currencySymbol;
  const s = p.summary;

  viewContainer.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Salary &amp; Payroll</h1>
        <p class="page-subtitle">${escapeHtml(formatMonthLabel(p.month))} — Automatic calculation with paid Sundays included</p>
      </div>
      <div class="header-actions">
        ${renderMonthPickerHtml()}
        <a class="btn btn-secondary" href="/api/payroll/export?month=${encodeURIComponent(p.month)}" download>
          ${ICONS.download} Export CSV
        </a>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-card primary">
        <div class="stat-label">Earned to Date</div>
        <div class="stat-value">${formatMoney(s.totalEarnedToDate, cur)}</div>
        <div class="stat-meta">Present + Paid Sundays so far</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Projected Full Month</div>
        <div class="stat-value">${formatMoney(s.totalProjectedFullMonth, cur)}</div>
        <div class="stat-meta">After current absences</div>
      </div>
      <div class="stat-card absent">
        <div class="stat-label">Absent Deductions</div>
        <div class="stat-value">${formatMoney(s.totalAbsentDeductions, cur)}</div>
        <div class="stat-meta">${s.totalAbsentDays} absent day${s.totalAbsentDays === 1 ? '' : 's'} total</div>
      </div>
      <div class="stat-card sunday">
        <div class="stat-label">Paid Sunday Days</div>
        <div class="stat-value">${s.totalPaidSundaysToDate}</div>
        <div class="stat-meta">${s.totalPaidSundaysFull} total across staff this month</div>
      </div>
    </div>

    ${s.totalUnmarkedPastDays > 0 ? `
      <div class="status-banner warn">
        <div class="banner-left">
          ${ICONS.alert}
          <span><strong>${s.totalUnmarkedPastDays} unmarked past weekday(s)</strong> found in ${escapeHtml(formatMonthLabel(p.month))}. Unmarked days are excluded from Earned to Date until accounted for separately.</span>
        </div>
      </div>
    ` : ''}

    ${p.rows.length === 0 ? `
      <div class="card">
        <div class="empty-state">
          <div class="empty-icon">${ICONS.users}</div>
          <h3>No payroll records for ${escapeHtml(formatMonthLabel(p.month))}</h3>
          <p>Add staff members and mark their attendance to calculate monthly salaries automatically.</p>
          <button class="btn btn-primary" id="payrollAddStaffBtn" type="button">${ICONS.plus} Add Staff</button>
        </div>
      </div>
    ` : `
      <div class="card" style="overflow:hidden;">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Staff</th>
                <th>Pay Structure</th>
                <th class="num">Present</th>
                <th class="num">Absent</th>
                <th class="num">Paid Sun</th>
                <th class="num">Deduction</th>
                <th class="num">Earned to Date</th>
                <th class="num">Projected Month</th>
                <th class="num">Slip</th>
              </tr>
            </thead>
            <tbody>
              ${p.rows.map((r) => `
                <tr>
                  <td>
                    <div style="font-weight:600;">${escapeHtml(r.name)}</div>
                    <div style="font-size:12px;color:var(--text-muted);">
                      ${escapeHtml(r.role)}${r.active ? '' : ' • Archived'}
                      ${r.unmarkedPastDays > 0 ? `<span class="badge badge-warn" style="margin-left:4px;">${r.unmarkedPastDays} unmarked</span>` : ''}
                    </div>
                  </td>
                  <td>
                    <div style="font-weight:600;">${formatMoney(r.baseSalary, cur)}${r.payType === 'monthly' ? '/mo' : '/day'}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">${formatMoney(r.perDayRate, cur)} per day</div>
                  </td>
                  <td class="num" style="color:var(--present-solid);font-weight:600;">${r.presentDays}</td>
                  <td class="num" style="color:${r.absentDays > 0 ? 'var(--absent-solid)' : 'var(--text-muted)'};font-weight:600;">${r.absentDays}</td>
                  <td class="num" style="color:#b45309;font-weight:600;">${r.paidSundaysToDate}</td>
                  <td class="num" style="color:${r.absentDeduction > 0 ? 'var(--absent-solid)' : 'var(--text-muted)'};">
                    ${r.absentDeduction > 0 ? `-${formatMoney(r.absentDeduction, cur)}` : formatMoney(0, cur)}
                  </td>
                  <td class="num" style="font-weight:700;color:var(--primary);">${formatMoney(r.earnedToDate, cur)}</td>
                  <td class="num" style="font-weight:600;">${formatMoney(r.projectedFullMonth, cur)}</td>
                  <td class="num">
                    <button class="btn btn-secondary btn-sm" data-payslip="${escapeHtml(r.staffId)}" type="button">${ICONS.fileText} Slip</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="legend-row">
          <span><strong>Formula:</strong> Monthly rate/day = Monthly Salary ÷ ${p.rows[0]?.daysInMonth || 30} days. Earned to Date = (Present + Paid Sundays) × Rate/Day.</span>
        </div>
      </div>
    `}
  `;

  bindMonthPicker(() => switchView('payroll'));
  document.getElementById('payrollAddStaffBtn')?.addEventListener('click', () => openStaffModal());

  viewContainer.querySelectorAll('[data-payslip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = p.rows.find((r) => r.staffId === btn.dataset.payslip);
      if (row) openPayslipModal(row, p.month, cur, p.shopName || state.settings.shopName);
    });
  });
}

function openPayslipModal(r, monthStr, cur, shopName) {
  const { card } = openModal(`
    <div class="modal-header">
      <h3 class="modal-title">Salary Slip</h3>
      <button class="btn-icon" data-close-modal type="button" aria-label="Close">${ICONS.x}</button>
    </div>
    <div class="modal-body">
      <div class="payslip-box" id="printablePayslip">
        <div class="payslip-head">
          <div>
            <div style="font-size:18px;font-weight:700;">${escapeHtml(shopName)}</div>
            <div style="font-size:12.5px;color:var(--text-muted);">Salary Statement • ${escapeHtml(formatMonthLabel(monthStr))}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:700;font-size:15px;">${escapeHtml(r.name)}</div>
            <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.role)}</div>
          </div>
        </div>

        <div class="payslip-rows">
          <div class="payslip-line">
            <span style="color:var(--text-secondary);">Pay Structure</span>
            <strong>${formatMoney(r.baseSalary, cur)} / ${r.payType === 'monthly' ? 'month' : 'day'}</strong>
          </div>
          <div class="payslip-line">
            <span style="color:var(--text-secondary);">Per-Day Rate ${r.payType === 'monthly' ? `(${r.daysInMonth} days in month)` : ''}</span>
            <span>${formatMoney(r.perDayRate, cur)}</span>
          </div>
          <div class="payslip-line">
            <span style="color:var(--text-secondary);">Present Days</span>
            <span>${r.presentDays} day(s) × ${formatMoney(r.perDayRate, cur)} = <strong>${formatMoney(r.presentDays * r.perDayRate, cur)}</strong></span>
          </div>
          <div class="payslip-line sunday">
            <span>Paid Sundays (Free Leave)</span>
            <span>+${r.paidSundaysToDate} day(s) = ${formatMoney(r.paidSundaysToDate * r.perDayRate, cur)}</span>
          </div>
          <div class="payslip-line deduct">
            <span>Absent Days Deduction</span>
            <span>${r.absentDays} day(s) = -${formatMoney(r.absentDeduction, cur)}</span>
          </div>
          ${r.unmarkedPastDays > 0 ? `
            <div class="payslip-line" style="color:#9a3412;">
              <span>Unmarked Past Days (not included)</span>
              <span>${r.unmarkedPastDays} day(s)</span>
            </div>
          ` : ''}
          <div class="payslip-line">
            <span style="color:var(--text-secondary);">Projected Full Month (if remaining days worked)</span>
            <strong>${formatMoney(r.projectedFullMonth, cur)}</strong>
          </div>
        </div>

        <div class="payslip-total">
          <span>Net Earned to Date (${r.paidDaysToDate} paid days)</span>
          <span style="color:var(--primary);">${formatMoney(r.earnedToDate, cur)}</span>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-close-modal type="button">Close</button>
      <button class="btn btn-primary" id="printSlipBtn" type="button">${ICONS.printer} Print Slip</button>
    </div>
  `);

  card.querySelector('#printSlipBtn').addEventListener('click', () => window.print());
}

/* ==================== STAFF DIRECTORY ==================== */

function renderStaffView() {
  const cur = state.settings.currencySymbol;
  const activeCount = state.staff.filter((s) => s.active).length;
  const archivedCount = state.staff.filter((s) => !s.active).length;

  const filtered = state.staff.filter((s) => {
    if (state.staffFilter === 'active' && !s.active) return false;
    if (state.staffFilter === 'archived' && s.active) return false;
    const q = state.searchStaff.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      (s.role || '').toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q)
    );
  });

  viewContainer.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Staff Directory</h1>
        <p class="page-subtitle">Add unlimited staff members with monthly salary or daily wage</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="dirAddStaffBtn" type="button">${ICONS.plus} Add Staff Member</button>
      </div>
    </div>

    <div class="card" style="overflow:hidden;">
      <div class="toolbar">
        <div class="search-input">
          ${ICONS.search}
          <input type="search" id="searchStaffInput" placeholder="Search by name, role, or phone…" value="${escapeHtml(state.searchStaff)}" />
        </div>
        <div class="segmented">
          <button class="seg-btn ${state.staffFilter === 'active' ? 'active' : ''}" data-filter="active" type="button">Active (${activeCount})</button>
          <button class="seg-btn ${state.staffFilter === 'archived' ? 'active' : ''}" data-filter="archived" type="button">Archived (${archivedCount})</button>
        </div>
      </div>

      ${filtered.length === 0 ? `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.users}</div>
          <h3>${state.staffFilter === 'archived' ? 'No archived staff' : 'No staff members yet'}</h3>
          <p>${state.staffFilter === 'archived'
            ? 'When someone leaves your shop, archiving them keeps all past attendance & salary records safely preserved.'
            : 'Click below to add your first shop employee.'}</p>
          ${state.staffFilter === 'active' ? `<button class="btn btn-primary" id="dirEmptyAddBtn" type="button">${ICONS.plus} Add Staff Member</button>` : ''}
        </div>
      ` : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Phone</th>
                <th>Pay Structure</th>
                <th>Joined</th>
                <th>Status</th>
                <th class="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map((s) => `
                <tr>
                  <td>
                    <div class="staff-identity">
                      <div class="avatar">${escapeHtml(getInitials(s.name))}</div>
                      <div>
                        <div class="staff-name">${escapeHtml(s.name)}</div>
                        <div class="staff-meta">${escapeHtml(s.role || 'Staff')}</div>
                      </div>
                    </div>
                  </td>
                  <td>${s.phone ? escapeHtml(s.phone) : '<span style="color:var(--text-muted);">—</span>'}</td>
                  <td>
                    <strong>${formatMoney(s.salary, cur)}</strong>
                    <span style="color:var(--text-muted);font-size:12px;"> / ${s.payType === 'monthly' ? 'month' : 'day'}</span>
                  </td>
                  <td>${escapeHtml(formatShortDate(s.joinDate))}</td>
                  <td>
                    ${s.active
                      ? '<span class="badge badge-present">Active</span>'
                      : `<span class="badge badge-neutral">Archived${s.leftDate ? ` (${escapeHtml(formatShortDate(s.leftDate))})` : ''}</span>`}
                  </td>
                  <td class="num">
                    <div style="display:inline-flex;gap:6px;">
                      <button class="btn btn-secondary btn-sm" data-edit-staff="${escapeHtml(s.id)}" type="button">${ICONS.edit} Edit</button>
                      ${s.active
                        ? `<button class="btn btn-danger-soft btn-sm" data-archive-staff="${escapeHtml(s.id)}" type="button">Archive</button>`
                        : `<button class="btn btn-secondary btn-sm" data-restore-staff="${escapeHtml(s.id)}" type="button">Restore</button>`}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;

  document.getElementById('dirAddStaffBtn')?.addEventListener('click', () => openStaffModal());
  document.getElementById('dirEmptyAddBtn')?.addEventListener('click', () => openStaffModal());

  const search = document.getElementById('searchStaffInput');
  if (search) {
    search.addEventListener('input', (e) => {
      state.searchStaff = e.target.value;
      const pos = e.target.selectionStart;
      renderStaffView();
      const ref = document.getElementById('searchStaffInput');
      if (ref) {
        ref.focus();
        ref.setSelectionRange(pos, pos);
      }
    });
  }

  viewContainer.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.staffFilter = btn.dataset.filter;
      renderStaffView();
    });
  });

  viewContainer.querySelectorAll('[data-edit-staff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = state.staff.find((s) => s.id === btn.dataset.editStaff);
      if (m) openStaffModal(m);
    });
  });

  viewContainer.querySelectorAll('[data-archive-staff]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const m = state.staff.find((s) => s.id === btn.dataset.archiveStaff);
      if (!m) return;
      openConfirmModal(
        `Archive ${m.name}?`,
        `${m.name} will be removed from today's roll call. All past locked attendance records and salary history remain safely preserved, and you can restore them anytime.`,
        'Archive Staff',
        async () => {
          await api.archiveStaff(m.id);
          toast(`${m.name} archived.`, 'success');
          await refreshState();
          await switchView('staff');
        }
      );
    });
  });

  viewContainer.querySelectorAll('[data-restore-staff]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await api.restoreStaff(btn.dataset.restoreStaff);
        toast(`${res.staff.name} restored to active staff.`, 'success');
        await refreshState();
        await switchView('staff');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

function openStaffModal(existing = null) {
  const isEdit = Boolean(existing);
  const cur = state.settings.currencySymbol;
  const { close, card } = openModal(`
    <form id="staffForm">
      <div class="modal-header">
        <h3 class="modal-title">${isEdit ? 'Edit Staff Member' : 'Add New Staff Member'}</h3>
        <button class="btn-icon" data-close-modal type="button" aria-label="Close">${ICONS.x}</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-field full">
            <label for="stfName">Full Name *</label>
            <input id="stfName" type="text" required maxlength="80" placeholder="e.g., Rajesh Sharma" value="${escapeHtml(existing?.name || '')}" />
          </div>
          <div class="form-field">
            <label for="stfRole">Role / Position</label>
            <input id="stfRole" type="text" maxlength="60" placeholder="e.g., Cashier, Helper" value="${escapeHtml(existing?.role || '')}" />
          </div>
          <div class="form-field">
            <label for="stfPhone">Phone Number (Optional)</label>
            <input id="stfPhone" type="tel" maxlength="20" placeholder="e.g., 9876543210" value="${escapeHtml(existing?.phone || '')}" />
          </div>
          <div class="form-field">
            <label for="stfPayType">Pay Type *</label>
            <select id="stfPayType">
              <option value="monthly" ${(existing?.payType || 'monthly') === 'monthly' ? 'selected' : ''}>Monthly Salary</option>
              <option value="daily" ${existing?.payType === 'daily' ? 'selected' : ''}>Daily Wage</option>
            </select>
          </div>
          <div class="form-field">
            <label for="stfSalary" id="stfSalaryLabel">Amount (${escapeHtml(cur)}) *</label>
            <input id="stfSalary" type="number" step="0.01" min="0" required placeholder="e.g., 15000" value="${existing ? escapeHtml(existing.salary) : ''}" />
          </div>
          <div class="form-field full">
            <label for="stfJoinDate">Joining Date *</label>
            <input id="stfJoinDate" type="date" required value="${escapeHtml(existing?.joinDate || state.today)}" />
            <span class="form-hint">Sundays on or after this date automatically count as free paid leave.</span>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-close-modal type="button">Cancel</button>
        <button class="btn btn-primary" type="submit">${isEdit ? 'Save Changes' : 'Add Staff Member'}</button>
      </div>
    </form>
  `);

  const payTypeSelect = card.querySelector('#stfPayType');
  const salaryLabel = card.querySelector('#stfSalaryLabel');
  const syncLabel = () => {
    salaryLabel.textContent = payTypeSelect.value === 'monthly'
      ? `Monthly Salary (${cur}) *`
      : `Daily Wage (${cur}) *`;
  };
  payTypeSelect.addEventListener('change', syncLabel);
  syncLabel();

  card.querySelector('#staffForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: card.querySelector('#stfName').value.trim(),
      role: card.querySelector('#stfRole').value.trim(),
      phone: card.querySelector('#stfPhone').value.trim(),
      payType: payTypeSelect.value,
      salary: Number(card.querySelector('#stfSalary').value),
      joinDate: card.querySelector('#stfJoinDate').value,
    };
    try {
      if (isEdit) {
        await api.updateStaff(existing.id, payload);
        toast(`Updated ${payload.name}.`, 'success');
      } else {
        await api.addStaff(payload);
        toast(`Added ${payload.name} to your shop staff.`, 'success');
      }
      close();
      await refreshState();
      await switchView(state.view);
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

/* ==================== SETTINGS & BACKUP ==================== */

function renderSettingsView() {
  viewContainer.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Settings &amp; Backup</h1>
        <p class="page-subtitle">Shop preferences, data backups, and permanent lock audit log</p>
      </div>
    </div>

    <div class="settings-grid">
      <div class="card card-pad">
        <h3 style="margin:0 0 14px;font-size:16px;">Shop Details</h3>
        <form id="settingsForm" class="form-grid" style="grid-template-columns:1fr;">
          <div class="form-field">
            <label for="shopNameInput">Shop Name</label>
            <input id="shopNameInput" type="text" required maxlength="80" value="${escapeHtml(state.settings.shopName)}" />
          </div>
          <div class="form-field">
            <label for="currencyInput">Currency Symbol</label>
            <select id="currencyInput">
              ${['₹', '$', '€', '£', 'Rs.', 'AED', 'NPR'].map((sym) => `
                <option value="${escapeHtml(sym)}" ${state.settings.currencySymbol === sym ? 'selected' : ''}>${escapeHtml(sym)}</option>
              `).join('')}
            </select>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:4px;">
            <button class="btn btn-primary" type="submit">Save Settings</button>
          </div>
        </form>
      </div>

      <div class="card card-pad">
        <h3 style="margin:0 0 14px;font-size:16px;">Active Attendance Rules</h3>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="status-banner locked" style="margin:0;">
            <div class="banner-left">
              ${ICONS.lock}
              <span><strong>Immutable Past Days:</strong> Once a day ends (or is manually locked), records are permanently saved and cannot be changed.</span>
            </div>
          </div>
          <div class="status-banner sunday" style="margin:0;">
            <div class="banner-left">
              ${ICONS.sunSm}
              <span><strong>Free Paid Sundays:</strong> Every Sunday is automatically paid leave for all eligible staff. No deductions applied.</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card card-pad">
        <h3 style="margin:0 0 8px;font-size:16px;">Backup &amp; Restore</h3>
        <p style="margin:0 0 16px;font-size:13px;color:var(--text-muted);">
          ${state.storageMode === 'postgres'
            ? 'All data is safely saved in your <strong>PostgreSQL database</strong> and stays synced in real time across every device.'
            : state.storageMode === 'redis'
              ? 'All data is safely saved in <strong>Upstash Redis</strong> cloud storage and stays synced across devices.'
              : state.storageMode === 'unconfigured'
                ? '<strong>Setup needed:</strong> Connect Neon Postgres (or Upstash Redis) in Vercel Dashboard → Storage → Connect to this project, then redeploy to enable permanent syncing across devices.'
                : 'All data is safely stored locally on disk in <code>data/attendance.json</code>. Connect a PostgreSQL database (<code>DATABASE_URL</code>) or deploy to Vercel for multi-device sync.'}
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px;">
          <a class="btn btn-secondary" href="/api/backup" download>${ICONS.download} Download JSON Backup</a>
          <label class="btn btn-secondary" style="cursor:pointer;">
            ${ICONS.upload} Restore Backup
            <input type="file" id="restoreFileInput" accept="application/json,.json" hidden />
          </label>
        </div>
        <div style="padding-top:14px;border-top:1px solid var(--border);display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" id="settingsLoadDemoBtn" type="button">Load Sample Data</button>
          <button class="btn btn-danger-soft btn-sm" id="settingsResetBtn" type="button">Clear All Data &amp; Reset</button>
        </div>
      </div>

      <div class="card" style="overflow:hidden;">
        <div class="toolbar" style="padding:14px 18px;">
          <h3 style="margin:0;font-size:16px;">Audit Log</h3>
          <span class="badge badge-neutral">${state.auditLog.length} events</span>
        </div>
        <div class="audit-list">
          ${state.auditLog.length === 0 ? `
            <div style="padding:24px;text-align:center;color:var(--text-muted);">No events logged yet.</div>
          ` : state.auditLog.map((item) => `
            <div class="audit-item">
              <div>
                <div class="audit-action">${escapeHtml(item.action.replace(/_/g, ' '))}${item.date ? ` • ${escapeHtml(item.date)}` : ''}</div>
                <div class="audit-details">${escapeHtml(item.details)}</div>
              </div>
              <div class="audit-time">${escapeHtml(formatTimestamp(item.timestamp))}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateSettings({
        shopName: document.getElementById('shopNameInput').value.trim(),
        currencySymbol: document.getElementById('currencyInput').value,
      });
      state.settings = res.settings;
      updateChrome();
      toast('Settings saved.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('restoreFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      openConfirmModal(
        'Restore from Backup?',
        `This will replace the current data with the backup containing ${Array.isArray(json.staff) ? json.staff.length : 0} staff member(s). Past dates will remain locked.`,
        'Restore Backup',
        async () => {
          await api.restoreBackup(json);
          toast('Backup restored successfully.', 'success');
          await refreshState();
          await switchView('settings');
        }
      );
    } catch (_) {
      toast('Could not read backup file. Please select a valid JSON backup.', 'error');
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('settingsLoadDemoBtn').addEventListener('click', () => {
    openConfirmModal(
      'Load Sample Shop Data?',
      'This replaces current data with 5 sample staff and locked past attendance for the current month so you can preview every feature.',
      'Load Sample Data',
      async () => {
        await api.loadDemo();
        toast('Sample data loaded.', 'success');
        await refreshState();
        await switchView('today');
      }
    );
  });

  document.getElementById('settingsResetBtn').addEventListener('click', () => {
    openConfirmModal(
      'Clear All Data & Reset?',
      'This removes all staff, attendance records, and logs permanently so you can start with a blank shop. Download a backup first if needed.',
      'Reset Everything',
      async () => {
        await api.clearDemo();
        toast('Workspace reset cleanly.', 'success');
        await refreshState();
        await switchView('today');
      }
    );
  });
}

function openConfirmModal(title, message, confirmLabel, onConfirm) {
  const { close, card } = openModal(`
    <div class="modal-header">
      <h3 class="modal-title">${escapeHtml(title)}</h3>
      <button class="btn-icon" data-close-modal type="button" aria-label="Close">${ICONS.x}</button>
    </div>
    <div class="modal-body">
      <p style="margin:0;color:var(--text-secondary);">${escapeHtml(message)}</p>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-close-modal type="button">Cancel</button>
      <button class="btn btn-dark" id="confirmActionBtn" type="button">${escapeHtml(confirmLabel)}</button>
    </div>
  `);
  card.querySelector('#confirmActionBtn').addEventListener('click', async () => {
    try {
      await onConfirm();
      close();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

/* ==================== BOOT ==================== */

function initNav() {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.getElementById('mobileAddStaffBtn')?.addEventListener('click', () => openStaffModal());
  document.getElementById('clearDemoBtn')?.addEventListener('click', () => {
    openConfirmModal(
      'Clear Sample Data?',
      'This clears the demo staff and locked sample history so you can add your real shop staff from scratch.',
      'Start Fresh',
      async () => {
        await api.clearDemo();
        toast('Sample data cleared. Ready for your real shop!', 'success');
        await refreshState();
        await switchView('today');
      }
    );
  });
}

initNav();
switchView('today');
