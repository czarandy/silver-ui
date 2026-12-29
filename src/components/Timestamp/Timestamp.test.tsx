import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import type {LinkComponentProps} from 'components/Link';
import {Timestamp} from 'components/Timestamp/Timestamp';
import {
  formatAbsolute,
  formatRelative,
  formatTimestamp,
  resolveInstant,
} from 'components/Timestamp/Timestamp.utils';
import {Temporal} from 'internal/temporal';

// A fixed reference moment used across the deterministic unit tests.
const REFERENCE_ISO = '2025-03-21T14:51:53Z';
const REFERENCE = Temporal.Instant.from(REFERENCE_ISO);
const REFERENCE_MS = REFERENCE.epochMilliseconds;

describe('Timestamp.utils', () => {
  describe('resolveInstant', () => {
    it('treats a number as Unix epoch seconds', () => {
      const {instant} = resolveInstant(REFERENCE_MS / 1000);
      expect(instant.epochMilliseconds).toBe(REFERENCE_MS);
    });

    it('parses an ISO 8601 string', () => {
      const {instant} = resolveInstant(REFERENCE_ISO);
      expect(instant.epochMilliseconds).toBe(REFERENCE_MS);
    });

    it('takes the display timezone from a ZonedDateTime', () => {
      const zdt = REFERENCE.toZonedDateTimeISO('America/New_York');
      const {instant, timeZone} = resolveInstant(zdt);
      expect(instant.epochMilliseconds).toBe(REFERENCE_MS);
      expect(timeZone).toBe('America/New_York');
    });
  });

  describe('formatRelative', () => {
    it('renders recent moments as "now"', () => {
      expect(formatRelative(REFERENCE, REFERENCE_MS + 10_000)).toBe('now');
    });

    it('renders past moments with "ago"', () => {
      const twoHoursLater = REFERENCE_MS + 2 * 3600 * 1000;
      expect(formatRelative(REFERENCE, twoHoursLater)).toBe('2 hours ago');
    });

    it('renders future moments', () => {
      const threeDaysEarlier = REFERENCE_MS - 3 * 86400 * 1000;
      expect(formatRelative(REFERENCE, threeDaysEarlier)).toBe('in 3 days');
    });

    it.each([
      [-3599, '59 minutes ago'],
      [-3571, '59 minutes ago'],
      [-3570, '59 minutes ago'],
      [-86399, '23 hours ago'],
      [-84601, '23 hours ago'],
      [3599, 'in 59 minutes'],
      [86399, 'in 23 hours'],
    ])(
      'does not round a %i-second difference up to the next relative unit',
      (diffSeconds, expected) => {
        const nowMs = REFERENCE_MS - diffSeconds * 1000;
        expect(formatRelative(REFERENCE, nowMs)).toBe(expected);
      },
    );
  });

  describe('formatAbsolute', () => {
    it('joins the date and time with "at" in dateTime format', () => {
      expect(formatAbsolute(REFERENCE, 'dateTime', 'UTC', false)).toBe(
        'Mar 21, 2025 at 2:51 PM',
      );
    });

    it('appends the timezone abbreviation to dateTime format', () => {
      expect(formatAbsolute(REFERENCE, 'dateTime', 'UTC', true)).toMatch(
        /^Mar 21, 2025 at 2:51 PM (UTC|GMT)$/,
      );
    });

    it('renders ISO formats as fixed ISO-like strings', () => {
      expect(formatAbsolute(REFERENCE, 'isoDate', 'UTC', false)).toBe(
        '2025-03-21',
      );
      expect(formatAbsolute(REFERENCE, 'isoTime', 'UTC', false)).toBe(
        '14:51:53',
      );
      expect(formatAbsolute(REFERENCE, 'isoDateTime', 'UTC', false)).toBe(
        '2025-03-21 14:51:53',
      );
    });

    it('honors the display timezone for ISO formats', () => {
      // 14:51 UTC is 10:51 in New York (EDT, UTC-4) on this date.
      expect(
        formatAbsolute(REFERENCE, 'isoTime', 'America/New_York', false),
      ).toBe('10:51:53');
    });

    it('appends a timezone abbreviation when requested', () => {
      const withZone = formatAbsolute(REFERENCE, 'time', 'UTC', true);
      expect(withZone).toMatch(/UTC|GMT/);
    });
  });

  describe('formatAbsolute weekdayDateTime', () => {
    it('omits the year within the current year', () => {
      expect(
        formatAbsolute(
          REFERENCE,
          'weekdayDateTime',
          'UTC',
          false,
          REFERENCE_MS,
        ),
      ).toBe('Fri, Mar 21 at 2:51 PM');
    });

    it('includes the year outside the current year', () => {
      const nextYear = Temporal.Instant.from(
        '2026-01-05T00:00:00Z',
      ).epochMilliseconds;
      expect(
        formatAbsolute(REFERENCE, 'weekdayDateTime', 'UTC', false, nextYear),
      ).toBe('Fri, Mar 21, 2025 at 2:51 PM');
    });

    it('honors the display timezone', () => {
      // 14:51 UTC is 10:51 in New York (EDT, UTC-4) on this date.
      expect(
        formatAbsolute(
          REFERENCE,
          'weekdayDateTime',
          'America/New_York',
          false,
          REFERENCE_MS,
        ),
      ).toBe('Fri, Mar 21 at 10:51 AM');
    });

    it('compares years in the display timezone, not UTC', () => {
      // 23:30 UTC on New Year's Eve is already 08:30 the next year in Tokyo,
      // so the Tokyo rendering is in the current year and drops the year while
      // the UTC rendering of the same instant keeps it.
      const newYearsEve = Temporal.Instant.from('2024-12-31T23:30:00Z');
      const newYearsDay = Temporal.Instant.from(
        '2025-01-01T00:30:00Z',
      ).epochMilliseconds;

      expect(
        formatAbsolute(
          newYearsEve,
          'weekdayDateTime',
          'Asia/Tokyo',
          false,
          newYearsDay,
        ),
      ).toBe('Wed, Jan 1 at 8:30 AM');
      expect(
        formatAbsolute(
          newYearsEve,
          'weekdayDateTime',
          'UTC',
          false,
          newYearsDay,
        ),
      ).toBe('Tue, Dec 31, 2024 at 11:30 PM');
    });

    it('still appends a timezone abbreviation when requested', () => {
      expect(
        formatAbsolute(REFERENCE, 'weekdayDateTime', 'UTC', true, REFERENCE_MS),
      ).toMatch(/UTC|GMT/);
    });
  });

  describe('formatTimestamp auto mode', () => {
    it('shows a relative string within the threshold', () => {
      const result = formatTimestamp(
        REFERENCE,
        'auto',
        604800,
        false,
        REFERENCE_MS + 3600 * 1000,
      );
      expect(result.isRelative).toBe(true);
      expect(result.text).toBe('1 hour ago');
    });

    it('falls back to an absolute date/time beyond the threshold', () => {
      const oneYearLater = REFERENCE_MS + 365 * 86400 * 1000;
      const result = formatTimestamp(
        REFERENCE,
        'auto',
        604800,
        false,
        oneYearLater,
      );
      expect(result.isRelative).toBe(false);
      expect(result.text).toMatch(/2025/);
    });
  });
});

describe('Timestamp', () => {
  it.each([
    ['an empty string', ''],
    ['an invalid ISO string', 'not-a-date'],
    ['a NaN epoch', Number.NaN],
  ])('renders nothing and warns for %s', (_description, value) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const {container} = render(<Timestamp value={value} />);

    expect(container).toBeEmptyDOMElement();
    expect(warn).toHaveBeenCalledWith(
      'Timestamp: `value` could not be parsed; nothing will be rendered.',
      expect.any(RangeError),
    );

    warn.mockRestore();
  });

  it('renders a <time> element with an ISO dateTime attribute', () => {
    render(<Timestamp data-testid="ts" format="date" value={REFERENCE_ISO} />);

    const element = screen.getByTestId('ts');
    expect(element.tagName).toBe('TIME');
    expect(element).toHaveAttribute('datetime', REFERENCE_ISO);
  });

  it('renders the requested absolute format', () => {
    render(
      <Timestamp
        data-testid="ts"
        format="isoDateTime"
        value={REFERENCE.toZonedDateTimeISO('UTC')}
      />,
    );

    expect(screen.getByTestId('ts')).toHaveTextContent('2025-03-21 14:51:53');
  });

  it('renders the weekdayDateTime format', () => {
    render(
      <Timestamp
        data-testid="ts"
        format="weekdayDateTime"
        value={REFERENCE.toZonedDateTimeISO('UTC')}
      />,
    );

    // The year is present or absent depending on when the suite runs, so match
    // the parts that do not move.
    expect(screen.getByTestId('ts')).toHaveTextContent(
      /^Fri, Mar 21(, 2025)? at 2:51 PM$/,
    );
  });

  it('wires a tooltip and accessible absolute label for relative text', () => {
    const longAgo = Temporal.Now.instant().subtract({hours: 5});
    render(<Timestamp data-testid="ts" format="relative" value={longAgo} />);

    const element = screen.getByTestId('ts');
    expect(element).toHaveTextContent(/ago/);
    expect(element).toHaveAttribute('aria-describedby');
    expect(element).toHaveAttribute('aria-label');
  });

  it('omits the tooltip when hasTooltip is false', () => {
    const longAgo = Temporal.Now.instant().subtract({hours: 5});
    render(
      <Timestamp
        data-testid="ts"
        format="relative"
        hasTooltip={false}
        value={longAgo}
      />,
    );

    expect(screen.getByTestId('ts')).not.toHaveAttribute('aria-describedby');
  });

  it('does not treat an absolute format as relative', () => {
    render(<Timestamp data-testid="ts" format="date" value={REFERENCE_ISO} />);

    const element = screen.getByTestId('ts');
    expect(element).not.toHaveAttribute('aria-describedby');
    expect(element).not.toHaveAttribute('aria-label');
  });

  it('applies className, style, data-testid, and ref to the element', () => {
    const ref = vi.fn<(element: HTMLTimeElement | null) => void>();

    render(
      <Timestamp
        className="custom-ts"
        data-testid="ts"
        format="date"
        ref={ref}
        style={{color: 'red'}}
        value={REFERENCE_ISO}
      />,
    );

    const element = screen.getByTestId('ts');
    expect(element).toHaveClass('custom-ts');
    expect(element).toHaveStyle({color: 'rgb(255, 0, 0)'});
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLElement));
  });

  describe('with href', () => {
    const longAgo = Temporal.Now.instant().subtract({hours: 5});

    it('renders a link named by the visible text inside the time', () => {
      const ref = vi.fn<(element: HTMLTimeElement | null) => void>();
      render(
        <Timestamp
          data-testid="ts"
          format="relative"
          href="/comments/1"
          ref={ref}
          value={longAgo}
        />,
      );

      const link = screen.getByRole('link', {name: '5 hours ago'});
      const time = screen.getByTestId('ts');
      expect(link).toHaveAttribute('href', '/comments/1');
      expect(time).toContainElement(link);
      expect(time.tagName).toBe('TIME');
      expect(ref).toHaveBeenCalledWith(time);
    });

    it('describes the link, not the time, with the absolute time', () => {
      render(
        <Timestamp
          data-testid="ts"
          format="relative"
          href="/comments/1"
          value={longAgo}
        />,
      );

      expect(screen.getByRole('link')).toHaveAccessibleDescription(
        formatTimestamp(longAgo, 'relative', 604800, false).absoluteLabel,
      );
      expect(screen.getByTestId('ts')).not.toHaveAttribute('aria-describedby');
    });

    it.each([
      ['an absolute format', {format: 'date'}],
      ['hasTooltip={false}', {format: 'relative', hasTooltip: false}],
    ] as const)('has no description with %s', (_name, props) => {
      render(<Timestamp {...props} href="/comments/1" value={longAgo} />);

      expect(screen.getByRole('link')).not.toHaveAttribute('aria-describedby');
    });

    it('adds a safe rel and a new-tab hint for a _blank target', () => {
      render(
        <Timestamp
          format="relative"
          href="/comments/1"
          rel="author"
          target="_blank"
          value={longAgo}
        />,
      );

      const link = screen.getByRole('link', {
        name: '5 hours ago (opens in new tab)',
      });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'author noopener noreferrer');
    });

    it('renders a custom link component', () => {
      function RouterLink({children, ...props}: LinkComponentProps) {
        return (
          <a {...props} data-router="">
            {children}
          </a>
        );
      }
      render(
        <Timestamp
          as={RouterLink}
          format="relative"
          href="/comments/1"
          value={longAgo}
        />,
      );

      expect(screen.getByRole('link')).toHaveAttribute('data-router');
    });
  });
});
