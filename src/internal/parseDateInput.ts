import {plainDateCreate, type PlainDate} from 'internal/plainDate';

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

const DATE_FORMATS = [
  // ISO: 2026-05-21
  /^(?<year>\d{4})-(?<month>\d{1,2})-(?<day>\d{1,2})$/,
  // US: 05/21/2026, 5/21/2026, or 3/4/25 (2-digit year). A 3-digit year is only
  // ever a 4-digit year mid-typing, never one to commit.
  /^(?<month>\d{1,2})[/\-.](?<day>\d{1,2})[/\-.](?<year>\d{2}|\d{4})$/,
  // Named month: "May 21, 2026" or "May 21 2026"
  /^(?<month>[a-z]+)\s+(?<day>\d{1,2}),?\s+(?<year>\d{4})$/i,
  // Named month reversed: "21 May 2026"
  /^(?<day>\d{1,2})\s+(?<month>[a-z]+),?\s+(?<year>\d{4})$/i,
];

// What can complete the start of a date in one of those formats.
const DATE_ENDINGS = [
  ...['0-1-1', '-1-1', '1-1', '-1', '1'],
  ...['/1/2000', '1/2000', '/2000', '2000', '000', '00', '0'],
  ...[' 1, 2000', ' 2000', ''],
];

/**
 * Reads the parts of a complete date, whether or not that date exists.
 */
function matchDateParts(
  text: string,
): {day: number; month: number; year: number} | null {
  const groups = DATE_FORMATS.map(format => format.exec(text)?.groups).find(
    match => match != null,
  );
  if (groups == null) {
    return null;
  }
  const monthText = groups.month.toLowerCase();
  const monthIndex = MONTHS.findIndex(
    name => name === monthText || name.slice(0, 3) === monthText,
  );
  const month = monthIndex === -1 ? Number(monthText) : monthIndex + 1;
  if (Number.isNaN(month)) {
    return null;
  }
  const year = Number(groups.year);
  return {
    day: Number(groups.day),
    month,
    year: groups.year.length > 2 ? year : year + (year < 50 ? 2000 : 1900),
  };
}

/**
 * Parses common date input formats into a PlainDate.
 * Supports: "2026-05-21", "05/21/2026", "May 21, 2026", "21 May 2026", etc.
 * Returns null if the input cannot be parsed.
 */
export function parseDateInput(input: string): PlainDate | null {
  const parts = matchDateParts(input.trim());
  return parts == null ? null : tryCreate(parts.year, parts.month, parts.day);
}

/**
 * Says why `parseDateInput` returns null for some text.
 */
export function getDateTextErrorKind(
  input: string,
): 'incomplete' | 'nonexistent' | 'unreadable' {
  const text = input.trim();
  if (matchDateParts(text) != null) {
    return 'nonexistent';
  }
  // "May 2026" is only missing its day.
  const isIncomplete = [text, `1 ${text}`].some(start =>
    DATE_ENDINGS.some(ending => matchDateParts(start + ending) != null),
  );
  return isIncomplete ? 'incomplete' : 'unreadable';
}

function tryCreate(year: number, month: number, day: number): PlainDate | null {
  try {
    return plainDateCreate(year, month, day);
  } catch {
    return null;
  }
}
