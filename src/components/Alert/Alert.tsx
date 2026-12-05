'use client';

import {
  CheckCircle2,
  ChevronDown,
  Info,
  TriangleAlert,
  X,
  XCircle,
} from 'lucide-react';
import {
  useId,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {alertRecipe} from 'components/Alert/Alert.recipe';
import type {AlertContainer, AlertStatus} from 'components/Alert/Alert.types';
import {Button} from 'components/Button';
import {Icon} from 'components/Icon';
import {Text} from 'components/Text';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import type {SpacingToken} from 'internal/spacingTokens';
import {cx} from 'utils/cx';

export type {AlertContainer, AlertStatus} from 'components/Alert/Alert.types';

export interface AlertProps {
  /**
   * Extra content rendered below the alert header in a collapsible area.
   */
  children?: ReactNode;
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Visual container style.
   * @default 'card'
   */
  container?: AlertContainer;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Supporting description displayed below the title, or on its own in regular
   * weight when there is no title.
   */
  description?: ReactNode;
  /**
   * Content rendered at the end of the header, before collapse and dismiss controls.
   */
  endContent?: ReactNode;
  /**
   * Vertical alignment of the end content within the header.
   * @default 'start'
   */
  endContentAlignment?: 'center' | 'start';
  /**
   * Custom status icon. A default icon is rendered when omitted.
   */
  icon?: ReactNode;
  /**
   * Whether collapsible children are expanded initially.
   * @default false
   */
  isDefaultExpanded?: boolean;
  /**
   * Whether the alert can be dismissed.
   * @default false
   */
  isDismissable?: boolean;
  /**
   * Called when the dismiss button is clicked.
   */
  onDismiss?: () => void;
  /**
   * Inner padding step.
   * @default 4
   */
  padding?: SpacingToken;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Status controlling role, icon, and color.
   */
  status: AlertStatus;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
  /**
   * Primary alert title, in semibold. Omit it when the alert is one message
   * that reads better unemphasized; pass that message as `description`.
   */
  title?: ReactNode;
}

const statusRole: Record<AlertStatus, 'alert' | 'status'> = {
  error: 'alert',
  info: 'status',
  success: 'status',
  warning: 'alert',
};

const defaultIcons: Record<AlertStatus, ReactNode> = {
  error: <Icon color="error" icon={XCircle} />,
  info: <Icon color="info" icon={Info} />,
  success: <Icon color="success" icon={CheckCircle2} />,
  warning: <Icon color="warning" icon={TriangleAlert} />,
};

/**
 * Displays a contextual message with status-based styling, an optional
 * collapsible body, and dismiss functionality.
 */
export function Alert({
  children,
  className,
  container = 'card',
  'data-testid': dataTestId,
  description,
  endContent,
  endContentAlignment = 'start',
  icon,
  isDefaultExpanded = false,
  isDismissable = false,
  onDismiss,
  padding,
  ref,
  status,
  style,
  title,
}: AlertProps): React.JSX.Element | null {
  const bodyId = useId();
  const [isDismissed, setIsDismissed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(isDefaultExpanded);
  const hasChildren = isNonEmptyReactNode(children);
  // The body is kept mounted whenever there are children (so child state and
  // the `aria-controls` target survive collapsing); `isExpanded` only drives
  // the visual collapse. `showContent` reflects whether the body is currently
  // revealed, which the header uses to square off its bottom corners.
  const showContent = hasChildren && isExpanded;
  const showEndArea =
    isNonEmptyReactNode(endContent) || isDismissable || hasChildren;
  const hasTitle = isNonEmptyReactNode(title);
  const hasDescription = isNonEmptyReactNode(description);
  // One block of text (a title or a description, not both) centers against
  // the end area, as a lone title always has.
  const isSingleLine =
    !(hasTitle && hasDescription) &&
    (isNonEmptyReactNode(endContent) || isDismissable || hasChildren);

  if (isDismissed) {
    return null;
  }

  const classes = alertRecipe({
    container,
    endContentAlignment,
    hasContent: showContent,
    isCentered: isSingleLine,
    isExpanded,
    padding,
    status,
  });

  return (
    <div
      className={cx(classes.root, className)}
      data-testid={dataTestId}
      ref={ref}
      role={statusRole[status]}
      style={style}>
      <div className={classes.header}>
        <span aria-hidden="true" className={classes.icon}>
          {icon ?? defaultIcons[status]}
        </span>
        <div className={classes.main}>
          <div className={classes.content}>
            {hasTitle ? (
              <Text as="div" type="label" weight="semibold">
                {title}
              </Text>
            ) : null}
            {hasDescription ? (
              <Text
                as="div"
                color="secondary"
                role="paragraph"
                type="supporting">
                {description}
              </Text>
            ) : null}
          </div>
          {showEndArea ? (
            <div className={classes.endArea}>
              {endContent}
              {hasChildren ? (
                <Button
                  aria-controls={bodyId}
                  aria-expanded={isExpanded}
                  className={classes.chevron}
                  icon={ChevronDown}
                  isIconOnly
                  label={isExpanded ? 'Collapse' : 'Expand'}
                  onClick={() => setIsExpanded(value => !value)}
                  size="sm"
                  variant="ghost"
                />
              ) : null}
              {isDismissable ? (
                <Button
                  icon={X}
                  isIconOnly
                  label="Dismiss"
                  onClick={() => {
                    setIsDismissed(true);
                    onDismiss?.();
                  }}
                  size="sm"
                  variant="ghost"
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      {hasChildren ? (
        <div
          className={classes.body}
          id={bodyId}
          style={{visibility: isExpanded ? undefined : 'hidden'}}>
          <div className={classes.bodyContent}>{children}</div>
        </div>
      ) : null}
    </div>
  );
}

Alert.displayName = 'Alert';
