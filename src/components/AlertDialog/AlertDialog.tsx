'use client';

import {
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent,
  type Ref,
} from 'react';
import {Button} from 'components/Button';
import {Dialog} from 'components/Dialog';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
} from 'components/Layout';
import {Text} from 'components/Text';
import type {SizeValue} from 'internal/toPixelSize';

export type AlertDialogActionVariant = 'destructive' | 'primary';

export interface AlertDialogProps {
  /**
   * Action button label.
   */
  actionLabel: string;
  /**
   * Visual variant for the action button.
   * @default 'destructive'
   */
  actionVariant?: AlertDialogActionVariant;
  /**
   * Cancel button label.
   * @default 'Cancel'
   */
  cancelLabel?: string;
  /**
   * Additional CSS class names applied to the dialog.
   */
  className?: string;
  /**
   * Test ID applied to the dialog.
   */
  'data-testid'?: string;
  /**
   * Consequence description.
   */
  description: string;
  /**
   * Whether the action button is loading.
   * @default false
   */
  isActionLoading?: boolean;
  /**
   * Whether the dialog is open.
   */
  isOpen: boolean;
  /**
   * Called when the primary action is clicked.
   */
  onAction: () => void;
  /**
   * Called when the dialog requests an open-state change.
   */
  onOpenChange: (isOpen: boolean) => void;
  /**
   * Ref forwarded to the dialog element.
   */
  ref?: Ref<HTMLDialogElement>;
  /**
   * Inline styles applied to the dialog.
   */
  style?: CSSProperties;
  /**
   * Dialog title.
   */
  title: string;
  /**
   * Dialog width. Numbers are pixels, strings are used as-is.
   * @default 400
   */
  width?: SizeValue;
}

interface AlertDialogBaseProps extends AlertDialogProps {
  /**
   * Changing this treats the contents as a new dialog, as `useAlertDialog` does
   * when `show()` replaces the contents of an open one.
   */
  revision?: unknown;
}

export function AlertDialogBase({
  actionLabel,
  actionVariant = 'destructive',
  cancelLabel = 'Cancel',
  className,
  'data-testid': dataTestId,
  description,
  isActionLoading = false,
  isOpen,
  onAction,
  onOpenChange,
  ref,
  revision,
  style,
  title,
  width = 400,
}: AlertDialogBaseProps): React.JSX.Element {
  /**
   * Synchronous guard against rapid double-invocation of onAction.
   * The ref flips immediately on the first call — before React can
   * re-render with `isActionLoading=true` — so a second Enter/click
   * in the same event-loop tick is ignored.
   */
  const actionFiredRef = useRef(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const revisionRef = useRef(revision);

  // Re-arm on open rather than on close: the button stays clickable while the
  // dialog animates out.
  useEffect(() => {
    if (!isOpen || isActionLoading) {
      return;
    }
    // The action was replaced by another one, so don't leave focus on it: a
    // repeated Enter would confirm something the user hasn't read.
    if (actionFiredRef.current && revisionRef.current !== revision) {
      cancelRef.current?.focus();
    }
    actionFiredRef.current = false;
    revisionRef.current = revision;
  }, [isActionLoading, isOpen, revision]);

  const handleAction = (event: MouseEvent) => {
    // The second click of a double-click may land on a replaced action.
    if (actionFiredRef.current || event.detail > 1) {
      return;
    }
    actionFiredRef.current = true;
    onAction();
  };

  return (
    <Dialog
      className={className}
      data-testid={dataTestId}
      dismissBehavior={false}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      ref={ref}
      role="alertdialog"
      style={style}
      width={width}>
      <Layout
        content={
          <LayoutContent>
            <Text as="p" color="secondary">
              {description}
            </Text>
          </LayoutContent>
        }
        footer={
          <LayoutFooter
            primaryButton={
              <Button
                isLoading={isActionLoading}
                label={actionLabel}
                onClick={handleAction}
                variant={actionVariant}
              />
            }
            secondaryButton={
              <Button
                data-autofocus="true"
                label={cancelLabel}
                onClick={() => onOpenChange(false)}
                ref={cancelRef}
                variant="ghost"
              />
            }
          />
        }
        hasDividers
        header={<LayoutHeader hasCloseButton={false} title={title} />}
      />
    </Dialog>
  );
}

AlertDialogBase.displayName = 'AlertDialogBase';

/**
 * A modal confirmation dialog for destructive or irreversible actions.
 */
export function AlertDialog(props: AlertDialogProps): React.JSX.Element {
  return <AlertDialogBase {...props} />;
}

AlertDialog.displayName = 'AlertDialog';
