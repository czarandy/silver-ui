import {describe, expect, it} from 'vitest';
import {getDateTextErrorKind, parseDateInput} from 'internal/parseDateInput';

describe('parseDateInput', () => {
  it.each([
    ['2026-05-21', '2026-05-21'],
    ['5/21/2026', '2026-05-21'],
    ['5.21.26', '2026-05-21'],
    ['5/21/99', '1999-05-21'],
    ['1/1/50', '1950-01-01'],
    ['1/1/0050', '0050-01-01'],
    ['1/1/2050', '2050-01-01'],
    ['May 21, 2026', '2026-05-21'],
    ['21 may 2026', '2026-05-21'],
  ])('reads %s', (text, expected) => {
    expect(parseDateInput(text)?.toString()).toBe(expected);
  });
});

describe('getDateTextErrorKind', () => {
  it.each([
    ['2', 'incomplete'],
    ['2026-05', 'incomplete'],
    ['2026-05-', 'incomplete'],
    ['5/21', 'incomplete'],
    ['5/21/202', 'incomplete'],
    ['May', 'incomplete'],
    ['May 21', 'incomplete'],
    ['May 21,', 'incomplete'],
    ['21 May 20', 'incomplete'],
    ['May 2026', 'incomplete'],
    ['May 202', 'incomplete'],
    ['00/1/2026', 'nonexistent'],
    ['2026-02-30', 'nonexistent'],
    ['13/1/2026', 'nonexistent'],
    ['Feb 30, 2026', 'nonexistent'],
    ['30 Feb 2026', 'nonexistent'],
    ['nope', 'unreadable'],
    ['Smarch 13, 2026', 'unreadable'],
    ['5/21/2026x', 'unreadable'],
    ['constructor 1, 2026', 'unreadable'],
  ])('calls %j %s', (text, kind) => {
    expect(parseDateInput(text)).toBeNull();
    expect(getDateTextErrorKind(text)).toBe(kind);
  });
});
