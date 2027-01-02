'use client';

import {
  useId,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputStatus,
} from 'components/Field';
import {getDescribedBy, getStatusMessageID} from 'components/Field/inputUtils';
import {useFieldset} from 'components/Fieldset';
import type {ItemAlign} from 'components/Item';
import {radioGroupRecipe} from 'components/RadioGroup/RadioGroup.recipe';
import {
  RadioGroupContext,
  type RadioGroupOrientation,
  type RadioGroupSize,
} from 'components/RadioGroup/RadioGroupContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

export type {RadioGroupOrientation} from 'components/RadioGroup/RadioGroupContext';

export type RadioGroupProps = {
  /**
   * Vertical alignment of each item's radio and start and end content.
   * `'first-line'` centers them on the first line of the item's label.
   * @default 'center'
   */
  align?: ItemAlign;
  /**
   * Radio list items to render.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the field root.
   */
  className?: string;
  /**
   * Test ID applied to the field root.
   */
  'data-testid'?: string;
  /**
   * Supporting text displayed below the label.
   */
  description?: ReactNode;
  /**
   * HTML name attribute shared by radio inputs for native form submission.
   */
  htmlName?: string;
  /**
   * Whether all radio items are disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the selected value can be changed by the user.
   * Read-only radio items remain enabled for form submission but cannot be
   * focused or activated.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Label text for the radio group.
   */
  label: string;
  /**
   * Content shown at the end of the label row, such as a link. It renders
   * outside the label, so it does not focus the control or change its
   * accessible name. It stays visible when `isLabelHidden` is true.
   */
  labelEnd?: ReactNode;
  /**
   * Help shown from an info button after the label (see `InfoTip`).
   */
  labelTooltip?: ReactNode;
  /**
   * Callback fired when the selected value changes.
   * Memoize with `useCallback` to avoid unnecessary re-renders of radio items.
   */
  onChange: (value: string) => void;
  /**
   * Layout direction of the radio items.
   * @default 'vertical'
   */
  orientation?: RadioGroupOrientation;
  /**
   * Ref forwarded to the field root.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Size of the radio controls.
   * @default 'md'
   */
  size?: RadioGroupSize;
  /**
   * Validation status displayed below the group.
   */
  status?: InputStatus;
  /**
   * Inline styles applied to the field root.
   */
  style?: CSSProperties;
  /**
   * The currently selected value.
   */
  value: string;
} & FieldNecessity;

/**
 * A controlled radio group for single-value selection.
 */
export function RadioGroup({
  align = 'center',
  children,
  className,
  'data-testid': dataTestId,
  description,
  htmlName,
  isDisabled: isDisabledFromProps = false,
  isLabelHidden = false,
  isReadOnly: isReadOnlyFromProps = false,
  isOptional,
  isRequired,
  label,
  labelEnd,
  labelTooltip,
  onChange,
  orientation = 'vertical',
  ref,
  size = 'md',
  status,
  style,
  value,
}: RadioGroupProps): React.JSX.Element {
  const nameId = useId();
  const inputId = useId();
  const labelId = `${inputId}-label`;
  const descriptionID = isNonEmptyReactNode(description)
    ? `${inputId}-description`
    : undefined;
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(descriptionID, statusMessageID);
  const fieldset = useFieldset();
  const groupRef = useRef<HTMLDivElement>(null);
  const isDisabled = isDisabledFromProps || fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled && (isReadOnlyFromProps || fieldset?.isReadOnly === true);
  const contextValue = useMemo(
    () => ({
      align,
      isDisabled,
      isReadOnly,
      isRequired,
      name: htmlName ?? nameId,
      onChange: (nextValue: string) => {
        if (!isReadOnly) {
          onChange(nextValue);
        }
      },
      orientation,
      size,
      value,
    }),
    [
      align,
      htmlName,
      isDisabled,
      isReadOnly,
      isRequired,
      nameId,
      onChange,
      orientation,
      size,
      value,
    ],
  );

  useEffect(() => {
    if (isReadOnly) {
      groupRef.current
        ?.querySelectorAll<HTMLInputElement>('input[type="radio"]')
        .forEach(input => input.blur());
    }
  }, [isReadOnly]);

  const necessity = getNecessity(isOptional, isRequired);

  return (
    <Field
      className={className}
      data-testid={dataTestId}
      inputId={inputId}
      isDisabled={isDisabled}
      isLabelHidden={isLabelHidden}
      isReadOnly={isReadOnly}
      {...necessity}
      label={label}
      labelAs="span"
      labelEnd={labelEnd}
      labelId={labelId}
      labelTooltip={labelTooltip}
      ref={ref}
      status={
        status == null ? undefined : {...status, messageID: statusMessageID}
      }
      statusVariant="detached"
      style={style}>
      <div
        aria-describedby={describedBy}
        aria-invalid={status?.type === 'error' || undefined}
        aria-labelledby={labelId}
        aria-orientation={orientation}
        aria-readonly={isReadOnly || undefined}
        aria-required={isRequired ?? undefined}
        className={radioGroupRecipe({orientation})}
        id={inputId}
        ref={groupRef}
        role="radiogroup">
        <RadioGroupContext value={contextValue}>{children}</RadioGroupContext>
      </div>
    </Field>
  );
}

RadioGroup.displayName = 'RadioGroup';
