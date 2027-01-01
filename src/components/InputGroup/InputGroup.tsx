'use client';

import {
  useCallback,
  useMemo,
  useId,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type FieldStatusVariant,
  type InputSize,
  type InputStatus,
} from 'components/Field';
import {inputGroupRecipe} from 'components/InputGroup/InputGroup.recipe';
import {InputGroupContext} from 'components/InputGroup/InputGroupContext';
import {useResolvedSize} from 'internal/SizeContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {useHoldDuringPress} from 'internal/useHoldDuringPress';
import {cx} from 'utils/cx';

export type InputGroupProps = {
  /**
   * Grouped input children to render side-by-side.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the group wrapper.
   */
  className?: string;
  /**
   * Test ID applied to the group wrapper.
   */
  'data-testid'?: string;
  /**
   * Supporting text displayed below the label.
   */
  description?: ReactNode;
  /**
   * Whether all grouped inputs are disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether all grouped inputs are read-only.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Label text for the input group.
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
   * Ref forwarded to the group wrapper.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Visual size applied to the group and its children.
   * @default The enclosing Toolbar size, otherwise 'md'
   */
  size?: InputSize;
  /**
   * Validation status displayed below the group.
   */
  status?: InputStatus;
  /**
   * How the status message is positioned.
   * @default 'attached'
   */
  statusVariant?: FieldStatusVariant;
  /**
   * Inline styles applied to the group wrapper.
   */
  style?: CSSProperties;
} & FieldNecessity;

/**
 * Groups multiple inputs into a single visually connected row.
 */
export function InputGroup({
  children,
  label,
  description,
  isDisabled = false,
  isReadOnly = false,
  isLabelHidden = false,
  isOptional,
  isRequired,
  size: sizeProp,
  status: statusFromProps,
  statusVariant = 'attached',
  labelEnd,
  labelTooltip,
  className,
  'data-testid': dataTestId,
  style,
  ref,
}: InputGroupProps): React.JSX.Element {
  const size = useResolvedSize(sizeProp);
  const inputId = useId();
  const labelId = `${inputId}-label`;
  const descriptionID = isNonEmptyReactNode(description)
    ? `${inputId}-description`
    : undefined;
  // Errors for text that inputs in the group have rejected, by input ID.
  const [entryErrors, setEntryErrors] = useState<Record<string, string | null>>(
    {},
  );
  const entryError = Object.values(entryErrors).find(
    message => message != null,
  );
  const hasErrorMessage =
    statusFromProps?.type === 'error' &&
    isNonEmptyReactNode(statusFromProps.message);
  const [status, holdStatus] = useHoldDuringPress<InputStatus | undefined>(
    entryError != null && !hasErrorMessage
      ? {message: entryError, type: 'error'}
      : statusFromProps,
  );
  const setEntryError = useCallback(
    (inputID: string, message: string | null) => {
      // The error message moves what is below the group.
      holdStatus();
      setEntryErrors(previous => ({...previous, [inputID]: message}));
    },
    [holdStatus],
  );
  // Without a status of its own, the group leaves the color to the input.
  const statusType = statusFromProps == null ? undefined : status?.type;
  const statusID = isNonEmptyReactNode(status?.message)
    ? `${inputId}-status`
    : undefined;
  const describedBy =
    [descriptionID, statusID].filter(Boolean).join(' ') || undefined;
  const contextValue = useMemo(
    () => ({
      isInGroup: true as const,
      isDisabled,
      isReadOnly: !isDisabled && isReadOnly,
      label,
      setEntryError,
      size,
      statusType,
    }),
    [isDisabled, isReadOnly, label, setEntryError, size, statusType],
  );

  const necessity = getNecessity(isOptional, isRequired);

  return (
    <InputGroupContext value={contextValue}>
      <Field
        description={description}
        descriptionID={descriptionID}
        inputId={inputId}
        isDisabled={isDisabled}
        isLabelHidden={isLabelHidden}
        isReadOnly={isReadOnly}
        labelAs="span"
        labelId={labelId}
        {...necessity}
        label={label}
        labelEnd={labelEnd}
        labelTooltip={labelTooltip}
        status={status == null ? undefined : {...status, messageID: statusID}}
        statusVariant={statusVariant}>
        <div
          aria-describedby={describedBy}
          aria-disabled={isDisabled || undefined}
          aria-labelledby={labelId}
          className={cx(
            inputGroupRecipe({
              isDisabled,
              size,
              status: statusType,
            }),
            className,
          )}
          data-testid={dataTestId}
          ref={ref}
          role="group"
          style={style}>
          {children}
        </div>
      </Field>
    </InputGroupContext>
  );
}

InputGroup.displayName = 'InputGroup';
