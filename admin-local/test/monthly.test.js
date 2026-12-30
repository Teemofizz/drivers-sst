import test from 'node:test';
import assert from 'node:assert/strict';
import { csvText, monthBounds, monthlyReport, parseHourlyRate } from '../src/monthly.js';

const shift = (start, end, extra = {}) => ({
  startedAt: Date.parse(start), endedAt: end ? Date.parse(end) : null, ...extra
});

test('only completed real minutes inside the Saint Maarten month contribute to pay', () => {
  const rate = parseHourlyRate('20,50', 'USD');
  const shifts = [
    shift('2026-02-01T03:30Z', '2026-02-01T05:15Z'),
    shift('2026-03-01T03:40Z', '2026-03-01T04:50Z'),
    shift('2026-02-07T10:00Z', '2026-02-07T18:00Z', { demo: true }),
    shift('2026-02-14T10:00Z', null),
    shift('2026-03-01T04:00Z', null)
  ];
  const report = monthlyReport(shifts, '2026-02', rate);
  assert.deepEqual(report.rows.map(row => [row.day, row.minutes]), [['2026-02-01', 75], ['2026-02-28', 20]]);
  assert.equal(report.minutes, 95);
  assert.equal(report.openShifts, 1);
  assert.equal(report.payCents, 3246);
});

test('blank pay differs from a rate of zero and decimals are validated', () => {
  assert.equal(parseHourlyRate('', 'USD'), null);
  assert.equal(monthlyReport([], '2026-12', null).payCents, null);
  assert.equal(monthlyReport([], '2026-12', parseHourlyRate('0', 'XCG')).payCents, 0);
  assert.throws(() => parseHourlyRate('10.999', 'USD'), /invalid-rate/);
  assert.throws(() => parseHourlyRate('10', 'EUR'), /invalid-rate/);
  assert.throws(() => monthBounds('2026-13'), /invalid-month/);
  assert.equal(monthBounds('2026-12')[1], Date.parse('2027-01-01T04:00Z'));
});

test('CSV includes UTF-8 BOM, escapes quotes and treats formula-like names as text', () => {
  assert.equal(csvText([['José, "Junior"', '  =SUM(1)', 90, null]]), '\uFEFF"José, ""Junior""","\'  =SUM(1)","90",""\r\n');
});
