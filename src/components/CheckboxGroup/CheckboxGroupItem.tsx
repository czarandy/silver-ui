'use client';

import {use, type CSSProperties, type ReactNode, type Ref} from 'react';
import {CheckboxGroupContext} from 'components/CheckboxGroup/CheckboxGroupContext';
import {CheckboxInput, type CheckboxInputProps} from 'components/CheckboxInput';

export interface CheckboxGroupItemProps {
  /**
   * Vertical alignment of the checkbox and the start and end content.
   * `'first-line'` centers them on the first line of the label.
   * @default 'center'
   */
  align?: CheckboxInputProps['align'];
  /**
   * Accessible name applied to the checkbox input, overriding the label text.
   * Use when a rich label has no useful text. Include any visible label wording.
   */
  'aria-label'?: string;
  /**
   * Additional CSS class names applied to the item root.
   */
  className?: string;
  /**
   * Test ID applied to the input element.
   */
  'data-testid'?: string;
  /**
   * Supporting text displayed below the item label.
   */
  description?: ReactNode;
  /**
   * Content rendered after the label and description.
   */
  endContent?: ReactNode;
  /**
   * Where to place `endContent` within the item.
   * @default 'inline'
   */
  endContentPosition?: CheckboxInputProps['endContentPosition'];
  /**
   * Whether this checkbox item is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether this checkbox item is read-only.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Label content for the checkbox item. Supports noninteractive formatting,
   * decorative icons, and badges. Keep links and buttons in the content slots.
   * The label's text supplies the accessible name unless `aria-label` is set.
   */
  label: ReactNode;
  /**
   * Ref forwarded to the input element.
   */
  ref?: Ref<HTMLInputElement>;
  /**
   * Content rendered after the checkbox control and before the label.
   */
  startContent?: ReactNode;
  /**
   * Inline styles applied to the item root.
   */
  style?: CSSProperties;
  /**
   * Value represented by this checkbox item.
   */
  value: string;
}

/**
 * An individual checkbox option within a `CheckboxGroup`.
 */
export function CheckboxGroupItem({
  align = 'center',
  'aria-label': ariaLabel,
  className,
  'data-testid': dataTestId,
  description,
  endContent,
  endContentPosition = 'inline',
  isDisabled: isItemDisabled = false,
  isReadOnly: isItemReadOnly = false,
  label,
  ref,
  startContent,
  style,
  value,
}: CheckboxGroupItemProps): React.JSX.Element {
  const context = use(CheckboxGroupContext);
  if (context == null) {
    throw new Error('CheckboxGroupItem must be used within a CheckboxGroup');
  }

  const isDisabled = context.isDisabled || isItemDisabled;
  const isReadOnly = !isDisabled && (context.isReadOnly || isItemReadOnly);
  const isChecked = context.selectedValues.has(value);

  return (
    <CheckboxInput
      align={align}
      aria-label={ariaLabel}
      className={className}
      data-testid={dataTestId}
      description={description}
      endContent={endContent}
      endContentPosition={endContentPosition}
      htmlName={context.htmlName}
      htmlValue={value}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      label={label}
      onChange={checked => context.onChange(value, checked)}
      ref={ref}
      size={context.size}
      startContent={startContent}
      style={style}
      value={isChecked}
      width={context.orientation === 'horizontal' ? 'auto' : 'full'}
    />
  );
}

CheckboxGroupItem.displayName = 'CheckboxGroupItem';
