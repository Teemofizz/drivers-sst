import { dayBounds, dayKey, shiftMinutes } from './domain.js';

const dayMs = 86_400_000;
export const currencies = ['USD', 'XCG'];
export const maxRateCents = 100_000_000;

export function monthBounds(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('invalid-month');
  const [year, number] = month.split('-').map(Number);
  if (year < 2000 || year > 9998) throw new Error('invalid-month');
  const following = number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`;
  return [dayBounds(`${month}-01`)[0], dayBounds(`${following}-01`)[0]];
}

export function parseHourlyRate(value, currency) {
  const amount = value.trim().replace(',', '.');
  if (!amount) return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(amount) || !currencies.includes(currency)) throw new Error('invalid-rate');
  const [whole, fraction = ''] = amount.split('.');
  const hourlyRateCents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (hourlyRateCents > maxRateCents) throw new Error('invalid-rate');
  return { hourlyRateCents, currency };
}

export function monthlyReport(shifts, month, rate) {
  const [start, end] = monthBounds(month);
  const rows = [];
  let openShifts = 0;
  for (const shift of shifts) {
    if (shift.demo || shift.startedAt >= end || (shift.endedAt != null && shift.endedAt <= start)) continue;
    if (shift.endedAt == null) {
      openShifts++;
      continue;
    }
    const firstDay = dayBounds(dayKey(Math.max(start, shift.startedAt)))[0];
    for (let dayStart = firstDay; dayStart < Math.min(end, shift.endedAt); dayStart += dayMs) {
      const day = dayKey(dayStart);
      rows.push({
        day, checkIn: Math.max(dayStart, shift.startedAt), checkOut: Math.min(dayStart + dayMs, shift.endedAt),
        minutes: shiftMinutes(shift, day, shift.endedAt)
      });
    }
  }
  rows.sort((a, b) => a.checkIn - b.checkIn);
  const minutes = rows.reduce((total, row) => total + row.minutes, 0);
  const payCents = rate ? Math.round(minutes * rate.hourlyRateCents / 60) : null;
  return { month, rows, minutes, openShifts, rate, payCents };
}

export function csvText(rows) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    let cell = String(value ?? '');
    if (typeof value === 'string' && /^\s*[=+\-@\t\r\n]/.test(cell)) cell = "'" + cell;
    return '"' + cell.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n') + '\r\n';
}
