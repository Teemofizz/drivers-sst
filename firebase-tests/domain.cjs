const ZONE = 'America/Lower_Princes';
const SITE_IDS = ['airport', 'plantation', 'sst-office'];
function dayKey(ms) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}
function distanceMeters(a, b) {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
function validCoordinates(p) {
  return p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180;
}
function acceptedSite(position, sites) {
  if (!validCoordinates(position) || !Number.isFinite(position.accuracy) || position.accuracy <= 0 || position.accuracy > 50 || position.mock !== false || !Number.isFinite(position.ageMs) || position.ageMs < 0 || position.ageMs > 30000) return null;
  return sites.filter(s => SITE_IDS.includes(s.id) && s.enabled === true && validCoordinates(s) && s.radiusMeters >= 50 && s.radiusMeters <= 500)
    .map(s => ({ ...s, distance: distanceMeters(position, s) }))
    .filter(s => s.distance + position.accuracy <= s.radiusMeters)
    .sort((a, b) => a.distance - b.distance)[0] || null;
}
function historyRow(s, now) {
  const row = { id: s.id, startedAt: s.startedAt, endedAt: s.endedAt ?? null, entrySite: s.entrySite, exitSite: s.exitSite ?? null };
  // Never send today's duration to a driver, even when the shift is already closed.
  if (s.endedAt && dayKey(s.endedAt) < dayKey(now)) row.minutes = Math.floor((s.endedAt - s.startedAt) / 60000);
  return row;
}
function dayBounds(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Fecha inválida.');
  // Sint Maarten is UTC-4 year-round.
  const start = Date.parse(`${day}T00:00:00-04:00`);
  if (!Number.isFinite(start) || dayKey(start) !== day) throw new Error('Fecha inválida.');
  return [start, start + 86400000];
}
function overlapMinutes(s, start, end, now) {
  return Math.floor(Math.max(0, Math.min(s.endedAt ?? now, end, now) - Math.max(s.startedAt, start)) / 60000);
}
module.exports = { ZONE, SITE_IDS, dayKey, distanceMeters, validCoordinates, acceptedSite, historyRow, dayBounds, overlapMinutes };
