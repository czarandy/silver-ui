'use client';

import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {DateInput, type DateEntryError} from 'components/DateInput';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputSize,
  type InputStatus,
} from 'components/Field';
import type {IconComponent} from 'components/Icon';
import {
  TimeInput,
  type PlainTime,
  type TimeEntryError,
} from 'components/TimeInput';
import useMergeRefs from 'hooks/useMergeRefs';
import type {DateFormat, PlainDate} from 'internal/plainDate';
import {Temporal} from 'internal/temporal';
import {roundTimeBound} from 'internal/time';
import {useEntryError} from 'internal/useEntryError';
import {useHoldDuringPress} from 'internal/useHoldDuringPress';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export type PlainDateTime = Temporal.PlainDateTime;

/**
 * Why text typed into a `DateTimeInput` was rejected, and which field it is in.
 */
export type DateTimeEntryError =
  (DateEntryError & {field: 'date'}) | (TimeEntryError & {field: 'time'});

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
   * Called when the selected date-time changes. Called with `null` when the
   * date or time is emptied or isn't allowed; the other half stays in its field.
   */
  onChange: (value: PlainDateTime | null) => void;
  /**
   * Called when a typed date or time is rejected (on blur or Enter), when the
   * reason or the text changes, and with `null` once there is no error. If both
   * are rejected, it gets the date's error. To show your own message, pass it as
   * an `error` `status`. When a click causes the blur, this is called before the
   * click, so a submit handler can check for an error.
   */
  onEntryErrorChange?: (error: DateTimeEntryError | null) => void;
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
  onEntryErrorChange,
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
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const mergedRef = useMergeRefs(ref, dateInputRef);
  // What to show, and combine with the other half, while there is no value.
  const [draft, setDraft] = useState<{date?: PlainDate; time?: PlainTime}>({});
  const [dateError, setDateError] = useState<DateEntryError | null>(null);
  const [timeError, setTimeError] = useState<TimeEntryError | null>(null);
  useEntryError<DateTimeEntryError>({
    error:
      dateError != null
        ? {...dateError, field: 'date'}
        : timeError != null
          ? {...timeError, field: 'time'}
          : null,
    onEntryErrorChange,
  });
  // An app may answer an error with its own message, which moves what is below.
  const [shownStatus, holdStatus] = useHoldDuringPress(status);
  const valueKey = value?.toString();
  const [previousValueKey, setPreviousValueKey] = useState(valueKey);
  if (valueKey !== previousValueKey) {
    setPreviousValueKey(valueKey);
    if (value != null) {
      setDraft({});
    }
  }
  const {date, time} = useMemo(
    () => (value == null ? draft : splitDateTime(value)),
    [draft, value],
  );
  const minParts = useMemo(() => splitDateTime(min), [min]);
  const maxParts = useMemo(() => splitDateTime(max), [max]);

  // The time is only limited on the first and last allowed days.
  const getTimeBounds = (day: PlainDate | undefined) => ({
    max:
      day != null && maxParts.date?.equals(day) === true
        ? maxParts.time
        : undefined,
    min:
      day != null && minParts.date?.equals(day) === true
        ? minParts.time
        : undefined,
  });

  const handleDateChange = (nextDate: PlainDate | null) => {
    if (nextDate == null) {
      setDraft({time});
      onChange(null);
      return;
    }
    if (time == null && timeError != null) {
      setDraft({date: nextDate});
      return;
    }
    const bounds = getTimeBounds(nextDate);
    onChange(
      nextDate.toPlainDateTime(
        clampTime(
          time ?? Temporal.Now.plainTimeISO(),
          bounds.min,
          bounds.max,
          hasSeconds,
        ),
      ),
    );
  };
  const handleTimeChange = (nextTime: PlainTime | null) => {
    if (nextTime == null) {
      setDraft({date});
      onChange(null);
      return;
    }
    if (date != null) {
      onChange(date.toPlainDateTime(nextTime));
      return;
    }
    // Fill in today, unless the user is entering a date or today isn't allowed.
    const today = Temporal.Now.plainDateISO();
    const next = today.toPlainDateTime(nextTime);
    if (
      dateError != null ||
      dateInputRef.current?.matches(':focus') === true ||
      getIsDateDisabled?.(today) === true ||
      (min != null && Temporal.PlainDateTime.compare(next, min) < 0) ||
      (max != null && Temporal.PlainDateTime.compare(next, max) > 0)
    ) {
      setDraft({time: nextTime});
      return;
    }
    onChange(next);
  };

  const necessity = getNecessity(isOptional, isRequired);
  // Marks both inputs invalid and replaces their own errors; the message is
  // shown once, below the pair.
  const inputStatus: InputStatus | undefined =
    status?.type === 'error' ? {type: 'error'} : undefined;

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
      status={
        // The date input's own message already uses `${fieldId}-status`.
        shownStatus == null
          ? undefined
          : {...shownStatus, messageID: `${fieldId}-group-status`}
      }>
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
          onEntryErrorChange={error => {
            holdStatus();
            setDateError(error);
          }}
          ref={mergedRef}
          size={size}
          status={inputStatus}
          value={date ?? null}
        />
        <TimeInput
          hasSeconds={hasSeconds}
          isDisabled={isDisabled}
          isLabelHidden
          isLoading={isLoading}
          isReadOnly={isReadOnly}
          {...getTimeBounds(date)}
          label={`${label} time`}
          onChange={handleTimeChange}
          onEntryErrorChange={error => {
            holdStatus();
            setTimeError(error);
          }}
          size={size}
          status={inputStatus}
          step={step}
          value={time ?? null}
        />
      </div>
    </Field>
  );
}

DateTimeInput.displayName = 'DateTimeInput';
