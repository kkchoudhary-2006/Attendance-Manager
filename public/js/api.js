async function request(url, options = {}) {
  const opts = {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  getState: () => request('/api/state'),
  getDay: (date) => request(`/api/attendance/day?date=${encodeURIComponent(date)}`),
  markAttendance: (payload) => request('/api/attendance/mark', { method: 'POST', body: payload }),
  lockDay: (date, allowPartial = false) =>
    request('/api/attendance/lock', { method: 'POST', body: { date, allowPartial } }),
  getMonthMatrix: (month) => request(`/api/attendance/month?month=${encodeURIComponent(month)}`),
  getPayroll: (month) => request(`/api/payroll?month=${encodeURIComponent(month)}`),
  getStaff: () => request('/api/staff'),
  addStaff: (payload) => request('/api/staff', { method: 'POST', body: payload }),
  updateStaff: (id, payload) =>
    request(`/api/staff/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  archiveStaff: (id) =>
    request(`/api/staff/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
  restoreStaff: (id) =>
    request(`/api/staff/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  updateSettings: (payload) => request('/api/settings', { method: 'PUT', body: payload }),
  getAudit: () => request('/api/audit'),
  restoreBackup: (jsonObj) =>
    request('/api/backup/restore', { method: 'POST', body: jsonObj }),
  loadDemo: () => request('/api/demo/load', { method: 'POST' }),
  clearDemo: () => request('/api/demo/clear', { method: 'POST' }),
};
