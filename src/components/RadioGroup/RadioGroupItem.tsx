'use client';

import {use, useId, type CSSProperties, type ReactNode, type Ref} from 'react';
import {Item, type ItemAlign} from 'components/Item';
import {radioGroupItemRecipe} from 'components/RadioGroup/RadioGroup.recipe';
import {RadioGroupContext} from 'components/RadioGroup/RadioGroupContext';
import {ReadOnlyInteractionBoundary} from 'internal/ReadOnlyInteractionBoundary';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

export interface RadioGroupItemProps {
  /**
   * Vertical alignment of the radio and the start and end content.
   * `'first-line'` centers them on the first line of the label.
   * @default 'center'
   */
  align?: ItemAlign;
  /**
   * Accessible name applied to the radio input, overriding the label text.
   * Use when a rich label has no useful text. Include any visible label wording.
   */
  'aria-label'?: string;
  /**
   * Additional CSS class names applied to the item root.
   */
  className?: string;
  /**
   * Test ID applied to the item root.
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
   * Whether this radio item is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Label content for the radio item. Supports noninteractive formatting,
   * decorative icons, and badges. Keep links and buttons in `endContent`.
   * The label's text supplies the accessible name unless `aria-label` is set.
   */
  label: ReactNode;
  /**
   * Ref forwarded to the item root.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Content rendered after the radio control and before the label.
   */
  startContent?: ReactNode;
  /**
   * Inline styles applied to the item root.
   */
  style?: CSSProperties;
  /**
   * Value represented by this radio item.
   */
  value: string;
}

/**
 * An individual radio option within a `RadioGroup`.
 */
export function RadioGroupItem({
  align = 'center',
  'aria-label': ariaLabel,
  className,
  'data-testid': dataTestId,
  description,
  endContent,
  isDisabled: isItemDisabled = false,
  label,
  ref,
  startContent,
  style,
  value,
}: RadioGroupItemProps): React.JSX.Element {
  const context = use(RadioGroupContext);
  if (context == null) {
    throw new Error('RadioGroupItem must be used within a RadioGroup');
  }

  const id = useId();
  const descriptionId = useId();
  const isDisabled = context.isDisabled || isItemDisabled;
  const isReadOnly = !isDisabled && context.isReadOnly;
  const isChecked = context.value === value;
  const size = context.size;
  const classes = radioGroupItemRecipe({
    align,
    size,
    isChecked,
    isDisabled,
    isReadOnly,
  });
  const control = (
    <span className={classes.controlWrap}>
      <input
        aria-describedby={
          isNonEmptyReactNode(description) ? descriptionId : undefined
        }
        aria-label={ariaLabel}
        checked={isChecked}
        className={classes.input}
        disabled={isDisabled}
        id={id}
        name={context.name}
        onChange={event => {
          if (isReadOnly) {
            event.preventDefault();
            return;
          }
          context.onChange(value);
        }}
        onClick={event => {
          // Radio inputs do not natively support `readOnly`. Canceling the
          // click prevents mouse, label, Space-key, and arrow-key activation
          // from changing the native checked state before React restores the
          // controlled value.
          if (isReadOnly) {
            event.preventDefault();
          }
        }}
        onFocus={event => {
          if (isReadOnly) {
            event.currentTarget.blur();
          }
        }}
        onPointerDown={event => {
          if (isReadOnly) {
            event.preventDefault();
          }
        }}
        required={context.isRequired}
        tabIndex={isReadOnly ? -1 : undefined}
        type="radio"
        value={value}
      />
      <span aria-hidden="true" className={classes.radio}>
        {isChecked ? <span className={classes.dot} /> : null}
      </span>
    </span>
  );

  return (
    <Item
      align={align}
      className={className}
      data-testid={dataTestId}
      description={
        isNonEmptyReactNode(description) ? (
          <span id={descriptionId}>{description}</span>
        ) : undefined
      }
      endContent={
        isNonEmptyReactNode(endContent) ? (
          <ReadOnlyInteractionBoundary isReadOnly={isReadOnly}>
            {endContent}
          </ReadOnlyInteractionBoundary>
        ) : undefined
      }
      endContentPosition="inline"
      isDisabled={isDisabled}
      label={
        <label className={classes.label} htmlFor={id}>
          {label}
        </label>
      }
      leadingContent={control}
      // Zero, like `CheckboxInput`, so the radio lines up with the leading edge
      // of other form controls stacked above and below it. Row spacing comes
      // from the group's gap instead.
      padding={0}
      ref={ref}
      startContent={
        isNonEmptyReactNode(startContent) ? (
          <ReadOnlyInteractionBoundary isReadOnly={isReadOnly}>
            {startContent}
          </ReadOnlyInteractionBoundary>
        ) : undefined
      }
      style={style}
      width={context.orientation === 'horizontal' ? 'auto' : 'full'}
    />
  );
}

RadioGroupItem.displayName = 'RadioGroupItem';
