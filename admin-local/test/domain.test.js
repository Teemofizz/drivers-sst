import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, dayBounds, reportFor, validateDriverChange, escapeHtml } from '../src/domain.js';
import { messages } from '../src/i18n.js';
test('local report uses island dates and splits a night shift', () => {
  const shift = { startedAt: Date.parse('2026-12-18T23:00:00-04:00'), endedAt: Date.parse('2026-12-19T02:00:00-04:00') };
  const now = Date.parse('2026-12-20T12:00:00Z');
  assert.equal(reportFor([shift], '2026-12-18', now).realMinutes, 60);
  assert.equal(reportFor([shift], '2026-12-19', now).realMinutes, 120);
  assert.equal(dayKey(Date.parse('2026-12-19T02:00:00Z')), '2026-12-18');
});
test('local report never adds demo hours to work totals', () => {
  const [start] = dayBounds('2026-12-18');
  const real = { startedAt: start + 8 * 3600000, endedAt: start + 16 * 3600000 };
  const demo = { ...real, id: 'sample', demo: true };
  const result = reportFor([real, demo], '2026-12-18', start + 86400000);
  assert.equal(result.realMinutes, 480); assert.equal(result.demoMinutes, 480); assert.equal(result.rows.length, 2);
});
test('open and future reports are clipped to server time', () => {
  const [start] = dayBounds('2026-12-18');
  const shift = { startedAt: start };
  assert.equal(reportFor([shift], '2026-12-18', start + 5400000).realMinutes, 90);
  assert.equal(reportFor([shift], '2026-12-19', start + 5400000).realMinutes, 0);
});
test('invalid calendar dates are rejected', () => {
  for (const day of ['2026-02-30', '2026-13-01', 'x', '2026-2-01']) assert.throws(() => dayBounds(day));
});
test('driver management protects working shifts and removed or admin profiles', () => {
  const driver = { role: 'driver', openShift: 'working' };
  assert.doesNotThrow(() => validateDriverChange(driver, { name: 'New Name', active: true }));
  assert.throws(() => validateDriverChange(driver, { name: 'New Name', active: false }), /open-shift/);
  assert.throws(() => validateDriverChange(driver, { remove: true }), /open-shift/);
  assert.throws(() => validateDriverChange({ role: 'admin' }, { remove: true }), /driver-unavailable/);
  assert.throws(() => validateDriverChange({ role: 'driver', deletedAt: 1 }, { remove: true }), /driver-unavailable/);
  assert.throws(() => validateDriverChange({ role: 'driver' }, { name: 'x', active: true }), /invalid-driver/);
});
test('profile text is escaped before rendering into the desktop table', () => {
  assert.equal(escapeHtml('<img src=x onerror="bad">'), '&lt;img src=x onerror=&quot;bad&quot;&gt;');
  assert.equal(escapeHtml("O'Brien & SST"), 'O&#39;Brien &amp; SST');
});
test('desktop English and Spanish cover the same interface messages', () => {
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages.es).sort());
  assert.ok(Object.values(messages.en).every(v => typeof v === 'string' && v.length > 0));
  assert.ok(Object.values(messages.es).every(v => typeof v === 'string' && v.length > 0));
});
