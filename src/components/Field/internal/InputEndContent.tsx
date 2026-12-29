'use client';

import {X} from 'lucide-react';
import type {MouseEventHandler, ReactNode} from 'react';
import {Button} from 'components/Button';
import type {InputStatus} from 'components/Field';
import {inputStyles} from 'components/Field/inputStyles';
import {getStatusIcon} from 'components/Field/inputUtils';
import {Spinner} from 'components/Spinner';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {cx} from 'utils/cx';

interface Props {
  clear?: {
    label: string;
    isVisible: boolean;
    onClick: MouseEventHandler<HTMLElement>;
  };
  endContent?: ReactNode;
  isLoading?: boolean;
  status?: InputStatus;
  /**
   * Control pinned to the field's end edge, after Clear (stepper, chevron).
   */
  trailingContent?: ReactNode;
}

export function InputEndContent({
  clear,
  endContent,
  isLoading = false,
  status,
  trailingContent,
}: Props): React.JSX.Element {
  // Reserve Clear's width only when another adornment could move into it.
  const reserve =
    isNonEmptyReactNode(endContent) || isLoading || status != null;
  return (
    <>
      {endContent}
      {isLoading ? <Spinner size="sm" /> : null}
      {status != null ? (
        <span className={inputStyles.iconSlot}>
          {getStatusIcon(status.type)}
        </span>
      ) : null}
      {clear != null && (clear.isVisible || reserve) ? (
        <Button
          className={cx(
            inputStyles.iconButton,
            !isNonEmptyReactNode(trailingContent) && inputStyles.clearButton,
          )}
          icon={X}
          isDisabled={!clear.isVisible}
          isIconOnly
          label={'Clear ' + clear.label}
          onClick={clear.onClick}
          size="sm"
          style={clear.isVisible ? undefined : {visibility: 'hidden'}}
          variant="ghost"
        />
      ) : null}
      {trailingContent}
    </>
  );
}
