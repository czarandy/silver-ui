/* eslint-disable jsx-a11y-x/click-events-have-key-events, jsx-a11y-x/no-noninteractive-element-interactions */
'use client';
import {
  useId,
  useMemo,
  useRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {dialogRecipe} from 'components/Dialog/Dialog.recipe';
import {DialogContext} from 'components/Dialog/DialogContext';
import useMergeRefs from 'hooks/useMergeRefs';
import {LayerContext} from 'internal/LayerContext';
import {PopoverHeaderBoundary} from 'internal/PopoverHeaderContext';
import {SizeContext} from 'internal/SizeContext';
import {
  resolveDismissBehavior,
  type DismissBehavior,
} from 'internal/dismissBehavior';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {DURATION_FAST_MS} from 'internal/motion';
import {toPixelSize, type SizeValue} from 'internal/toPixelSize';
import {useBackdropDismiss} from 'internal/useBackdropDismiss';
import {useDialogExit} from 'internal/useDialogExit';
import {useEscapeDismiss} from 'internal/useEscapeDismiss';
import {useScrollLock} from 'internal/useScrollLock';
import {inheritanceReset} from 'styled-system/recipes';
import {cx} from 'utils/cx';

export type DialogVariant = 'fullscreen' | 'standard';
export type DialogRole = 'alertdialog' | 'dialog';
export type DialogDismissBehavior = DismissBehavior;

/**
 * Logical fixed positioning offsets. Numbers are pixels, strings are used
 * as-is. `start` and `end` follow the document's text direction.
 */
export interface DialogPosition {
  bottom?: SizeValue;
  end?: SizeValue;
  start?: SizeValue;
  top?: SizeValue;
}

export interface DialogProps {
  /**
   * Dialog body content.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the dialog.
   */
  className?: string;
  /**
   * Test ID applied to the dialog.
   */
  'data-testid'?: string;
  /**
   * Controls whether Escape and backdrop clicks request dismissal. Pass a
   * boolean to enable or disable both behaviors together.
   * @default {isEscapeDismissEnabled: true, isBackdropDismissEnabled: true}
   */
  dismissBehavior?: DialogDismissBehavior;
  /**
   * Whether the dialog is open.
   */
  isOpen: boolean;
  /**
   * Accessible label for the dialog. When provided, sets `aria-label`
   * directly. When omitted, the dialog uses `aria-labelledby` to
   * reference the heading rendered by a child `LayoutHeader`.
   *
   * Omit this prop when using a `LayoutHeader` inside the dialog.
   * Set it when the dialog has no visible heading.
   */
  label?: string;
  /**
   * Maximum height of the dialog. Numbers are pixels, strings are used as-is.
   * @default '75vh'
   */
  maxHeight?: SizeValue;
  /**
   * Called when the dialog requests an open-state change.
   */
  onOpenChange: (isOpen: boolean) => void;
  /**
   * Logical fixed positioning offsets for the dialog.
   */
  position?: Readonly<DialogPosition>;
  /**
   * Ref forwarded to the dialog element.
   */
  ref?: Ref<HTMLDialogElement>;
  /**
   * ARIA role exposed by the dialog.
   * @default 'dialog'
   */
  role?: DialogRole;
  /**
   * Inline styles applied to the dialog.
   */
  style?: CSSProperties;
  /**
   * Display variant.
   * @default 'standard'
   */
  variant?: DialogVariant;
  /**
   * Dialog width. Numbers are pixels, strings are used as-is.
   * @default 400
   */
  width?: SizeValue;
}

/**
 * A modal dialog surface with backdrop, focus management,
 * and configurable dismiss behavior.
 */
export function Dialog({
  isOpen,
  label,
  onOpenChange,
  width = 400,
  maxHeight = '75vh',
  position,
  variant = 'standard',
  dismissBehavior,
  children,
  className,
  'data-testid': dataTestId,
  role = 'dialog',
  style,
  ref,
}: DialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isFullscreen = variant === 'fullscreen';
  const {isBackdropDismissEnabled, isEscapeDismissEnabled} =
    resolveDismissBehavior(dismissBehavior);
  const backdropDismiss = useBackdropDismiss<HTMLDialogElement>({
    isEnabled: isBackdropDismissEnabled,
    onDismiss: () => onOpenChange(false),
  });
  const escapeDismiss = useEscapeDismiss({
    getElement: () => dialogRef.current,
    isEnabled: isOpen && isEscapeDismissEnabled,
    onEscape: () => onOpenChange(false),
  });
  const dialogContextValue = useMemo(
    () => ({onOpenChange, titleId}),
    [onOpenChange, titleId],
  );
  const layerContextValue = escapeDismiss.layerContextValue;

  const {isClosing} = useDialogExit({
    dialogRef,
    exitDurationMs: DURATION_FAST_MS,
    isOpen,
    // Override the dialog's default initial focus when an autofocus target is
    // present. Focus restoration on close is left to the native <dialog>,
    // which restores focus to the element that was focused before
    // showModal() — avoiding races with external focus management.
    onAfterEnter: () => {
      const dialog = dialogRef.current;
      if (dialog == null) {
        return;
      }
      const autofocusTarget =
        dialog.querySelector<HTMLElement>('[data-autofocus="true"]') ??
        dialog.querySelector<HTMLElement>('[data-dialog-autofocus="true"]');
      autofocusTarget?.focus();
    },
  });
  const classes = dialogRecipe({
    state: isOpen ? 'open' : isClosing ? 'closing' : 'closed',
    variant,
  });

  useScrollLock(isOpen);

  const positionStyle =
    position != null && !isFullscreen
      ? {
          bottom: toPixelSize(position.bottom) ?? 'auto',
          insetInlineEnd: toPixelSize(position.end) ?? 'auto',
          insetInlineStart: toPixelSize(position.start) ?? 'auto',
          margin: 0,
          top: toPixelSize(position.top) ?? 'auto',
        }
      : undefined;

  const mergedRef = useMergeRefs(ref, dialogRef);
  // An empty label falls back to naming the dialog by its title.
  const ariaLabel = isNonEmptyReactNode(label) ? label : undefined;
  return (
    <dialog
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel == null ? titleId : undefined}
      className={cx(inheritanceReset(), classes.root, className)}
      data-testid={dataTestId}
      onCancel={event => {
        event.preventDefault();
        if (isEscapeDismissEnabled) {
          onOpenChange(false);
        }
      }}
      onClick={backdropDismiss.onClick}
      onClose={event => {
        const dialog = event.currentTarget;
        if (isOpen && !dialog.open) {
          dialog.showModal();
        }
      }}
      onPointerDown={backdropDismiss.onPointerDown}
      ref={mergedRef}
      role={role === 'dialog' ? undefined : role}
      style={{
        width: isFullscreen ? undefined : toPixelSize(width),
        maxHeight: isFullscreen ? undefined : toPixelSize(maxHeight),
        ...positionStyle,
        ...style,
      }}>
      <LayerContext value={layerContextValue}>
        <SizeContext value={null}>
          <DialogContext value={dialogContextValue}>
            <PopoverHeaderBoundary isDialog>
              <div className={classes.inner}>{children}</div>
            </PopoverHeaderBoundary>
          </DialogContext>
        </SizeContext>
      </LayerContext>
    </dialog>
  );
}

Dialog.displayName = 'Dialog';
