'use client';

import {Check, Minus} from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {checkboxInputRecipe} from 'components/CheckboxInput/CheckboxInput.recipe';
import type {FieldNecessity, InputStatus} from 'components/Field';
import {getDescribedBy, getStatusMessageID} from 'components/Field/inputUtils';
import {useFieldset} from 'components/Fieldset';
import {Icon, type IconComponent} from 'components/Icon';
import {InfoTip} from 'components/InfoTip';
import {Item, type ItemAlign} from 'components/Item';
import {Spinner} from 'components/Spinner';
import {VisuallyHidden} from 'components/VisuallyHidden';
import useMergeRefs from 'hooks/useMergeRefs';
import {NecessityIndicator} from 'internal/NecessityIndicator';
import {ReadOnlyInteractionBoundary} from 'internal/ReadOnlyInteractionBoundary';
import {StatusMessage} from 'internal/StatusMessage';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import type {SpacingToken} from 'internal/spacingTokens';
import type {WidthValue} from 'internal/toPixelSize';
import {cx} from 'utils/cx';

export type CheckboxInputSize = 'sm' | 'md' | 'lg';
export type CheckboxInputValue = boolean | 'indeterminate';

export type CheckboxInputProps = {
  /**
   * Vertical alignment of the checkbox and the start and end content.
   * `'first-line'` centers them on the first line of the label.
   * @default 'center'
   */
  align?: ItemAlign;
  /**
   * Accessible name applied to the checkbox input, overriding the label text.
   * Use when a rich label has no useful text. Include any visible label wording.
   */
  'aria-label'?: string;
  /**
   * Additional CSS class names applied to the root element.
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
   * Content rendered after the label.
   */
  endContent?: ReactNode;
  /**
   * Where to place `endContent` within the item.
   * `'end'` pushes it to the trailing edge; `'inline'` keeps it next to the label.
   * @default 'inline'
   */
  endContentPosition?: 'end' | 'inline';
  /**
   * HTML name attribute for native form submission.
   */
  htmlName?: string;
  /**
   * HTML value attribute for native form submission.
   */
  htmlValue?: string;
  /**
   * Whether the checkbox is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Whether the checkbox is in a loading state.
   * @default false
   */
  isLoading?: boolean;
  /**
   * Whether the checkbox is read-only.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Field label content.
   */
  label: ReactNode;
  /**
   * Optional content shown before the label.
   */
  labelIcon?: IconComponent;
  /**
   * Help shown from an info button after the label (see `InfoTip`). The
   * button sits outside the label element, so pressing it never toggles the
   * checkbox. It is not rendered while `isLabelHidden` is true.
   */
  labelTooltip?: ReactNode;
  /**
   * Called when the input loses focus.
   */
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Called when the checked state changes.
   */
  onChange: (checked: boolean, event: ChangeEvent<HTMLInputElement>) => void;
  /**
   * Called when the input receives focus.
   */
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Inner padding around the checkbox row.
   * @default 0
   */
  padding?: SpacingToken;
  /**
   * Ref forwarded to the input element.
   */
  ref?: Ref<HTMLInputElement>;
  /**
   * Visual size of the checkbox.
   * @default 'md'
   */
  size?: CheckboxInputSize;
  /**
   * Content rendered after the checkbox control and before the label.
   */
  startContent?: ReactNode;
  /**
   * Validation status displayed below the checkbox.
   */
  status?: InputStatus;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
  /**
   * Current checked state: true, false, or 'indeterminate'.
   */
  value: CheckboxInputValue;
  /**
   * Width of the checkbox item. Numbers are pixels, strings are used as-is,
   * `'full'` fills the container.
   * @default 'full'
   */
  width?: WidthValue;
} & FieldNecessity;

/**
 * A checkbox input with label, description, and validation support.
 */
export function CheckboxInput({
  align = 'center',
  'aria-label': ariaLabel,
  label,
  value,
  onChange,
  description,
  endContent,
  endContentPosition = 'inline',
  htmlName,
  htmlValue,
  isLabelHidden = false,
  isOptional,
  isRequired,
  isDisabled: isDisabledFromProps = false,
  isReadOnly: isReadOnlyFromProps = false,
  isLoading = false,
  status,
  labelIcon,
  labelTooltip,
  size = 'md',
  startContent,
  onFocus,
  onBlur,
  padding = 0,
  className,
  'data-testid': dataTestId,
  style,
  ref,
  width = 'full',
}: CheckboxInputProps): React.JSX.Element {
  const inputId = useId();
  const descriptionId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(
    isNonEmptyReactNode(description) ? descriptionId : undefined,
    statusMessageID,
  );
  const isIndeterminate = value === 'indeterminate';
  const isChecked = value === true;
  const isCheckedOrIndeterminate = isChecked || isIndeterminate;
  const fieldset = useFieldset();
  const isDisabled = isDisabledFromProps || fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled && (isReadOnlyFromProps || fieldset?.isReadOnly === true);
  const isItemContentHidden =
    isLabelHidden &&
    !isNonEmptyReactNode(description) &&
    !isNonEmptyReactNode(startContent) &&
    !isNonEmptyReactNode(endContent);
  const classes = checkboxInputRecipe({
    align,
    size,
    mark: isIndeterminate ? 'indeterminate' : isChecked ? 'check' : 'none',
    isDisabled,
    isItemContentHidden,
    isReadOnly,
  });

  useEffect(() => {
    if (inputRef.current != null) {
      inputRef.current.indeterminate = isIndeterminate;
    }
  }, [isIndeterminate]);

  useEffect(() => {
    if (isReadOnly) {
      inputRef.current?.blur();
    }
  }, [isReadOnly]);

  const mergedRef = useMergeRefs(ref, inputRef);
  const control = (
    <span className={classes.boxWrap}>
      <input
        aria-busy={isLoading || undefined}
        aria-checked={isIndeterminate ? 'mixed' : undefined}
        aria-describedby={describedBy}
        aria-invalid={status?.type === 'error' || undefined}
        aria-label={ariaLabel}
        aria-readonly={isReadOnly || undefined}
        aria-required={isRequired ?? undefined}
        checked={isChecked}
        // `peer` is the marker class Panda's `_peerFocusVisible` selector on
        // the box targets (`.peer:is(:focus-visible,…) ~ &`); without it the
        // box's keyboard focus ring never renders.
        className={cx('peer', classes.input)}
        data-testid={dataTestId}
        disabled={isDisabled}
        id={inputId}
        name={htmlName}
        onBlur={onBlur}
        onChange={event => {
          if (isReadOnly) {
            event.preventDefault();
            return;
          }
          onChange(event.target.checked, event);
        }}
        onClick={event => {
          // For checkboxes the native toggle happens during `click`, before
          // `change` fires, so blocking only `onChange` lets the box flip
          // momentarily until React resets it. Preventing the click stops the
          // toggle outright — and covers label clicks and Space-key activation,
          // which both dispatch a click on the input.
          if (isReadOnly) {
            event.preventDefault();
          }
        }}
        onFocus={event => {
          if (isReadOnly) {
            event.currentTarget.blur();
            return;
          }
          onFocus?.(event);
        }}
        onPointerDown={event => {
          if (isReadOnly) {
            event.preventDefault();
          }
        }}
        readOnly={isReadOnly}
        ref={mergedRef}
        required={isRequired && !isReadOnly}
        tabIndex={isReadOnly ? -1 : undefined}
        type="checkbox"
        value={htmlValue}
      />
      <span aria-hidden="true" className={classes.box}>
        {isLoading ? (
          <Spinner
            size="sm"
            variant={isCheckedOrIndeterminate ? 'onMedia' : 'default'}
          />
        ) : isIndeterminate ? (
          <Icon className={classes.icon} icon={Minus} />
        ) : isChecked ? (
          <Icon className={classes.icon} icon={Check} />
        ) : null}
      </span>
    </span>
  );

  const labelContent = (
    <>
      {labelIcon != null ? (
        <Icon color="secondary" icon={labelIcon} size="sm" />
      ) : null}
      {label}
      <NecessityIndicator isOptional={isOptional} isRequired={isRequired} />
    </>
  );

  const labelNode = isLabelHidden ? (
    <label className={classes.label} htmlFor={inputId}>
      <VisuallyHidden>{labelContent}</VisuallyHidden>
    </label>
  ) : isNonEmptyReactNode(labelTooltip) ? (
    // The info button is a sibling of the label, never inside it: a press on
    // anything inside a <label> also toggles the checkbox it names.
    <span className={classes.labelGroup}>
      <label className={classes.label} htmlFor={inputId}>
        {labelContent}
      </label>
      <InfoTip className={classes.labelTooltip} content={labelTooltip} />
    </span>
  ) : (
    <label className={classes.label} htmlFor={inputId}>
      {labelContent}
    </label>
  );

  const statusNode = (
    <StatusMessage id={statusMessageID} status={status} variant="detached" />
  );

  const item = (
    <Item
      align={align}
      className={classes.item}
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
      endContentPosition={endContentPosition}
      isDisabled={isDisabled}
      label={labelNode}
      leadingContent={control}
      padding={padding}
      startContent={
        isNonEmptyReactNode(startContent) ? (
          <ReadOnlyInteractionBoundary isReadOnly={isReadOnly}>
            {startContent}
          </ReadOnlyInteractionBoundary>
        ) : undefined
      }
      width={width}
    />
  );

  return (
    <div className={cx(classes.root, className)} style={style}>
      {item}
      {statusNode}
    </div>
  );
}

CheckboxInput.displayName = 'CheckboxInput';
