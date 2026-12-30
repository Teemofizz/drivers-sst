export const zone = 'America/Lower_Princes';
export const isVisibleDriver = profile => profile?.role === 'driver' && profile.deletedAt == null;
export function dayKey(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return `${String(p.year).padStart(4,'0')}-${p.month}-${p.day}`;
}
export function dayBounds(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('invalid-date');
  const start = Date.parse(`${day}T00:00:00-04:00`);
  if (!Number.isFinite(start) || dayKey(start) !== day) throw new Error('invalid-date');
  return [start, start + 86400000];
}
export function shiftMinutes(shift, day, now) {
  const [start, end] = dayBounds(day);
  return Math.floor(Math.max(0, Math.min(shift.endedAt ?? now, end, now) - Math.max(shift.startedAt, start)) / 60000);
}
export function reportFor(shifts, day, now, visibleDriverIds) {
  const [start, end] = dayBounds(day);
  const rows = shifts.filter(s => (!visibleDriverIds || visibleDriverIds.has(s.uid)) && s.startedAt < end && (s.endedAt ?? now) > start)
    .map(s => ({ ...s, minutes: shiftMinutes(s, day, now) })).sort((a, b) => b.startedAt - a.startedAt);
  return {
    rows,
    realMinutes: rows.filter(s => s.demo !== true).reduce((n, s) => n + s.minutes, 0),
    demoMinutes: rows.filter(s => s.demo === true).reduce((n, s) => n + s.minutes, 0)
  };
}
export function validateDriverChange(driver, { name, active, remove = false }) {
  if (!driver || driver.role !== 'driver' || driver.deletedAt) throw new Error('driver-unavailable');
  if ((remove || active === false) && driver.openShift) throw new Error('open-shift');
  if (!remove && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100 || typeof active !== 'boolean')) throw new Error('invalid-driver');
}
export function duration(minutes) { return `${Math.floor(minutes / 60)} h ${minutes % 60} min`; }
export function escapeHtml(value = '') { return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
