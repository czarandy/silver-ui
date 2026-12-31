import {Temporal} from 'internal/temporal';

// Anchored at both ends so text around the time ("2:30 PM EST", "9:00 AM -
// 5:00 PM") rejects the input instead of being skipped over and misread.
const TIME_PATTERN =
  /^(\d{1,2})(?::(\d{2})(?::(\d{2}))?)?(?:\s*([ap])(?:m|\.m\.))?$/i;

/**
 * Parses a complete time into a PlainTime.
 * Supports: "14:30", "14:30:15", "2:30 PM", "2:30pm", "2 PM", "2:30 p.m."
 * Returns null for anything else, including times with a zone and ranges.
 */
export function parseTimeInput(input: string): Temporal.PlainTime | null {
  const match = TIME_PATTERN.exec(input.trim());
  if (match == null) {
    return null;
  }
  const [, hourText, minuteText, secondText, meridiem] = match as (
    string | undefined
  )[];
  let hour = Number(hourText);
  if (meridiem != null) {
    if (hour < 1 || hour > 12) {
      return null;
    }
    hour = (hour % 12) + (meridiem.toLowerCase() === 'p' ? 12 : 0);
  } else if (minuteText == null) {
    // A bare number is too ambiguous to be a time.
    return null;
  }
  try {
    return Temporal.PlainTime.from(
      {
        hour,
        minute: Number(minuteText ?? 0),
        second: Number(secondText ?? 0),
      },
      {overflow: 'reject'},
    );
  } catch {
    return null;
  }
}
