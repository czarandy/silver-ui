import {plainDateCreate, type PlainDate} from 'internal/plainDate';

const MONTH_NAMES = new Map(
  Object.entries({
    jan: 1,
    january: 1,
    feb: 2,
    february: 2,
    mar: 3,
    march: 3,
    apr: 4,
    april: 4,
    may: 5,
    jun: 6,
    june: 6,
    jul: 7,
    july: 7,
    aug: 8,
    august: 8,
    sep: 9,
    september: 9,
    oct: 10,
    october: 10,
    nov: 11,
    november: 11,
    dec: 12,
    december: 12,
  }),
);

/**
 * Reads the parts of a complete date, whether or not that date exists.
 */
function matchDateParts(
  text: string,
): {day: number; month: number; year: number} | null {
  // ISO format: 2026-05-21
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso != null) {
    return {day: Number(iso[3]), month: Number(iso[2]), year: Number(iso[1])};
  }

  // US format: 05/21/2026, 5/21/2026, or 3/4/25 (2-digit year). A 3-digit
  // year is only ever a 4-digit year mid-typing, never one to commit.
  const us = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})$/.exec(text);
  if (us != null) {
    const year = Number(us[3]);
    return {
      day: Number(us[2]),
      month: Number(us[1]),
      year: year >= 100 ? year : year + (year < 50 ? 2000 : 1900),
    };
  }

  // Named month: "May 21, 2026", "May 21 2026", or "21 May 2026"
  const monthFirst = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(text);
  const dayFirst = /^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/.exec(text);
  const [, monthName, day, year] =
    monthFirst ??
    (dayFirst == null ? [] : ['', dayFirst[2], dayFirst[1], dayFirst[3]]);
  const month = MONTH_NAMES.get(monthName?.toLowerCase() ?? '');
  return month == null ? null : {day: Number(day), month, year: Number(year)};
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

// The start of each format above, up to an unfinished year.
const INCOMPLETE_DATES = [
  /^\d{1,4}$/,
  /^\d{4}-(\d{1,2}-?)?$/,
  /^\d{1,2}[/\-.](\d{1,2}([/\-.]\d{0,3})?)?$/,
  /^(?<month>[A-Za-z]+)(\s+\d{1,2}(,|,?\s+\d{0,3})?)?$/,
  /^\d{1,2}\s+(?<month>[A-Za-z]+)(,|,?\s+\d{0,3})?$/,
];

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
  const isIncomplete = INCOMPLETE_DATES.some(pattern => {
    const match = pattern.exec(text);
    const month = match?.groups?.month;
    return (
      match != null && (month == null || MONTH_NAMES.has(month.toLowerCase()))
    );
  });
  return isIncomplete ? 'incomplete' : 'unreadable';
}

function tryCreate(year: number, month: number, day: number): PlainDate | null {
  try {
    return plainDateCreate(year, month, day);
  } catch {
    return null;
  }
}
