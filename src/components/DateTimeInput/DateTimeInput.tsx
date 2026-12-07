'use client';

import {
  useCallback,
  useId,
  useMemo,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {DateInput} from 'components/DateInput';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputSize,
  type InputStatus,
} from 'components/Field';
import type {IconComponent} from 'components/Icon';
import {TimeInput, type PlainTime} from 'components/TimeInput';
import {
  plainDateIsEqual,
  type DateFormat,
  type PlainDate,
} from 'internal/plainDate';
import {Temporal} from 'internal/temporal';
import {roundTimeBound} from 'internal/time';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export type PlainDateTime = Temporal.PlainDateTime;

export type DateTimeInputProps = {
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Returns true for dates that should be disabled.
   */
  getIsDateDisabled?: (date: PlainDate) => boolean;
  /**
   * Supporting text rendered below the label.
   */
  description?: ReactNode;
  /**
   * How the committed date is displayed in the date field. Accepts a named
   * preset — `'long'` ("January 15, 2026"), `'short'` ("Jan 15, 2026"), or
   * `'iso'` ("2026-01-15") — or a function receiving the selected date.
   * @default 'long'
   */
  format?: DateFormat;
  /**
   * Whether to show the seconds field in the time input.
   * @default false
   */
  hasSeconds?: boolean;
  /**
   * Whether the input is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Whether the input is in a loading state.
   * @default false
   */
  isLoading?: boolean;
  /**
   * Whether both values are displayed without allowing focus or interaction.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Field label text.
   */
  label: string;
  /**
   * Content shown at the end of the label row, such as a link. It renders
   * outside the label, so it does not focus the control or change its
   * accessible name. It stays visible when `isLabelHidden` is true.
   */
  labelEnd?: ReactNode;
  /**
   * Icon shown before the label.
   */
  labelIcon?: IconComponent;
  /**
   * Help shown from an info button after the label (see `InfoTip`).
   */
  labelTooltip?: ReactNode;
  /**
   * Maximum selectable date-time.
   */
  max?: PlainDateTime;
  /**
   * Minimum selectable date-time.
   */
  min?: PlainDateTime;
  /**
   * Called when the selected date-time changes.
   */
  onChange: (value: PlainDateTime | null) => void;
  /**
   * Ref forwarded to the date input element.
   */
  ref?: Ref<HTMLInputElement>;
  /**
   * Visual size of the inputs.
   * @default 'md'
   */
  size?: InputSize;
  /**
   * Validation status displayed below the input.
   */
  status?: InputStatus;
  /**
   * Step increment in seconds for the time input and its picker.
   */
  step?: number;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
  /**
   * Currently selected date-time. Pass `null` for an empty input.
   */
  value: PlainDateTime | null;
} & FieldNecessity;

const styles = {
  row: css({
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 0.75fr)',
    gap: '2',
  }),
} as const;

function splitDateTime(value: PlainDateTime | null | undefined): {
  date: PlainDate | undefined;
  time: PlainTime | undefined;
} {
  if (value == null) {
    return {date: undefined, time: undefined};
  }
  return {
    date: value.toPlainDate(),
    time: value.toPlainTime(),
  };
}

function combineDateTime(
  date: PlainDate | null | undefined,
  time: PlainTime | null | undefined,
): PlainDateTime | null {
  if (date == null && time == null) {
    return null;
  }
  const resolvedDate = date ?? Temporal.Now.plainDateISO();
  const resolvedTime = time ?? Temporal.Now.plainTimeISO();
  return resolvedDate.toPlainDateTime(resolvedTime);
}

function clampTime(
  time: PlainTime,
  min: PlainTime | undefined,
  max: PlainTime | undefined,
  hasSeconds: boolean,
): PlainTime {
  if (min != null && Temporal.PlainTime.compare(time, min) < 0) {
    return roundTimeBound(min, 'min', hasSeconds);
  }
  if (max != null && Temporal.PlainTime.compare(time, max) > 0) {
    return roundTimeBound(max, 'max', hasSeconds);
  }
  return time;
}

/**
 * A combined date and time input with calendar popover and time fields.
 */
export function DateTimeInput({
  label,
  value,
  onChange,
  min,
  max,
  getIsDateDisabled,
  format = 'long',
  hasSeconds = false,
  size = 'md',
  description,
  isLabelHidden = false,
  isOptional,
  isRequired,
  isDisabled = false,
  isLoading = false,
  isReadOnly = false,
  status,
  step,
  labelEnd,
  labelIcon,
  labelTooltip,
  className,
  'data-testid': dataTestId,
  style,
  ref,
}: DateTimeInputProps): React.JSX.Element {
  const fieldId = useId();
  const {date, time} = useMemo(() => splitDateTime(value), [value]);
  const minParts = useMemo(() => splitDateTime(min), [min]);
  const maxParts = useMemo(() => splitDateTime(max), [max]);

  const handleDateChange = useCallback(
    (nextDate: PlainDate | null) => {
      if (nextDate == null || time == null) {
        onChange(combineDateTime(nextDate, time));
        return;
      }
      const effectiveTimeMin =
        min != null && nextDate.equals(min.toPlainDate())
          ? min.toPlainTime()
          : undefined;
      const effectiveTimeMax =
        max != null && nextDate.equals(max.toPlainDate())
          ? max.toPlainTime()
          : undefined;
      onChange(
        combineDateTime(
          nextDate,
          clampTime(time, effectiveTimeMin, effectiveTimeMax, hasSeconds),
        ),
      );
    },
    [onChange, time, min, max, hasSeconds],
  );
  const handleTimeChange = useCallback(
    (nextTime: PlainTime | null) => onChange(combineDateTime(date, nextTime)),
    [onChange, date],
  );

  const necessity = getNecessity(isOptional, isRequired);

  return (
    <Field
      description={description}
      inputId={fieldId}
      isDisabled={isDisabled}
      isLabelHidden={isLabelHidden}
      isReadOnly={isReadOnly}
      {...necessity}
      label={label}
      labelEnd={labelEnd}
      labelIcon={labelIcon}
      labelTooltip={labelTooltip}
      status={status}>
      <div
        className={cx(styles.row, className)}
        data-testid={dataTestId}
        style={style}>
        <DateInput
          format={format}
          getIsDateDisabled={getIsDateDisabled}
          htmlId={fieldId}
          isDisabled={isDisabled}
          isLabelHidden
          isLoading={isLoading}
          isReadOnly={isReadOnly}
          label={`${label} date`}
          max={maxParts.date}
          min={minParts.date}
          onChange={handleDateChange}
          ref={ref}
          size={size}
          value={date ?? null}
        />
        <TimeInput
          hasSeconds={hasSeconds}
          isDisabled={isDisabled}
          isLabelHidden
          isLoading={isLoading}
          isReadOnly={isReadOnly}
          label={`${label} time`}
          max={
            date != null &&
            maxParts.date != null &&
            plainDateIsEqual(date, maxParts.date)
              ? maxParts.time
              : undefined
          }
          min={
            date != null &&
            minParts.date != null &&
            plainDateIsEqual(date, minParts.date)
              ? minParts.time
              : undefined
          }
          onChange={handleTimeChange}
          size={size}
          step={step}
          value={time ?? null}
        />
      </div>
    </Field>
  );
}

DateTimeInput.displayName = 'DateTimeInput';
