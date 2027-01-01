'use client';

import {ChevronDown, ChevronUp} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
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
import {useInputGroup} from 'components/InputGroup';
import {numberInputRecipe} from 'components/NumberInput/NumberInput.recipe';
import {VisuallyHidden} from 'components/VisuallyHidden';
import useMergeRefs from 'hooks/useMergeRefs';
import {useResolvedSize} from 'internal/SizeContext';
import {isComposingEvent} from 'internal/isComposingEvent';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {
  blurReadOnlyInteraction,
  preventReadOnlyInteraction,
} from 'internal/readOnlyInteraction';
import {useEntryError} from 'internal/useEntryError';
import {useHoldDuringPress} from 'internal/useHoldDuringPress';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

/**
 * Why text typed into a `NumberInput` was rejected.
 */
export type NumberEntryError =
  | {
      /**
       * The text isn't a number.
       */
      kind: 'unreadable';
      text: string;
    }
  | {
      /**
       * The number isn't whole, and `isIntegerOnly` is set.
       */
      kind: 'fractional';
      text: string;
      value: number;
    };

type NumberInputBaseProps = {
  /**
   * HTML autocomplete attribute value.
   */
  autoComplete?: string;
  /**
   * Additional CSS class names applied to the field root, or to the input
   * wrapper when the input is inside an `InputGroup`.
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
   * Content rendered after the input, before the spinner, status icon and
   * Clear button. Tab reaches focusable end content before Clear.
   */
  endContent?: ReactNode;
  /**
   * Whether to focus the input on mount.
   * @default false
   */
  hasAutoFocus?: boolean;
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
   * Whether the value is displayed without allowing focus or interaction.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether to restrict input to integer values only.
   * @default false
   */
  isIntegerOnly?: boolean;
  /**
   * Whether scrolling the mouse wheel over the focused input changes its
   * value.
   * @default false
   */
  isWheelEnabled?: boolean;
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
   * Icon rendered beside the label.
   */
  labelIcon?: IconComponent;
  /**
   * Help shown from an info button after the label (see `InfoTip`).
   */
  labelTooltip?: ReactNode;
  /**
   * Maximum allowed value.
   */
  max?: number | null;
  /**
   * Minimum allowed value.
   */
  min?: number | null;
  /**
   * Called when the input loses focus.
   */
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Called when typed text is rejected (on blur or Enter), when the reason or
   * the text changes, and with `null` once there is no error. To show your own
   * message, pass it as an `error` `status`. When a click causes the blur, this
   * is called before the click, so a submit handler can check for an error.
   */
  onEntryErrorChange?: (error: NumberEntryError | null) => void;
  /**
   * Called when Enter is pressed, unless the text isn't a number.
   */
  onEnter?: () => void;
  /**
   * Called when the input receives focus.
   */
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Keyboard event handler for the input.
   */
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  /**
   * Placeholder text.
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
   * Icon shown before the input.
   */
  startIcon?: IconComponent;
  /**
   * Validation status displayed below the input. An `error` status with a
   * message replaces the field's own error for text that isn't a number.
   */
  status?: InputStatus;
  /**
   * Step increment for the number input.
   */
  step?: number | null;
  /**
   * Inline styles applied to the field root, or to the input wrapper when the
   * input is inside an `InputGroup`.
   */
  style?: CSSProperties;
  /**
   * Unit label displayed after the input value.
   */
  units?: string | null;
  /**
   * Controlled numeric value.
   */
  value: number | null;
} & FieldNecessity;

type NumberInputNonClearableProps = NumberInputBaseProps & {
  /**
   * Whether to show a clear button.
   */
  hasClear?: false;
  /**
   * Called when the numeric value changes, including while typing. Text that
   * isn't a number keeps the last value, because there is no value to report.
   */
  onChange: (value: number) => void;
};

type NumberInputClearableProps = NumberInputBaseProps & {
  /**
   * Whether to show a clear button.
   */
  hasClear: true;
  /**
   * Called when the numeric value changes, including while typing. Called with
   * `null` as soon as the text is emptied or isn't a number.
   */
  onChange: (value: number | null) => void;
};

export type NumberInputProps =
  NumberInputClearableProps | NumberInputNonClearableProps;

const styles = {
  units: css({
    color: 'fg.muted',
    fontFamily: 'body',
    fontSize: 'sm',
  }),
} as const;

// Only between groups of three digits, so "1,5" isn't read as 15.
const THOUSANDS_PATTERN = /^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/;

function parseNumberInput(
  input: string,
  options: {isIntegerOnly: boolean},
): number | null {
  const trimmed = input.trim();
  if (trimmed === '' || trimmed === '-') {
    return null;
  }
  const number = Number(
    THOUSANDS_PATTERN.test(trimmed) ? trimmed.replaceAll(',', '') : trimmed,
  );
  if (!Number.isFinite(number)) {
    return null;
  }
  if (options.isIntegerOnly && !Number.isInteger(number)) {
    return null;
  }
  return number;
}

/**
 * Returns why typed text can't be used as the number, or null if it can.
 */
function getEntryError(
  text: string,
  {isIntegerOnly}: {isIntegerOnly: boolean},
): NumberEntryError | null {
  const value = parseNumberInput(text, {isIntegerOnly: false});
  if (value == null) {
    return {kind: 'unreadable', text};
  }
  return isIntegerOnly && !Number.isInteger(value)
    ? {kind: 'fractional', text, value}
    : null;
}

function clampValue(
  value: number,
  min?: number | null,
  max?: number | null,
): number {
  let clamped = value;
  if (min != null && clamped < min) {
    clamped = min;
  }
  if (max != null && clamped > max) {
    clamped = max;
  }
  return clamped;
}

function getDecimalPlaces(value: number): number {
  const [coefficient, exponent = '0'] = value.toString().split('e');
  const decimalPlaces = coefficient.split('.')[1]?.length ?? 0;
  return Math.max(0, decimalPlaces - Number(exponent));
}

function roundToDecimalPlaces(value: number, decimalPlaces: number): number {
  const rounded = Number(value.toFixed(decimalPlaces));
  return rounded === 0 ? 0 : rounded;
}

function getEffectiveStep(step?: number | null): number {
  return step != null && Number.isFinite(step) && step > 0 ? step : 1;
}

function getSteppedValue({
  currentValue,
  direction,
  isIntegerOnly,
  max,
  min,
  step,
}: {
  currentValue: number | null;
  direction: -1 | 1;
  isIntegerOnly: boolean;
  max?: number | null;
  min?: number | null;
  step?: number | null;
}): number | null {
  const effectiveStep = getEffectiveStep(step);
  let nextValue: number;

  if (currentValue == null) {
    nextValue = direction === 1 ? (min ?? 0) : (max ?? 0);
  } else {
    const stepBase = min ?? 0;
    const stepPosition = (currentValue - stepBase) / effectiveStep;
    const nearestStepPosition = Math.round(stepPosition);
    const isAlignedToStep = Math.abs(stepPosition - nearestStepPosition) < 1e-9;
    const nextStepPosition = isAlignedToStep
      ? nearestStepPosition + direction
      : direction === 1
        ? Math.ceil(stepPosition)
        : Math.floor(stepPosition);
    const decimalPlaces = Math.max(
      getDecimalPlaces(currentValue),
      getDecimalPlaces(effectiveStep),
      getDecimalPlaces(stepBase),
      min == null ? 0 : getDecimalPlaces(min),
      max == null ? 0 : getDecimalPlaces(max),
    );
    nextValue = roundToDecimalPlaces(
      stepBase + nextStepPosition * effectiveStep,
      decimalPlaces,
    );
  }

  const clamped = clampValue(nextValue, min, max);
  if (!Number.isFinite(clamped)) {
    return null;
  }
  if (isIntegerOnly && !Number.isInteger(clamped)) {
    return null;
  }
  return clamped;
}

/**
 * Numeric input field with optional min/max bounds and step control. Typed
 * numbers can have commas between thousands, such as "1,500".
 */
export function NumberInput({
  label,
  value,
  onChange,
  onEntryErrorChange,
  size: sizeProp,
  description,
  endContent,
  isLabelHidden = false,
  isOptional,
  isRequired,
  isDisabled: isDisabledFromProps = false,
  isReadOnly: isReadOnlyFromProps = false,
  isIntegerOnly = false,
  isWheelEnabled = false,
  isLoading = false,
  hasClear,
  hasAutoFocus = false,
  htmlName,
  autoComplete,
  min,
  max,
  step,
  units,
  status: statusFromProps,
  labelEnd,
  labelIcon,
  labelTooltip,
  startIcon,
  placeholder,
  onFocus,
  onBlur,
  onEnter,
  onKeyDown,
  className,
  'data-testid': dataTestId,
  style,
  ref,
}: NumberInputProps): React.JSX.Element {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const descriptionID = isNonEmptyReactNode(description)
    ? `${inputId}-description`
    : undefined;
  const inputGroup = useInputGroup();
  const fieldset = useFieldset();
  const isDisabled =
    isDisabledFromProps ||
    inputGroup?.isDisabled === true ||
    fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled &&
    (isReadOnlyFromProps ||
      inputGroup?.isReadOnly === true ||
      fieldset?.isReadOnly === true);
  const size = useResolvedSize(inputGroup?.size, sizeProp);
  const numberInputStyles = numberInputRecipe({size});
  // Typed text that isn't settled into a number yet. When it is finished (blur
  // or Enter) but isn't a number, it stays, with an error, until corrected.
  const [entry, setEntry] = useState<{
    isFinished: boolean;
    text: string;
  } | null>(null);
  const [previousValue, setPreviousValue] = useState(value);
  // A new value from the parent replaces rejected text, except for null in a
  // clearable field: that is what the rejected text itself reported.
  if (!Object.is(value, previousValue)) {
    setPreviousValue(value);
    if (entry?.isFinished === true && (value != null || hasClear !== true)) {
      setEntry(null);
    }
  }
  const displayValue = entry?.text ?? (value == null ? '' : String(value));

  const finishedText = entry?.isFinished === true ? entry.text : null;
  const entryError =
    finishedText == null ? null : getEntryError(finishedText, {isIntegerOnly});
  const hasCustomMessage =
    statusFromProps?.type === 'error' &&
    isNonEmptyReactNode(statusFromProps.message);
  const currentStatus: InputStatus | undefined =
    entryError != null && !hasCustomMessage
      ? {
          message: isIntegerOnly ? 'Enter a whole number' : 'Enter a number',
          type: 'error',
        }
      : statusFromProps;
  const [status, holdStatus] = useHoldDuringPress(currentStatus);
  const entryMessage = entryError == null ? null : currentStatus?.message;
  const effectiveStatusType = status?.type ?? inputGroup?.statusType;
  // A group has no room for a message by the input, so the group shows it. The
  // input keeps a hidden copy, since another input's message may be showing.
  const setGroupEntryError = inputGroup?.setEntryError;
  useIsomorphicLayoutEffect(() => {
    if (entryMessage == null) {
      return;
    }
    setGroupEntryError?.(inputId, entryMessage);
    return () => setGroupEntryError?.(inputId, null);
  }, [entryMessage, inputId, setGroupEntryError]);
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(descriptionID, statusMessageID);

  const parsedDisplayValue = useMemo(
    () => parseNumberInput(displayValue, {isIntegerOnly}),
    [displayValue, isIntegerOnly],
  );
  const valueForStepping =
    entry == null
      ? value
      : entry.text.trim() === ''
        ? null
        : (parsedDisplayValue ?? value);

  const changeValue = useCallback(
    (nextValue: number): void => {
      setEntry(null);
      if (nextValue !== value) {
        onChange(nextValue);
      }
    },
    [onChange, value],
  );

  /**
   * Settles typed text. Returns false when it isn't a number.
   */
  const finishEntry = (): boolean => {
    if (entry == null) {
      return true;
    }
    const {text} = entry;
    const parsed = parseNumberInput(text, {isIntegerOnly});
    if (parsed != null) {
      changeValue(clampValue(parsed, min, max));
      return true;
    }
    if (text.trim() === '') {
      setEntry(null);
      return true;
    }
    // The error message moves what is below the field.
    holdStatus();
    setEntry({isFinished: true, text});
    return false;
  };

  useEntryError({
    error: entryError,
    isFinished: finishedText != null,
    onAllowed: finishEntry,
    onEntryErrorChange,
  });

  const stepValue = useCallback(
    (direction: -1 | 1): void => {
      const nextValue = getSteppedValue({
        currentValue: valueForStepping,
        direction,
        isIntegerOnly,
        max,
        min,
        step,
      });
      if (nextValue != null) {
        changeValue(nextValue);
      }
    },
    [changeValue, isIntegerOnly, max, min, step, valueForStepping],
  );

  const decrementValue = getSteppedValue({
    currentValue: valueForStepping,
    direction: -1,
    isIntegerOnly,
    max,
    min,
    step,
  });
  const incrementValue = getSteppedValue({
    currentValue: valueForStepping,
    direction: 1,
    isIntegerOnly,
    max,
    min,
    step,
  });
  const isDecrementDisabled =
    isDisabled ||
    isReadOnly ||
    decrementValue == null ||
    decrementValue === valueForStepping;
  const isIncrementDisabled =
    isDisabled ||
    isReadOnly ||
    incrementValue == null ||
    incrementValue === valueForStepping;

  useEffect(() => {
    const input = inputRef.current;
    if (!isWheelEnabled || input == null) {
      return;
    }

    const handleWheel = (event: WheelEvent): void => {
      if (
        isDisabled ||
        isReadOnly ||
        document.activeElement !== input ||
        event.deltaY === 0 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }
      event.preventDefault();
      stepValue(event.deltaY < 0 ? 1 : -1);
    };

    input.addEventListener('wheel', handleWheel, {passive: false});
    return () => {
      input.removeEventListener('wheel', handleWheel);
    };
  }, [isDisabled, isReadOnly, isWheelEnabled, stepValue]);

  useEffect(() => {
    if (!isReadOnly) {
      return;
    }
    inputRef.current?.blur();
    const animationFrame = requestAnimationFrame(() => {
      setEntry(null);
    });
    return () => cancelAnimationFrame(animationFrame);
  }, [isReadOnly]);

  const necessity = getNecessity(isOptional, isRequired);

  const mergedRef = useMergeRefs(ref, inputRef);
  const unitsNode = isNonEmptyReactNode(units) ? (
    <span className={styles.units}>{units}</span>
  ) : null;
  const inputWrapper = (
    <div
      className={cx(
        inputRecipe({
          size,
          status: effectiveStatusType,
          isDisabled,
          isReadOnly,
        }),
        inputGroup != null ? className : undefined,
      )}
      onClickCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      onFocusCapture={isReadOnly ? blurReadOnlyInteraction : undefined}
      onKeyDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      onPointerDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      style={inputGroup != null ? style : undefined}>
      {startIcon != null ? (
        <span className={inputStyles.iconSlot}>
          <Icon color="secondary" icon={startIcon} size="sm" />
        </span>
      ) : null}
      <input
        aria-busy={isLoading || undefined}
        aria-describedby={describedBy}
        aria-invalid={status?.type === 'error' || undefined}
        aria-label={inputGroup != null ? label : undefined}
        aria-required={isRequired ?? undefined}
        aria-valuemax={max ?? undefined}
        aria-valuemin={min ?? undefined}
        aria-valuenow={parsedDisplayValue ?? undefined}
        autoComplete={autoComplete}
        autoFocus={hasAutoFocus && !isReadOnly}
        className={inputStyles.control}
        data-autofocus={(hasAutoFocus && !isReadOnly) || undefined}
        data-testid={dataTestId}
        disabled={isDisabled}
        id={inputId}
        inputMode={isIntegerOnly ? 'numeric' : 'decimal'}
        name={htmlName}
        onBlur={event => {
          if (!isReadOnly) {
            finishEntry();
          }
          onBlur?.(event);
        }}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          if (isReadOnly) {
            return;
          }
          const nextValue = event.target.value;
          const parsed = parseNumberInput(nextValue, {isIntegerOnly});
          // An error already shown stays until the text is emptied or a number.
          setEntry(previous => ({
            isFinished:
              previous?.isFinished === true &&
              parsed == null &&
              nextValue.trim() !== '',
            text: nextValue,
          }));
          if (parsed != null) {
            const clamped = clampValue(parsed, min, max);
            if (clamped !== value) {
              onChange(clamped);
            }
          } else if (hasClear === true && value != null) {
            onChange(null);
          }
        }}
        onFocus={onFocus}
        onKeyDown={event => {
          if (!isComposingEvent(event)) {
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              stepValue(1);
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              stepValue(-1);
            } else if (
              event.key === 'Home' &&
              min != null &&
              Number.isFinite(min) &&
              (!isIntegerOnly || Number.isInteger(min))
            ) {
              event.preventDefault();
              changeValue(min);
            } else if (
              event.key === 'End' &&
              max != null &&
              Number.isFinite(max) &&
              (!isIntegerOnly || Number.isInteger(max))
            ) {
              event.preventDefault();
              changeValue(max);
            } else if (event.key === 'Enter') {
              if (finishEntry()) {
                onEnter?.();
              }
            }
          }
          onKeyDown?.(event);
        }}
        placeholder={placeholder}
        readOnly={isReadOnly}
        ref={mergedRef}
        required={isRequired ?? undefined}
        role="spinbutton"
        tabIndex={isReadOnly ? -1 : undefined}
        type="text"
        value={displayValue}
      />
      {inputGroup != null && isNonEmptyReactNode(entryMessage) ? (
        <VisuallyHidden id={statusMessageID}>{entryMessage}</VisuallyHidden>
      ) : null}

      <InputEndContent
        clear={
          hasClear === true && !isDisabled && !isReadOnly
            ? {
                label,
                isVisible: displayValue !== '',
                onClick: () => {
                  onChange(null);
                  setEntry(null);
                  inputRef.current?.focus();
                },
              }
            : undefined
        }
        endContent={
          unitsNode != null || isNonEmptyReactNode(endContent) ? (
            <>
              {unitsNode}
              {endContent}
            </>
          ) : null
        }
        isLoading={isLoading}
        status={status}
        trailingContent={
          isReadOnly ? null : (
            <span className={numberInputStyles.stepper}>
              <button
                aria-label="Increment value"
                className={numberInputStyles.stepperButton}
                data-silver-toolbar-skip
                disabled={isIncrementDisabled}
                onClick={() => {
                  inputRef.current?.focus({preventScroll: true});
                  stepValue(1);
                }}
                onPointerDown={event => {
                  event.preventDefault();
                }}
                tabIndex={-1}
                type="button">
                <Icon icon={ChevronUp} size="sm" />
              </button>
              <button
                aria-label="Decrement value"
                className={numberInputStyles.stepperButton}
                data-silver-toolbar-skip
                disabled={isDecrementDisabled}
                onClick={() => {
                  inputRef.current?.focus({preventScroll: true});
                  stepValue(-1);
                }}
                onPointerDown={event => {
                  event.preventDefault();
                }}
                tabIndex={-1}
                type="button">
                <Icon icon={ChevronDown} size="sm" />
              </button>
            </span>
          )
        }
      />
    </div>
  );

  if (inputGroup != null) {
    return inputWrapper;
  }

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
      {inputWrapper}
    </Field>
  );
}

NumberInput.displayName = 'NumberInput';
