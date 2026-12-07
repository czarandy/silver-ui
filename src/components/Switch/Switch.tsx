'use client';

import {
  useId,
  useEffect,
  useRef,
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  type Ref,
} from 'react';
import type {FieldNecessity, InputStatus} from 'components/Field';
import {getDescribedBy, getStatusMessageID} from 'components/Field/inputUtils';
import {useFieldset} from 'components/Fieldset';
import {Icon, type IconComponent} from 'components/Icon';
import {InfoTip} from 'components/InfoTip';
import {Spinner} from 'components/Spinner';
import {switchRecipe} from 'components/Switch/Switch.recipe';
import {Text} from 'components/Text';
import {VisuallyHidden} from 'components/VisuallyHidden';
import useMergeRefs from 'hooks/useMergeRefs';
import {NecessityIndicator} from 'internal/NecessityIndicator';
import {useResolvedSize, type ComponentSize} from 'internal/SizeContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {cx} from 'utils/cx';

export type SwitchLabelPosition = 'end' | 'start';
export type SwitchLabelSpacing = 'default' | 'spread';
export type SwitchSize = ComponentSize;

export type SwitchProps = {
  /**
   * Additional CSS class names applied to the field root.
   */
  className?: string;
  /**
   * Test ID applied to the checkbox input.
   */
  'data-testid'?: string;
  /**
   * Supporting text displayed below the label.
   */
  description?: ReactNode;
  /**
   * HTML name attribute for native form submission.
   */
  htmlName?: string;
  /**
   * Whether the switch is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Whether the switch is loading.
   * @default false
   */
  isLoading?: boolean;
  /**
   * Whether the value is displayed without allowing focus or interaction.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether the switch is on.
   */
  isSelected: boolean;
  /**
   * Switch label.
   */
  label: string;
  /**
   * Content rendered before the label.
   */
  labelIcon?: IconComponent;
  /**
   * Which side of the switch the label appears on.
   * @default 'end'
   */
  labelPosition?: SwitchLabelPosition;
  /**
   * Spacing behavior between label and switch.
   * @default 'default'
   */
  labelSpacing?: SwitchLabelSpacing;
  /**
   * Help shown from an info button after the label (see `InfoTip`). The
   * button sits outside the label element, so pressing it never toggles the
   * switch. It is not rendered while `isLabelHidden` is true.
   */
  labelTooltip?: ReactNode;
  /**
   * Called when the switch loses focus.
   */
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Called when the checked state changes.
   */
  onChange: (checked: boolean, event: ChangeEvent<HTMLInputElement>) => void;
  /**
   * Called when the switch receives focus.
   */
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Ref forwarded to the checkbox input.
   */
  ref?: Ref<HTMLInputElement>;
  /**
   * Visual size of the switch. Defaults to the ambient size when unset.
   * @default 'md'
   */
  size?: SwitchSize;
  /**
   * Validation status displayed below the switch.
   */
  status?: InputStatus;
  /**
   * Inline styles applied to the field root.
   */
  style?: CSSProperties;
} & FieldNecessity;

/**
 * A controlled switch for boolean settings.
 */
export function Switch({
  className,
  'data-testid': dataTestId,
  description,
  htmlName,
  isDisabled: isDisabledFromProps = false,
  isLabelHidden = false,
  isLoading = false,
  isReadOnly: isReadOnlyFromProps = false,
  isOptional,
  isRequired,
  label,
  labelIcon,
  labelTooltip,
  labelPosition = 'end',
  labelSpacing = 'default',
  onBlur,
  onChange,
  onFocus,
  ref,
  size: sizeProp,
  status,
  style,
  isSelected,
}: SwitchProps): React.JSX.Element {
  const size = useResolvedSize(sizeProp);
  const inputId = useId();
  const hasDescription = isNonEmptyReactNode(description);
  const hasVisibleLabelContent = !isLabelHidden || hasDescription;
  const descriptionID = hasDescription ? `${inputId}-description` : undefined;
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(descriptionID, statusMessageID);
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldset = useFieldset();
  const isDisabled = isDisabledFromProps || fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled && (isReadOnlyFromProps || fieldset?.isReadOnly === true);
  const classes = switchRecipe({
    size,
    labelSpacing: hasVisibleLabelContent ? labelSpacing : 'default',
    isSelected,
    isDisabled,
    isReadOnly,
    status: status?.type,
  });
  useEffect(() => {
    if (isReadOnly) {
      inputRef.current?.blur();
    }
  }, [isReadOnly]);
  const mergedRef = useMergeRefs(ref, inputRef);
  const control = (
    <span className={classes.control}>
      <input
        aria-busy={isLoading || undefined}
        aria-describedby={describedBy}
        aria-invalid={status?.type === 'error' || undefined}
        aria-readonly={isReadOnly || undefined}
        aria-required={isRequired ?? undefined}
        checked={isSelected}
        className={classes.input}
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
        ref={mergedRef}
        required={isRequired && !isReadOnly}
        role="switch"
        tabIndex={isReadOnly ? -1 : undefined}
        type="checkbox"
      />
      <span
        aria-hidden="true"
        className={classes.track}
        data-selected={isSelected ? 'true' : undefined}
        data-switch-track="">
        <span className={classes.thumb}>
          {isLoading ? (
            // The thumb scales the spinner down to its own diameter through
            // `--spinner-size`; the marker attribute is what the recipe's
            // per-size rule targets.
            <Spinner data-switch-spinner="" size="sm" />
          ) : null}
        </span>
      </span>
      {isLoading ? (
        <VisuallyHidden>
          <span role="status">Loading</span>
        </VisuallyHidden>
      ) : null}
    </span>
  );
  const labelContent = (
    <>
      {labelIcon != null ? (
        <span className={classes.labelIcon}>
          <Icon color="secondary" icon={labelIcon} size="sm" />
        </span>
      ) : null}
      <Text as="span" color="inherit" type="label">
        {label}
      </Text>
      <NecessityIndicator isOptional={isOptional} isRequired={isRequired} />
    </>
  );
  const labelElement = isLabelHidden ? (
    <VisuallyHidden>
      <label className={classes.label} htmlFor={inputId}>
        {labelContent}
      </label>
    </VisuallyHidden>
  ) : isNonEmptyReactNode(labelTooltip) ? (
    // The info button is a sibling of the label, never inside it: a press on
    // anything inside a <label> also toggles the switch it names.
    <span className={classes.labelGroup}>
      <label className={classes.label} htmlFor={inputId}>
        {labelContent}
      </label>
      <InfoTip content={labelTooltip} />
    </span>
  ) : (
    <label className={classes.label} htmlFor={inputId}>
      {labelContent}
    </label>
  );
  const labelNode = hasVisibleLabelContent ? (
    <div className={classes.labelWrapper}>
      {labelElement}
      {hasDescription ? (
        <Text as="span" color="secondary" id={descriptionID} type="supporting">
          {description}
        </Text>
      ) : null}
    </div>
  ) : (
    labelElement
  );

  return (
    <div className={cx(classes.field, className)} style={style}>
      <div className={classes.row}>
        {labelPosition === 'start' ? labelNode : control}
        {labelPosition === 'start' ? control : labelNode}
      </div>
      {status != null && isNonEmptyReactNode(status.message) ? (
        <div
          aria-live={status.type === 'error' ? 'assertive' : 'polite'}
          className={classes.status}
          id={statusMessageID}
          role={status.type === 'error' ? 'alert' : 'status'}>
          {status.message}
        </div>
      ) : null}
    </div>
  );
}

Switch.displayName = 'Switch';
