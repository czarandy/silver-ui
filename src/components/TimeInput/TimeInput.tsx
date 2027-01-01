'use client';

import {Clock} from 'lucide-react';
import {
  useId,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {buttonRecipe} from 'components/Button/Button.recipe';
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
import {Icon, type IconComponent} from 'components/Icon';
import {Popover} from 'components/Popover';
import {timeInputRecipe} from 'components/TimeInput/TimeInput.recipe';
import useMergeRefs from 'hooks/useMergeRefs';
import {TimePickerPanel} from 'internal/TimePickerPanel';
import {getCachedDateTimeFormat} from 'internal/dateTimeFormat';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {parseTimeInput} from 'internal/parseTimeInput';
import {
  blurReadOnlyInteraction,
  preventReadOnlyInteraction,
} from 'internal/readOnlyInteraction';
import {Temporal} from 'internal/temporal';
import {roundTimeBound} from 'internal/time';
import {useEntryError} from 'internal/useEntryError';
import {useHoldDuringPress} from 'internal/useHoldDuringPress';
import useLatest from 'internal/useLatest';
import {cx} from 'utils/cx';

const styles = timeInputRecipe();
const triggerStyles = buttonRecipe({
  variant: 'ghost',
  size: 'sm',
  iconOnly: true,
});

export type PlainTime = Temporal.PlainTime;

/**
 * Why a time typed into a `TimeInput` was rejected.
 */
export type TimeEntryError =
  | {
      /**
       * Part of the time is missing. Browsers don't reveal the part that was
       * typed, so `text` is empty.
       */
      kind: 'incomplete';
      text: string;
    }
  | {
      /**
       * Outside `min` and `max`.
       */
      kind: 'outOfRange';
      text: string;
      value: PlainTime;
    };

export type TimeInputProps = {
  /**
   * Additional CSS class names applied to the input wrapper.
   */
  className?: string;
  /**
   * Test ID applied to the input element.
   */
  'data-testid'?: string;
  /**
   * Supporting text displayed below the label.
   */
  description?: ReactNode;
  /**
   * Whether to focus the input on mount.
   * @default false
   */
  hasAutoFocus?: boolean;
  /**
   * Whether to show a clear button when a value is set.
   * @default false
   */
  hasClear?: boolean;
  /**
   * Whether the input includes a seconds field.
   * @default false
   */
  hasSeconds?: boolean;
  /**
   * HTML name attribute.
   */
  htmlName?: string;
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
   * Whether the input is loading.
   * @default false
   */
  isLoading?: boolean;
  /**
   * Whether the value is displayed without allowing focus or interaction.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Field label.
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
   * Latest allowed time.
   */
  max?: PlainTime;
  /**
   * Earliest allowed time.
   */
  min?: PlainTime;
  /**
   * Called when the input loses focus.
   */
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Called when the time changes, including while typing. Called with `null`
   * when the time is emptied, incomplete, or outside `min` and `max`.
   */
  onChange: (value: PlainTime | null) => void;
  /**
   * Called when a typed time is rejected (on blur or Enter), when the reason or
   * the time changes, and with `null` once there is no error. To show your own
   * message, pass it as an `error` `status`. When a click causes the blur, this
   * is called before the click, so a submit handler can check for an error.
   */
  onEntryErrorChange?: (error: TimeEntryError | null) => void;
  /**
   * Called when the input gains focus.
   */
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Placeholder text.
   * @default 'Select a time'
   */
  placeholder?: string;
  /**
   * Ref forwarded to the input element.
   */
  ref?: Ref<HTMLInputElement>;
  /**
   * Visual size.
   * @default 'md'
   */
  size?: InputSize;
  /**
   * Validation status displayed below the input. An `error` status replaces the
   * field's own error for a time that is incomplete or outside `min` and `max`.
   */
  status?: InputStatus;
  /**
   * Step increment in seconds for the time picker.
   */
  step?: number;
  /**
   * Inline styles applied to the input wrapper.
   */
  style?: CSSProperties;
  /**
   * Controlled time value. Pass `null` for an empty input.
   */
  value: PlainTime | null;
} & FieldNecessity;

function toInputString(
  time: PlainTime | null | undefined,
  hasSeconds: boolean,
): string {
  if (time == null) {
    return '';
  }
  return time.toString({
    smallestUnit: hasSeconds ? 'second' : 'minute',
  });
}

function fromInputString(value: string): PlainTime | null {
  if (value === '') {
    return null;
  }
  try {
    return Temporal.PlainTime.from(value);
  } catch {
    return null;
  }
}

type TimeRules = {hasSeconds: boolean; max?: PlainTime; min?: PlainTime};

/**
 * Returns why a time (null if incomplete) isn't allowed, or null if it is. A
 * `min` later than `max` allows an overnight range.
 */
function getEntryError(
  time: PlainTime | null,
  {hasSeconds, max, min}: TimeRules,
): TimeEntryError | null {
  if (time == null) {
    return {kind: 'incomplete', text: ''};
  }
  const isAfterMin =
    min == null ||
    Temporal.PlainTime.compare(time, roundTimeBound(min, 'min', hasSeconds)) >=
      0;
  const isBeforeMax =
    max == null ||
    Temporal.PlainTime.compare(time, roundTimeBound(max, 'max', hasSeconds)) <=
      0;
  const isOvernight =
    min != null && max != null && Temporal.PlainTime.compare(min, max) > 0;
  const isAllowed = isOvernight
    ? isAfterMin || isBeforeMax
    : isAfterMin && isBeforeMax;
  return isAllowed
    ? null
    : {kind: 'outOfRange', text: toInputString(time, hasSeconds), value: time};
}

function getEntryErrorMessage(
  {kind}: TimeEntryError,
  {hasSeconds, max, min}: TimeRules,
): string {
  if (kind === 'incomplete') {
    return 'Enter a complete time';
  }
  const format = (bound: PlainTime | undefined, type: 'max' | 'min'): string =>
    bound == null
      ? ''
      : getCachedDateTimeFormat({
          hour: 'numeric',
          minute: '2-digit',
          ...(hasSeconds ? {second: '2-digit'} : undefined),
        }).format(roundTimeBound(bound, type, hasSeconds));
  if (min != null && max != null) {
    return `Choose a time between ${format(min, 'min')} and ${format(max, 'max')}`;
  }
  return min != null
    ? `Choose a time at or after ${format(min, 'min')}`
    : `Choose a time at or before ${format(max, 'max')}`;
}

/**
 * Editable time field with a clock-triggered column picker and optional seconds.
 * Picker selections apply immediately; Done just closes the picker.
 * Pasting a complete time such as "14:30" or "2:30 PM" sets the value; any
 * other pasted text is ignored.
 */
export function TimeInput({
  label,
  value,
  onBlur,
  onChange,
  onEntryErrorChange,
  onFocus,
  hasSeconds = false,
  hasClear = false,
  hasAutoFocus = false,
  min,
  max,
  step,
  size = 'md',
  description,
  isLabelHidden = false,
  isOptional,
  isRequired,
  isDisabled: isDisabledFromProps = false,
  isLoading = false,
  isReadOnly: isReadOnlyFromProps = false,
  htmlName,
  status: statusFromProps,
  labelEnd,
  labelIcon,
  labelTooltip,
  placeholder = 'Select a time',
  className,
  'data-testid': dataTestId,
  style,
  ref,
}: TimeInputProps): React.JSX.Element {
  const inputId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const descriptionID = isNonEmptyReactNode(description)
    ? `${inputId}-description`
    : undefined;
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerTriggerRef = useRef<HTMLButtonElement>(null);
  const fieldset = useFieldset();
  const isDisabled = isDisabledFromProps || fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled && (isReadOnlyFromProps || fieldset?.isReadOnly === true);

  if ((isDisabled || isReadOnly) && isOpen) {
    setIsOpen(false);
  }

  // The time picker ignores fractions of a second, so round them off for all.
  const bounds = {
    hasSeconds,
    max: max == null ? undefined : roundTimeBound(max, 'max', true),
    min: min == null ? undefined : roundTimeBound(min, 'min', true),
  };

  // A typed time that isn't allowed: outside the bounds, or null for one that
  // is incomplete. Once finished (blur or Enter) it stays, with an error, until
  // corrected.
  const [rejected, setRejected] = useState<{
    isFinished: boolean;
    time: PlainTime | null;
  } | null>(null);
  if (isReadOnly && rejected != null) {
    setRejected(null);
  }
  // A new time from the parent replaces a rejected one.
  const valueKey = value?.toString();
  const [previousValueKey, setPreviousValueKey] = useState(valueKey);
  if (valueKey !== previousValueKey) {
    setPreviousValueKey(valueKey);
    if (rejected?.isFinished === true && value != null) {
      setRejected(null);
    }
  }

  useEffect(() => {
    if (isDisabled || isReadOnly) {
      inputRef.current?.blur();
    }
  }, [isDisabled, isReadOnly]);

  const entryError =
    rejected?.isFinished === true ? getEntryError(rejected.time, bounds) : null;
  const [status, holdStatus] = useHoldDuringPress<InputStatus | undefined>(
    entryError != null && statusFromProps?.type !== 'error'
      ? {message: getEntryErrorMessage(entryError, bounds), type: 'error'}
      : statusFromProps,
  );
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(descriptionID, statusMessageID);

  // The browser reports a partly typed time as an empty value.
  const isIncomplete = (): boolean =>
    inputRef.current?.validity.badInput === true;

  const handleChange = (time: PlainTime | null): void => {
    const isAllowed =
      time == null ? !isIncomplete() : getEntryError(time, bounds) == null;
    if (isAllowed) {
      setRejected(null);
      onChange(time);
      return;
    }
    // An error already shown stays until the time is emptied or allowed.
    setRejected({isFinished: rejected?.isFinished === true, time});
    if (rejected == null) {
      onChange(null);
    }
  };
  const handleChangeRef = useLatest(handleChange);

  useEntryError({
    error: entryError,
    isFinished: rejected?.isFinished === true,
    onAllowed: () => handleChange(rejected?.time ?? null),
    onEntryErrorChange,
  });

  // Browsers don't paste into time inputs themselves. Listen on the document
  // because Firefox fires the event on the body, not on the focused input.
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent): void => {
      if (inputRef.current?.matches(':focus') !== true) {
        return;
      }
      const time = parseTimeInput(event.clipboardData?.getData('text') ?? '');
      if (time != null) {
        event.preventDefault();
        // Don't report seconds that the field can't show.
        handleChangeRef.current(hasSeconds ? time : time.with({second: 0}));
      }
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handleChangeRef, hasSeconds]);

  const finishEntry = (): void => {
    const time = rejected?.time ?? null;
    if (time == null && !isIncomplete()) {
      setRejected(null);
      return;
    }
    // The error message moves what is below the field.
    holdStatus();
    setRejected({isFinished: true, time});
  };

  const necessity = getNecessity(isOptional, isRequired);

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
        }>
        <Popover
          content={
            isOpen ? (
              <TimePickerPanel
                hasSeconds={hasSeconds}
                max={bounds.max}
                min={bounds.min}
                onChange={handleChange}
                onDone={() => {
                  setIsOpen(false);
                  pickerTriggerRef.current?.focus();
                }}
                step={step}
                value={value}
              />
            ) : null
          }
          hasCloseButton={false}
          isEnabled={!isDisabled && !isReadOnly}
          isOpen={isOpen}
          label={`Choose ${label}`}
          offsetY={8}
          onOpenChange={setIsOpen}>
          {/* Avoid a focus-triggered tooltip opening during native popover focus restoration. */}
          <button
            aria-label={`Choose ${label}`}
            className={triggerStyles.root}
            disabled={isDisabled || isReadOnly}
            ref={pickerTriggerRef}
            type="button">
            <Icon icon={Clock} size="sm" />
          </button>
        </Popover>
        <input
          aria-busy={isLoading || undefined}
          aria-describedby={describedBy}
          aria-invalid={status?.type === 'error' || undefined}
          aria-required={isRequired ?? undefined}
          autoFocus={hasAutoFocus && !isReadOnly}
          className={cx(inputStyles.control, styles.input)}
          data-autofocus={(hasAutoFocus && !isReadOnly) || undefined}
          data-testid={dataTestId}
          disabled={isDisabled}
          id={inputId}
          max={toInputString(
            max == null ? max : roundTimeBound(max, 'max', hasSeconds),
            hasSeconds,
          )}
          min={toInputString(
            min == null ? min : roundTimeBound(min, 'min', hasSeconds),
            hasSeconds,
          )}
          name={htmlName}
          onBlur={event => {
            finishEntry();
            onBlur?.(event);
          }}
          onChange={event => {
            if (!isReadOnly) {
              handleChange(fromInputString(event.target.value));
            }
          }}
          onFocus={onFocus}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              finishEntry();
            }
          }}
          onKeyUp={() => {
            // Emptying a partly typed time fires no other event.
            if (rejected?.time === null && !isIncomplete()) {
              setRejected(null);
            }
          }}
          placeholder={placeholder}
          readOnly={isReadOnly}
          ref={mergedRef}
          step={step ?? (hasSeconds ? 1 : 60)}
          tabIndex={isReadOnly ? -1 : undefined}
          type="time"
          value={toInputString(rejected?.time ?? value, hasSeconds)}
        />
        <InputEndContent
          clear={
            hasClear === true && !isDisabled && !isReadOnly
              ? {
                  label,
                  isVisible: value != null || rejected != null,
                  onClick: () => {
                    setRejected(null);
                    onChange(null);
                    if (inputRef.current != null) {
                      // React sees a partly typed time as already empty.
                      inputRef.current.value = '';
                      inputRef.current.focus();
                    }
                  },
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

TimeInput.displayName = 'TimeInput';
