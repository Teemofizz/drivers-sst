const { test } = require('node:test');
const assert = require('node:assert/strict');
const { acceptedSite, distanceMeters, historyRow, dayKey, dayBounds, overlapMinutes } = require('./domain.cjs');
const site = { id: 'airport', name: 'Airport', latitude: 18.04, longitude: -63.11, radiusMeters: 150, enabled: true };
const pos = { latitude: 18.04, longitude: -63.11, accuracy: 10, ageMs: 1000, mock: false };
test('accepts accurate fresh GPS inside enabled geofence', () => assert.equal(acceptedSite(pos, [site]).id, 'airport'));
test('rejects outside, boundary uncertainty, disabled, mocked, stale and invalid GPS', () => {
  for (const p of [{ ...pos, latitude: 19 }, { ...pos, latitude: 18.0413, accuracy: 20 }, { ...pos, accuracy: 51 }, { ...pos, accuracy: -1 }, { ...pos, mock: true }, { ...pos, mock: undefined }, { ...pos, ageMs: 30001 }, { ...pos, latitude: NaN }, { ...pos, longitude: 181 }]) assert.equal(acceptedSite(p, [site]), null);
  assert.equal(acceptedSite(pos, [{ ...site, enabled: false }]), null);
  assert.equal(acceptedSite(pos, [{ ...site, id: 'unapproved' }]), null);
});
test('distance uses meters', () => { assert.equal(distanceMeters(pos,pos),0); assert.ok(distanceMeters(pos,{ ...pos,latitude:18.041 }) > 110); });
test('island day is UTC-4, independent of host timezone', () => assert.equal(dayKey(Date.parse('2026-12-19T02:00:00Z')), '2026-12-18'));
test('today duration and raw positions never reach driver history', () => {
  const now = Date.parse('2026-12-19T20:00:00Z');
  const s = { id: 'one', startedAt: now - 7200000, endedAt: now - 3600000, entryPosition: { latitude: 1 }, uid: 'secret' };
  const row = historyRow(s, now);
  assert.equal('minutes' in row, false); assert.equal('entryPosition' in row, false); assert.equal('uid' in row, false);
  assert.equal(historyRow({ ...s, startedAt: now-90000000, endedAt: now-86400000 }, now).minutes, 60);
  assert.equal('minutes' in historyRow({ ...s, endedAt: null }, now), false);
});
test('overnight shift allocates time to each local calendar day', () => {
  const shift = { startedAt: Date.parse('2026-12-18T23:00:00-04:00'), endedAt: Date.parse('2026-12-19T02:00:00-04:00') };
  const now = Date.parse('2026-12-20T12:00:00Z');
  assert.equal(overlapMinutes(shift,...dayBounds('2026-12-18'),now),60);
  assert.equal(overlapMinutes(shift,...dayBounds('2026-12-19'),now),120);
});
test('ongoing shift clips to now and future report gives zero', () => {
  const [start,end] = dayBounds('2026-12-19');
  assert.equal(overlapMinutes({ startedAt:start },start,end,start+5400000),90);
  assert.equal(overlapMinutes({ startedAt:start },end,end+86400000,start+5400000),0);
});
test('rejects nonexistent dates', () => { for (const day of ['2026-02-30','2026-13-01','x','2026-2-01']) assert.throws(() => dayBounds(day)); });
