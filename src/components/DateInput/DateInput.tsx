'use client';

import {CalendarIcon} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {Button} from 'components/Button';
import {Calendar, type CalendarHandle} from 'components/Calendar';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputSize,
  type InputStatus,
} from 'components/Field';
import {inputRecipe, inputStyles} from 'components/Field/inputStyles';
import {getDescribedBy, getStatusMessageID} from 'components/Field/inputUtils';
import {InputEndContent} from 'components/Field/internal/InputEndContent';
import {useFieldset} from 'components/Fieldset';
import type {IconComponent} from 'components/Icon';
import {Popover} from 'components/Popover';
import useMergeRefs from 'hooks/useMergeRefs';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {getDateTextErrorKind, parseDateInput} from 'internal/parseDateInput';
import {
  plainDateFormatWith,
  plainDateIsAfter,
  plainDateIsBefore,
  type DateFormat,
  type PlainDate,
} from 'internal/plainDate';
import {
  blurReadOnlyInteraction,
  preventReadOnlyInteraction,
} from 'internal/readOnlyInteraction';
import {useEntryError} from 'internal/useEntryError';
import {useHoldDuringPress} from 'internal/useHoldDuringPress';

export type {DateFormat, PlainDate} from 'internal/plainDate';

/**
 * Why text typed into a `DateInput` was rejected.
 */
export type DateEntryError =
  | {
      /**
       * `incomplete`: the start of a date, such as "May 21". `nonexistent`: a
       * date that isn't on the calendar, such as February 30. `unreadable`:
       * anything else that isn't a date.
       */
      kind: 'incomplete' | 'nonexistent' | 'unreadable';
      text: string;
    }
  | {
      /**
       * `outOfRange`: outside `min` and `max`. `unavailable`: ruled out by
       * `getIsDateDisabled`.
       */
      kind: 'outOfRange' | 'unavailable';
      text: string;
      value: PlainDate;
    };

export type DateInputProps = {
  /**
   * Additional CSS class names applied to the field root.
   */
  className?: string;
  /**
   * Test ID applied to the input element.
   */
  'data-testid'?: string;
  /**
   * Supporting text rendered below the label.
   */
  description?: ReactNode;
  /**
   * How the committed date is displayed. Accepts a named preset — `'long'`
   * ("January 15, 2026"), `'short'` ("Jan 15, 2026"), or `'iso'`
   * ("2026-01-15") — or a function receiving the selected date. Typed input is
   * always parsed with the same flexible rules regardless of this prop.
   * @default 'long'
   */
  format?: DateFormat;
  /**
   * Returns true for dates that should be disabled.
   */
  getIsDateDisabled?: (date: PlainDate) => boolean;
  /**
   * Whether to show a clear button when a value is selected.
   * @default false
   */
  hasClear?: boolean;
  /**
   * Custom HTML id applied to the input element.
   */
  htmlId?: string;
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
   * Whether the value is displayed without allowing focus or interaction.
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
   * Maximum selectable date.
   */
  max?: PlainDate;
  /**
   * Minimum selectable date.
   */
  min?: PlainDate;
  /**
   * Called when the selected date changes, including while typing. Called with
   * `null` as soon as the text is emptied or isn't an allowed date.
   */
  onChange: (value: PlainDate | null) => void;
  /**
   * Called when typed text is rejected (on blur or Enter), when the reason or
   * the text changes, and with `null` once there is no error. To show your own
   * message, pass it as an `error` `status`. When a click causes the blur, this
   * is called before the click, so a submit handler can check for an error.
   */
  onEntryErrorChange?: (error: DateEntryError | null) => void;
  /**
   * Placeholder text shown when no date is selected. Typed dates accept a
   * range of formats, including "May 21, 2026", "5/21/2026", and "2026-05-21".
   * @default 'e.g. May 21, 2026'
   */
  placeholder?: string;
  /**
   * Ref forwarded to the input element.
   */
  ref?: Ref<HTMLInputElement>;
  /**
   * Visual size of the input.
   * @default 'md'
   */
  size?: InputSize;
  /**
   * Validation status displayed below the input. An `error` status replaces the
   * field's own error for text that isn't an allowed date.
   */
  status?: InputStatus;
  /**
   * Inline styles applied to the field root.
   */
  style?: CSSProperties;
  /**
   * Currently selected date. Pass `null` for an empty input.
   */
  value: PlainDate | null;
} & FieldNecessity;

function formatDate(
  value: PlainDate | null | undefined,
  format: DateFormat,
): string {
  return value == null ? '' : plainDateFormatWith(value, format);
}

type EntryRules = {
  getIsDateDisabled?: (date: PlainDate) => boolean;
  max?: PlainDate;
  min?: PlainDate;
};

/**
 * Returns why typed text can't be used as the date, or null if it can.
 */
function getEntryError(
  text: string,
  {getIsDateDisabled, max, min}: EntryRules,
): DateEntryError | null {
  const value = parseDateInput(text);
  if (value == null) {
    return {kind: getDateTextErrorKind(text), text};
  }
  if (
    (min != null && plainDateIsBefore(value, min)) ||
    (max != null && plainDateIsAfter(value, max))
  ) {
    return {kind: 'outOfRange', text, value};
  }
  return getIsDateDisabled?.(value) === true
    ? {kind: 'unavailable', text, value}
    : null;
}

function getEntryErrorMessage(
  {kind}: DateEntryError,
  {format, max, min}: EntryRules & {format: DateFormat},
): string {
  switch (kind) {
    case 'outOfRange':
      if (min != null && max != null) {
        return `Choose a date between ${formatDate(min, format)} and ${formatDate(max, format)}`;
      }
      return min != null
        ? `Choose a date on or after ${formatDate(min, format)}`
        : `Choose a date on or before ${formatDate(max, format)}`;
    case 'unavailable':
      return 'That date isn\u2019t available';
    case 'incomplete':
    case 'nonexistent':
    case 'unreadable':
      return 'Enter a valid date';
  }
}

/**
 * A date picker input that combines a text input with a calendar popover.
 * Users can type a date directly or select one from the calendar.
 */
export function DateInput({
  label,
  value,
  onChange,
  onEntryErrorChange,
  min,
  max,
  getIsDateDisabled,
  format = 'long',
  placeholder = 'e.g. May 21, 2026',
  size = 'md',
  description,
  isLabelHidden = false,
  isOptional,
  isRequired,
  isDisabled: isDisabledFromProps = false,
  isLoading = false,
  isReadOnly: isReadOnlyFromProps = false,
  hasClear = false,
  htmlId,
  status: statusFromProps,
  labelEnd,
  labelIcon,
  labelTooltip,
  className,
  'data-testid': dataTestId,
  style,
  ref,
}: DateInputProps): React.JSX.Element {
  const generatedId = useId();
  const inputId = htmlId ?? generatedId;
  const popoverId = `${inputId}-calendar`;
  const descriptionID = isNonEmptyReactNode(description)
    ? `${inputId}-description`
    : undefined;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const calendarRef = useRef<CalendarHandle | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  // Typed text that isn't settled into a date yet. When it is finished (blur or
  // Enter) but isn't an allowed date, it stays, with an error, until corrected.
  const [entry, setEntry] = useState<{
    date: PlainDate | null; // What was last reported for this text.
    isFinished: boolean;
    text: string;
  } | null>(null);
  const valueKey = value?.toString();
  const [previousValueKey, setPreviousValueKey] = useState(valueKey);
  const fieldset = useFieldset();
  const isDisabled = isDisabledFromProps || fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled && (isReadOnlyFromProps || fieldset?.isReadOnly === true);

  if ((isDisabled || isReadOnly) && isOpen) {
    setIsOpen(false);
  }
  // Disabling a focused input blurs it, which settles the typed text instead.
  if (isReadOnly && entry != null) {
    setEntry(null);
  }
  // A new date from the parent replaces rejected text.
  if (valueKey !== previousValueKey) {
    setPreviousValueKey(valueKey);
    if (entry?.isFinished === true && value != null) {
      setEntry(null);
    }
  }

  useEffect(() => {
    if (isReadOnly) {
      inputRef.current?.blur();
    }
  }, [isReadOnly]);

  const finishedText = entry?.isFinished === true ? entry.text : null;
  const rules = {format, getIsDateDisabled, max, min};
  const entryError =
    finishedText == null ? null : getEntryError(finishedText, rules);
  const [status, holdStatus] = useHoldDuringPress<InputStatus | undefined>(
    entryError != null && statusFromProps?.type !== 'error'
      ? {message: getEntryErrorMessage(entryError, rules), type: 'error'}
      : statusFromProps,
  );
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(descriptionID, statusMessageID);

  useEntryError({
    error: entryError,
    isFinished: finishedText != null,
    onAllowed: () => onChange(parseDateInput(finishedText ?? '')),
    onEntryErrorChange,
  });

  const displayValue = entry?.text ?? formatDate(value, format);

  const necessity = getNecessity(isOptional, isRequired);

  const handleCalendarChange = useCallback(
    (nextValue: PlainDate) => {
      if (isReadOnly) {
        return;
      }
      onChange(nextValue);
      setEntry(null);
      setIsOpen(false);
      inputRef.current?.focus();
    },
    [isReadOnly, onChange],
  );

  const parseAllowedDate = (text: string): PlainDate | null => {
    return getEntryError(text, rules) == null ? parseDateInput(text) : null;
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (isReadOnly) {
      return;
    }
    const text = event.target.value;
    const date = parseAllowedDate(text);
    setEntry({
      date,
      // An error already shown stays until the text is emptied or allowed.
      isFinished:
        entry?.isFinished === true && date == null && text.trim() !== '',
      text,
    });
    // Typing passes through dates nobody meant (10/28/20 is 2020), so null takes
    // back the last one. Once is enough until there is another date.
    if (date != null || entry?.date !== null) {
      onChange(date);
    }
    if (date != null) {
      calendarRef.current?.navigateTo(date);
    }
  };

  const finishEntry = () => {
    if (isReadOnly || entry == null) {
      return;
    }
    const {text} = entry;
    // Typing already reported the date, unless the bounds have changed since.
    const date = parseAllowedDate(text);
    if (date?.toString() !== entry.date?.toString()) {
      onChange(date);
    }
    if (date != null || text.trim() === '') {
      setEntry(null);
      return;
    }
    // The error message moves what is below the field.
    holdStatus();
    setEntry({date, isFinished: true, text});
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isReadOnly) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      finishEntry();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
    }
  };

  const handleClear = useCallback(() => {
    if (isReadOnly) {
      return;
    }
    onChange(null);
    setEntry(null);
    inputRef.current?.focus();
  }, [isReadOnly, onChange]);

  const mergedRef = useMergeRefs(ref, inputRef);
  return (
    <Field
      className={className}
      description={description}
      descriptionID={descriptionID}
      inputId={inputId}
      isDisabled={isDisabled}
      isLabelHidden={isLabelHidden}
      isReadOnly={isReadOnly}
      {...necessity}
      label={label}
      labelEnd={labelEnd}
      labelIcon={labelIcon}
      labelTooltip={labelTooltip}
      status={
        status == null ? undefined : {...status, messageID: statusMessageID}
      }
      style={style}>
      <div
        className={inputRecipe({
          size,
          status: status?.type,
          hasStartButton: true,
          isDisabled,
          isReadOnly,
        })}
        onClickCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
        onFocusCapture={isReadOnly ? blurReadOnlyInteraction : undefined}
        onKeyDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
        onPointerDownCapture={
          isReadOnly ? preventReadOnlyInteraction : undefined
        }
        ref={wrapperRef}>
        <Popover
          content={
            <Calendar
              getIsDateDisabled={getIsDateDisabled}
              hasAutoFocus={isOpen}
              max={max}
              min={min}
              onChange={handleCalendarChange}
              ref={calendarRef}
              value={value ?? undefined}
              viewDate={value ?? undefined}
            />
          }
          hasAutoFocus={false}
          id={popoverId}
          isEnabled={!isDisabled && !isReadOnly}
          isOpen={isOpen}
          label={`Choose ${label}`}
          offsetY={8}
          onOpenChange={setIsOpen}
          padding={3}>
          <Button
            icon={CalendarIcon}
            isDisabled={isDisabled || isReadOnly}
            isIconOnly
            label={`Choose ${label}`}
            size="sm"
            variant="ghost"
          />
        </Popover>
        <input
          aria-busy={isLoading || undefined}
          aria-controls={popoverId}
          aria-describedby={describedBy}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-invalid={status?.type === 'error' || undefined}
          aria-readonly={isReadOnly || undefined}
          aria-required={isRequired ?? undefined}
          autoComplete="off"
          className={inputStyles.control}
          data-testid={dataTestId}
          disabled={isDisabled}
          id={inputId}
          onBlur={finishEntry}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          readOnly={isReadOnly}
          ref={mergedRef}
          role="combobox"
          tabIndex={isReadOnly ? -1 : undefined}
          type="text"
          value={displayValue}
        />
        <InputEndContent
          clear={
            hasClear === true && !isDisabled && !isReadOnly
              ? {
                  label,
                  isVisible: displayValue !== '' && !isLoading,
                  onClick: handleClear,
                }
              : undefined
          }
          isLoading={isLoading}
          status={status}
        />
      </div>
    </Field>
  );
}

DateInput.displayName = 'DateInput';
