'use client';

import type {CSSProperties, ReactNode, Ref} from 'react';
import {fieldRecipe} from 'components/Field/Field.recipe';
import type {InputStatusType} from 'components/Field/types';
import {useFieldset} from 'components/Fieldset/FieldsetContext';
import {Icon, type IconComponent} from 'components/Icon';
import {InfoTip} from 'components/InfoTip';
import {useInputGroup} from 'components/InputGroup/InputGroupContext';
import {Text} from 'components/Text';
import {VisuallyHidden} from 'components/VisuallyHidden';
import {NecessityIndicator} from 'internal/NecessityIndicator';
import {StatusMessage} from 'internal/StatusMessage';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {cx} from 'utils/cx';

export type FieldStatusVariant = 'attached' | 'detached';

export interface FieldStatus {
  /**
   * Optional status text displayed below the input.
   */
  message?: string;
  /**
   * Status message ID used by `aria-describedby`.
   */
  messageID?: string;
  /**
   * Validation state for the field.
   */
  type: InputStatusType;
}

interface FieldBaseProps {
  /**
   * The form control rendered inside the field.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Supporting text rendered between the label and control.
   */
  description?: ReactNode;
  /**
   * ID for the description element.
   */
  descriptionID?: string;
  /**
   * ID of the associated control.
   */
  inputId: string;
  /**
   * Whether the associated control is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether to visually hide the label and description.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Whether the associated control is read-only.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Field label text.
   */
  label: string;
  /**
   * HTML element used for the label. Use 'span' for group controls
   * (e.g., radiogroup) where `htmlFor` cannot target a labelable element.
   * @default 'label'
   */
  labelAs?: 'label' | 'span';
  /**
   * Content shown at the end of the label row, such as a "Forgot password?"
   * link. It renders outside the label element, so interacting with it does
   * not focus the control and it is not part of the control's accessible
   * name. It stays visible when `isLabelHidden` is true, on a row of its own.
   */
  labelEnd?: ReactNode;
  /**
   * Optional icon shown before the label.
   */
  labelIcon?: IconComponent;
  /**
   * ID applied to the label element, useful for `aria-labelledby`.
   */
  labelId?: string;
  /**
   * Help shown from an info button after the label (see `InfoTip`). The
   * button sits outside the label element, so pressing it never focuses the
   * control. It is not rendered while `isLabelHidden` is true.
   */
  labelTooltip?: ReactNode;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Validation status displayed below the control.
   */
  status?: FieldStatus;
  /**
   * How the status message is positioned.
   * @default 'attached'
   */
  statusVariant?: FieldStatusVariant;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
}

/**
 * Controls whether a field displays an "Optional" or "Required" indicator.
 * The two options are mutually exclusive — a field cannot be both optional
 * and required at the same time. TypeScript enforces this at the type level.
 */
export type FieldNecessity =
  | {isOptional?: false; isRequired?: false}
  | {isOptional: true; isRequired?: false}
  | {isOptional?: false; isRequired: true};

export type FieldProps = FieldBaseProps & FieldNecessity;

/**
 * Narrows individually-typed `isOptional`/`isRequired` values back into
 * a valid `FieldNecessity` union member. Useful when forwarding necessity
 * props that were destructured from a component's own props (which widens
 * the discriminated union to `boolean | undefined`).
 */
export function getNecessity(
  isOptional: boolean | undefined,
  isRequired: boolean | undefined,
): FieldNecessity {
  if (isOptional === true) {
    return {isOptional: true};
  }
  if (isRequired === true) {
    return {isRequired: true};
  }
  return {};
}

/**
 * A form field wrapper that renders a label, description, control slot, and validation status.
 */
export function Field({
  children,
  label,
  isLabelHidden = false,
  description,
  inputId,
  descriptionID,
  isOptional = false,
  isRequired = false,
  isDisabled: isDisabledFromProps = false,
  isReadOnly: isReadOnlyFromProps = false,
  labelAs: LabelComponent = 'label',
  labelEnd,
  labelIcon,
  labelId,
  labelTooltip,
  status,
  statusVariant = 'attached',
  className,
  'data-testid': dataTestId,
  style,
  ref,
}: FieldProps): React.JSX.Element {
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
  const resolvedDescriptionID =
    descriptionID ??
    (isNonEmptyReactNode(description) ? `${inputId}-description` : undefined);
  const resolvedStatusID =
    status?.messageID ??
    (isNonEmptyReactNode(status?.message) ? `${inputId}-status` : undefined);
  const classes = fieldRecipe({
    isDisabled,
    isReadOnly,
  });
  const labelNode = (
    <LabelComponent
      className={classes.label}
      {...(LabelComponent === 'label' ? {htmlFor: inputId} : undefined)}
      id={labelId}>
      {labelIcon != null ? (
        <Icon
          className={classes.labelIcon}
          color="secondary"
          icon={labelIcon}
          size="sm"
        />
      ) : null}
      <Text as="span" color="inherit" type="label">
        {label}
      </Text>
      <NecessityIndicator
        id={`${inputId}-necessity`}
        isOptional={isOptional}
        isRequired={isRequired}
        size="xs"
      />
    </LabelComponent>
  );
  // The info button is a sibling of the label, never inside it: a press on
  // anything inside a <label> also activates the control it names.
  const visibleLabelNode = isNonEmptyReactNode(labelTooltip) ? (
    <div className={classes.labelGroup}>
      {labelNode}
      <InfoTip content={labelTooltip} />
    </div>
  ) : (
    labelNode
  );
  const labelEndNode = isNonEmptyReactNode(labelEnd) ? (
    <div className={classes.labelEnd}>{labelEnd}</div>
  ) : null;
  const descriptionNode = isNonEmptyReactNode(description) ? (
    <Text
      as="span"
      color="secondary"
      id={resolvedDescriptionID}
      type="supporting">
      {description}
    </Text>
  ) : null;
  const statusNode = (
    <StatusMessage
      id={resolvedStatusID}
      status={status}
      variant={statusVariant}
    />
  );

  return (
    <div
      className={cx(classes.root, className)}
      data-testid={dataTestId}
      ref={ref}
      style={style}>
      {isLabelHidden ? (
        <>
          <VisuallyHidden>
            {labelNode}
            {descriptionNode}
          </VisuallyHidden>
          {labelEndNode}
        </>
      ) : (
        <>
          {labelEndNode == null ? (
            visibleLabelNode
          ) : (
            <div className={classes.labelRow}>
              {visibleLabelNode}
              {labelEndNode}
            </div>
          )}
          {descriptionNode}
        </>
      )}
      {statusVariant === 'attached' ? (
        <div className={classes.inputWrapper}>
          {children}
          {statusNode}
        </div>
      ) : (
        <>
          {children}
          {statusNode}
        </>
      )}
    </div>
  );
}

Field.displayName = 'Field';
