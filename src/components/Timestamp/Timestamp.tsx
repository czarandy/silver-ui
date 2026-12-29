'use client';

import type {CSSProperties, Ref} from 'react';
import {Link, type LinkComponent} from 'components/Link';
import {Text} from 'components/Text';
import type {TextColor, TextSize, TextType, TextWeight} from 'components/Text';
import {
  formatTimestamp,
  type FormattedTimestamp,
  type TimestampFormat,
  type TimestampValue,
} from 'components/Timestamp/Timestamp.utils';
import {useTooltip} from 'components/Tooltip';
import useMergeRefs from 'hooks/useMergeRefs';

export type {TimestampFormat, TimestampValue};

/**
 * Displays a single moment in time as a semantic `<time>` element, either
 * relative to now ("2 hours ago") or as an absolute date/time.
 */
export interface TimestampProps {
  /**
   * Custom link component used when href is set.
   */
  as?: LinkComponent;
  /**
   * In `auto` mode, the maximum age in seconds for which a relative string is
   * shown before falling back to an absolute date/time.
   * @default 604800 (7 days)
   */
  autoThreshold?: number;
  /**
   * Additional CSS class names applied to the element.
   */
  className?: string;
  /**
   * Text color token. Passed through to the underlying `Text`.
   * @default 'secondary'
   */
  color?: TextColor;
  /**
   * Test ID applied to the element.
   */
  'data-testid'?: string;
  /**
   * How to format the timestamp.
   * @default 'auto'
   */
  format?: TimestampFormat;
  /**
   * Whether to show a tooltip with the full absolute date/time on hover. Only
   * applies while the visible text is relative.
   * @default true
   */
  hasTooltip?: boolean;
  /**
   * Link destination, such as the permalink of a comment. When set, the
   * timestamp's text is a link, and the tooltip also opens when the link
   * receives keyboard focus.
   */
  href?: string;
  /**
   * Whether to append the timezone abbreviation to absolute (non-ISO)
   * formats.
   * @default false
   */
  isTimezoneShown?: boolean;
  /**
   * Ref forwarded to the `<time>` element.
   */
  ref?: Ref<HTMLTimeElement>;
  /**
   * Link relationship. `noopener noreferrer` are added for `_blank` targets.
   */
  rel?: string;
  /**
   * Font size token. Passed through to the underlying `Text`.
   */
  size?: TextSize;
  /**
   * Inline styles applied to the element.
   */
  style?: CSSProperties;
  /**
   * Link target.
   */
  target?: string;
  /**
   * Typographic preset. Passed through to the underlying `Text`.
   * @default 'supporting'
   */
  type?: TextType;
  /**
   * The moment to display. Accepts a `Temporal.Instant` or `ZonedDateTime`, a
   * Unix epoch timestamp in **seconds**, or an ISO 8601 string.
   */
  value: TimestampValue;
  /**
   * Font weight. Passed through to the underlying `Text`.
   */
  weight?: TextWeight;
}

function TimestampContent({
  as,
  className,
  color = 'secondary',
  'data-testid': dataTestId,
  formattedTimestamp,
  hasTooltip = true,
  href,
  ref,
  rel,
  size,
  style,
  target,
  type = 'supporting',
  weight,
}: TimestampProps & {
  formattedTimestamp: FormattedTimestamp;
}): React.JSX.Element {
  const {absoluteLabel, dateTime, isRelative, text} = formattedTimestamp;

  const isLink = href != null;
  const isTooltipEnabled = hasTooltip && isRelative;
  const tooltip = useTooltip({isEnabled: isTooltipEnabled});
  const describedBy = isTooltipEnabled ? tooltip.describedBy : undefined;

  const mergedRef = useMergeRefs<HTMLTimeElement>(
    ref,
    isLink ? undefined : tooltip.ref,
  );
  return (
    <>
      <Text
        aria-describedby={isLink ? undefined : describedBy}
        // A link is named by its visible text; the tooltip describes it.
        aria-label={isRelative && !isLink ? absoluteLabel : undefined}
        as="time"
        className={className}
        color={color}
        data-testid={dataTestId}
        dateTime={dateTime}
        ref={mergedRef}
        size={size}
        style={style}
        type={type}
        weight={weight}>
        {isLink ? (
          <Link
            aria-describedby={describedBy}
            as={as}
            color="inherit"
            display="inline"
            href={href}
            ref={tooltip.ref}
            rel={rel}
            // Link sets its own font, which would override `type="code"`.
            style={{fontFamily: 'inherit'}}
            target={target}>
            {text}
          </Link>
        ) : (
          text
        )}
      </Text>
      {isTooltipEnabled ? tooltip.renderTooltip(absoluteLabel) : null}
    </>
  );
}

export function Timestamp(props: TimestampProps): React.JSX.Element | null {
  const {
    autoThreshold = 604800,
    format = 'auto',
    isTimezoneShown = false,
    value,
  } = props;

  let formattedTimestamp: FormattedTimestamp;
  try {
    formattedTimestamp = formatTimestamp(
      value,
      format,
      autoThreshold,
      isTimezoneShown,
    );
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        'Timestamp: `value` could not be parsed; nothing will be rendered.',
        error,
      );
    }
    return null;
  }

  return (
    <TimestampContent {...props} formattedTimestamp={formattedTimestamp} />
  );
}

Timestamp.displayName = 'Timestamp';
