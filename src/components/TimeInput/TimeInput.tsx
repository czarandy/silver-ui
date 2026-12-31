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
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {parseTimeInput} from 'internal/parseTimeInput';
import {
  blurReadOnlyInteraction,
  preventReadOnlyInteraction,
} from 'internal/readOnlyInteraction';
import {Temporal} from 'internal/temporal';
import {roundTimeBound} from 'internal/time';
import useLatest from 'internal/useLatest';
import {cx} from 'utils/cx';

const styles = timeInputRecipe();
const triggerStyles = buttonRecipe({
  variant: 'ghost',
  size: 'sm',
  iconOnly: true,
});

export type PlainTime = Temporal.PlainTime;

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
   * Called when the time value changes.
   */
  onChange: (value: PlainTime | null) => void;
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
   * Validation status displayed below the input.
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
  status,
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
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(descriptionID, statusMessageID);
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerTriggerRef = useRef<HTMLButtonElement>(null);
  const fieldset = useFieldset();
  const isDisabled = isDisabledFromProps || fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled && (isReadOnlyFromProps || fieldset?.isReadOnly === true);

  if ((isDisabled || isReadOnly) && isOpen) {
    setIsOpen(false);
  }

  useEffect(() => {
    if (isDisabled || isReadOnly) {
      inputRef.current?.blur();
    }
  }, [isDisabled, isReadOnly]);

  const handlePaste = useLatest((event: ClipboardEvent) => {
    if (isReadOnly || inputRef.current?.matches(':focus') !== true) {
      return;
    }
    const time = parseTimeInput(event.clipboardData?.getData('text') ?? '');
    if (time != null) {
      event.preventDefault();
      // Don't report seconds that the field can't show.
      onChange(hasSeconds ? time : time.with({second: 0}));
    }
  });

  // Browsers don't paste into time inputs themselves. Listen on the document
  // because Firefox fires the event on the body, not on the focused input.
  useEffect(() => {
    const listener = (event: ClipboardEvent): void =>
      handlePaste.current(event);
    document.addEventListener('paste', listener);
    return () => document.removeEventListener('paste', listener);
  }, [handlePaste]);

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
                max={max}
                min={min}
                onChange={onChange}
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
          onBlur={onBlur}
          onChange={event => {
            if (!isReadOnly) {
              onChange(fromInputString(event.target.value));
            }
          }}
          onFocus={onFocus}
          placeholder={placeholder}
          readOnly={isReadOnly}
          ref={mergedRef}
          step={step ?? (hasSeconds ? 1 : 60)}
          tabIndex={isReadOnly ? -1 : undefined}
          type="time"
          value={toInputString(value, hasSeconds)}
        />
        <InputEndContent
          clear={
            hasClear === true && !isDisabled && !isReadOnly
              ? {
                  label,
                  isVisible: value != null,
                  onClick: () => {
                    onChange(null);
                    inputRef.current?.focus();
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
