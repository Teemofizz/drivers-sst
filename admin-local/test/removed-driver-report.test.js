import test from 'node:test';
import assert from 'node:assert/strict';
import { dayBounds, isVisibleDriver, reportFor } from '../src/domain.js';

test('removed drivers are excluded from both daily report rows and totals', () => {
  const day = '2026-12-10';
  const [start, now] = dayBounds(day);
  const profiles = [
    { uid: 'active', role: 'driver', active: true },
    { uid: 'suspended', role: 'driver', active: false, deletedAt: null },
    { uid: 'removed', role: 'driver', active: false, deletedAt: start }
  ];
  const visible = new Set(profiles.filter(isVisibleDriver).map(profile => profile.uid));
  const shift = (uid, minutes, demo = false) => ({ uid, startedAt: start, endedAt: start + minutes * 60000, demo });
  const result = reportFor([
    shift('active', 60), shift('suspended', 120), shift('removed', 300),
    shift('removed', 60, true), shift('unknown', 100)
  ], day, now, visible);
  assert.deepEqual(result.rows.map(row => row.uid), ['active', 'suspended']);
  assert.equal(result.realMinutes, 180);
  assert.equal(result.demoMinutes, 0);
});
