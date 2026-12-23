import { dayBounds, dayKey } from './domain.js';

function utcDate(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}
export function calendarMonth(year, month) {
  if (!Number.isInteger(year) || year < 1 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12) throw new Error('invalid-date');
  const first = utcDate(year, month, 1);
  const mondayOffset = (first.getUTCDay() + 6) % 7;
  const start = utcDate(year, month, 1 - mondayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start.getTime() + index * 86400000);
    const y = date.getUTCFullYear(), m = date.getUTCMonth() + 1;
    return {
      day: `${String(y).padStart(4,'0')}-${String(m).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`,
      number: date.getUTCDate(), inMonth: m === month && y === year,
      selectable: y >= 1 && y <= 9999, timestamp: date.getTime()
    };
  });
}
export function changeMonth(year, month, offset) {
  const index = (year - 1) * 12 + month - 1 + offset;
  if (index < 0 || index >= 9999 * 12) return null;
  return { year: Math.floor(index / 12) + 1, month: index % 12 + 1 };
}
export function shiftDay(day, offset) {
  const [start] = dayBounds(day);
  return dayKey(start + offset * 86400000);
}
