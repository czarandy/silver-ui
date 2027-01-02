'use client';

import {
  useCallback,
  useId,
  useMemo,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {checkboxGroupRecipe} from 'components/CheckboxGroup/CheckboxGroup.recipe';
import {
  CheckboxGroupContext,
  type CheckboxGroupOrientation,
  type CheckboxGroupSize,
} from 'components/CheckboxGroup/CheckboxGroupContext';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputStatus,
} from 'components/Field';
import {getDescribedBy, getStatusMessageID} from 'components/Field/inputUtils';
import {useFieldset} from 'components/Fieldset';
import type {ItemAlign} from 'components/Item';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

export type {CheckboxGroupOrientation} from 'components/CheckboxGroup/CheckboxGroupContext';

export type CheckboxGroupProps = {
  /**
   * Vertical alignment of each item's checkbox and start and end content.
   * `'first-line'` centers them on the first line of the item's label.
   * @default 'center'
   */
  align?: ItemAlign;
  /**
   * Checkbox items to render.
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
   * HTML name attribute shared by checkbox inputs for native form submission.
   */
  htmlName?: string;
  /**
   * Whether all checkbox items are disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether all checkbox items are read-only.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Label text for the checkbox group.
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
   * Callback fired when the selected values change.
   * Memoize with `useCallback` to avoid unnecessary re-renders of checkbox items.
   */
  onChange: (value: string[]) => void;
  /**
   * Layout direction of the checkbox items.
   * @default 'vertical'
   */
  orientation?: CheckboxGroupOrientation;
  /**
   * Ref forwarded to the field root.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Size of the checkbox controls.
   * @default 'md'
   */
  size?: CheckboxGroupSize;
  /**
   * Validation status displayed below the group.
   */
  status?: InputStatus;
  /**
   * Inline styles applied to the field root.
   */
  style?: CSSProperties;
  /**
   * The currently selected values.
   */
  value: string[];
} & FieldNecessity;

/**
 * A controlled checkbox group for multi-value selection.
 */
export function CheckboxGroup({
  align = 'center',
  children,
  className,
  'data-testid': dataTestId,
  description,
  htmlName,
  isDisabled: isDisabledFromProps = false,
  isReadOnly: isReadOnlyFromProps = false,
  isLabelHidden = false,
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
}: CheckboxGroupProps): React.JSX.Element {
  const inputId = useId();
  const labelId = `${inputId}-label`;
  const descriptionID = isNonEmptyReactNode(description)
    ? `${inputId}-description`
    : undefined;
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(descriptionID, statusMessageID);
  const fieldset = useFieldset();
  const isDisabled = isDisabledFromProps || fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled && (isReadOnlyFromProps || fieldset?.isReadOnly === true);
  const handleItemChange = useCallback(
    (itemValue: string, isChecked: boolean) => {
      if (isReadOnly) {
        return;
      }
      if (isChecked) {
        onChange(value.includes(itemValue) ? value : [...value, itemValue]);
        return;
      }

      onChange(value.filter(currentValue => currentValue !== itemValue));
    },
    [isReadOnly, onChange, value],
  );
  const selectedValues = useMemo(() => new Set(value), [value]);
  const contextValue = useMemo(
    () => ({
      align,
      htmlName,
      isDisabled,
      isReadOnly,
      onChange: handleItemChange,
      orientation,
      selectedValues,
      size,
    }),
    [
      align,
      isDisabled,
      isReadOnly,
      handleItemChange,
      htmlName,
      orientation,
      selectedValues,
      size,
    ],
  );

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
      description={description}
      descriptionID={descriptionID}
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
        aria-labelledby={labelId}
        className={checkboxGroupRecipe({orientation})}
        id={inputId}
        role="group">
        <CheckboxGroupContext value={contextValue}>
          {children}
        </CheckboxGroupContext>
      </div>
    </Field>
  );
}

CheckboxGroup.displayName = 'CheckboxGroup';
