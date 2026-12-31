import {describe, expect, it} from 'vitest';
import {parseTimeInput} from 'internal/parseTimeInput';

describe('parseTimeInput', () => {
  it.each([
    ['14:30', '14:30:00'],
    ['9:05', '09:05:00'],
    ['00:00', '00:00:00'],
    ['23:59:59', '23:59:59'],
    ['14:30:15', '14:30:15'],
    ['2:30 PM', '14:30:00'],
    ['2:30pm', '14:30:00'],
    ['2:30:15 PM', '14:30:15'],
    ['2 PM', '14:00:00'],
    ['2:30 p.m.', '14:30:00'],
    ['2 p.m.', '14:00:00'],
    ['12:15 AM', '00:15:00'],
    ['12 a.m.', '00:00:00'],
    ['12 PM', '12:00:00'],
    // Intl puts a narrow no-break space before AM/PM.
    ['2:30\u202fPM', '14:30:00'],
    // A copied spreadsheet cell ends with a newline.
    [' 2:30 PM\r\n', '14:30:00'],
  ])('parses %j as %s', (input, expected) => {
    expect(parseTimeInput(input)?.toString()).toBe(expected);
  });

  it.each([
    // Trailing zones and words
    '2:30 PM EST',
    '12:15 AM PST',
    '2 PM EST',
    '14:30 EST',
    '14:30 Uhr',
    '14:30Z',
    '14:30+02:00',
    // Ranges
    '9:00 AM - 5:00 PM',
    '10:00 AM to 2:00 PM',
    '9 AM - 5 PM',
    '9:00-17:00',
    // Other surrounding text
    '2:30 PM,',
    'at 2:30 PM',
    '2026-05-21 14:30',
    '2:30 PM\n3:30 PM',
    // Partial or malformed times
    '',
    '2',
    '2.30pm',
    '2:3 PM',
    '2:305 PM',
    '2:30 P',
    '-2:30',
    '14:30:15:00',
    // Out of range or contradictory
    '14:30 PM',
    '14:30 p.m.',
    '0:30 AM',
    '24:00',
    '12:60',
    '12:30:60',
  ])('rejects %j', input => {
    expect(parseTimeInput(input)).toBeNull();
  });
});
