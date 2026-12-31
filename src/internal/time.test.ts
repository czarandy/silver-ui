import {afterEach, describe, expect, it, vi} from 'vitest';
import {Temporal} from 'internal/temporal';
import {getBrowserTimezoneID, roundTimeBound} from 'internal/time';

const T = (value: string): Temporal.PlainTime => Temporal.PlainTime.from(value);

afterEach(() => vi.restoreAllMocks());

describe('roundTimeBound', () => {
  it('rounds min up and max down to whole minutes without seconds', () => {
    expect(roundTimeBound(T('09:00:30'), 'min', false).toString()).toBe(
      '09:01:00',
    );
    expect(roundTimeBound(T('09:00:30'), 'max', false).toString()).toBe(
      '09:00:00',
    );
    expect(roundTimeBound(T('09:00'), 'min', false).toString()).toBe(
      '09:00:00',
    );
  });

  it('leaves bounds unchanged with seconds', () => {
    expect(roundTimeBound(T('09:00:30'), 'min', true).toString()).toBe(
      '09:00:30',
    );
    expect(roundTimeBound(T('09:00:30'), 'max', true).toString()).toBe(
      '09:00:30',
    );
  });

  it('rounds fractions of a second with seconds', () => {
    expect(roundTimeBound(T('09:00:30.5'), 'min', true).toString()).toBe(
      '09:00:31',
    );
    expect(roundTimeBound(T('09:00:30.5'), 'max', true).toString()).toBe(
      '09:00:30',
    );
  });

  it('does not round a min past midnight', () => {
    expect(roundTimeBound(T('23:59:30'), 'min', false).toString()).toBe(
      '23:59:30',
    );
  });
});

describe('getBrowserTimezoneID', () => {
  it('returns the resolved browser timezone', () => {
    expect(getBrowserTimezoneID()).toBe(
      new Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
  });

  it('does not construct a formatter on repeated calls', () => {
    getBrowserTimezoneID();
    const construct = vi.spyOn(Intl, 'DateTimeFormat');
    getBrowserTimezoneID();
    getBrowserTimezoneID();
    expect(construct).not.toHaveBeenCalled();
  });
});
