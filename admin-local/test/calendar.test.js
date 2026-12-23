import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarMonth, changeMonth, shiftDay } from '../src/calendar.js';
test('calendar shows all days independently of attendance records', () => {
  const cells = calendarMonth(2026, 12);
  assert.equal(cells.length, 42);
  assert.equal(cells.filter(c => c.inMonth).length, 31);
  assert.equal(new Date(cells[0].timestamp).getUTCDay(), 1);
  for (const day of ['2026-12-01','2026-12-21','2026-12-31']) assert.equal(cells.find(c => c.day === day).selectable, true);
});
test('leap years and non-leap century years have the correct February', () => {
  assert.equal(calendarMonth(2024,2).filter(c => c.inMonth).length,29);
  assert.equal(calendarMonth(2026,2).filter(c => c.inMonth).length,28);
  assert.equal(calendarMonth(1900,2).filter(c => c.inMonth).length,28);
  assert.equal(calendarMonth(2000,2).filter(c => c.inMonth).length,29);
});
test('month navigation crosses year boundaries and respects ISO year limits', () => {
  assert.deepEqual(changeMonth(2026,1,-1), { year:2025,month:12 });
  assert.deepEqual(changeMonth(2026,12,1), { year:2027,month:1 });
  assert.equal(changeMonth(1,1,-1),null); assert.equal(changeMonth(9999,12,1),null);
});
test('previous and next report day use Saint Maarten dates', () => {
  assert.equal(shiftDay('2026-01-01',-1),'2025-12-31');
  assert.equal(shiftDay('2024-03-01',-1),'2024-02-29');
  assert.equal(shiftDay('2026-12-31',1),'2027-01-01');
});
test('invalid dates and months are rejected', () => {
  for(const value of ['2026-02-30','invalid']) assert.throws(() => shiftDay(value,1));
  for(const [year,month] of [[0,1],[2026,0],[2026,13],[2026,2.5]]) assert.throws(() => calendarMonth(year,month));
});
