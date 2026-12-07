import {getCachedDateTimeFormat} from 'internal/dateTimeFormat';
import {Temporal} from 'internal/temporal';

export function nowEpochMilliseconds(): number {
  return Temporal.Now.instant().epochMilliseconds;
}

/**
 * The browser's timezone, read from a shared formatter so the render paths
 * that call this don't construct an `Intl.DateTimeFormat` each time.
 */
export function getBrowserTimezoneID(): string {
  return getCachedDateTimeFormat({}).resolvedOptions().timeZone || 'UTC';
}

export function nowMonotonicMilliseconds(): number {
  return performance.now();
}

/**
 * Rounds a time-field bound inward to whole minutes when the field has no
 * seconds column, so a no-seconds field never offers or displays a minute that
 * falls outside the real bound: `min` rounds up and `max` rounds down. A `min`
 * that would round past midnight is returned unchanged.
 */
export function roundTimeBound(
  time: Temporal.PlainTime,
  bound: 'min' | 'max',
  hasSeconds: boolean,
): Temporal.PlainTime {
  if (hasSeconds) {
    return time;
  }
  const rounded = time.round({
    smallestUnit: 'minute',
    roundingMode: bound === 'min' ? 'ceil' : 'floor',
  });
  // Rounding a min up past 23:59 wraps to 00:00; keep the bound instead.
  return bound === 'min' && Temporal.PlainTime.compare(rounded, time) < 0
    ? time
    : rounded;
}
