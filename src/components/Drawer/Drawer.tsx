'use client';

import type {CSSProperties, ReactNode, Ref} from 'react';
import {useId, useMemo, useRef} from 'react';
import {DialogContext} from 'components/Dialog/DialogContext';
import {drawerRecipe} from 'components/Drawer/Drawer.recipe';
import useMergeRefs from 'hooks/useMergeRefs';
import {LayerContext} from 'internal/LayerContext';
import {SizeContext} from 'internal/SizeContext';
import {
  resolveDismissBehavior,
  type DismissBehavior,
} from 'internal/dismissBehavior';
import {DURATION_NORMAL_MS} from 'internal/motion';
import {toPixelSize, type SizeValue} from 'internal/toPixelSize';
import {useBackdropDismiss} from 'internal/useBackdropDismiss';
import {useDialogExit} from 'internal/useDialogExit';
import {useEscapeDismiss} from 'internal/useEscapeDismiss';
import {useScrollLock} from 'internal/useScrollLock';
import {inheritanceReset} from 'styled-system/recipes';
import {cx} from 'utils/cx';

export type DrawerPlacement = 'start' | 'end' | 'top' | 'bottom';
export type DrawerDismissBehavior = DismissBehavior;

export interface DrawerProps {
  /**
   * Drawer body content.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the drawer.
   */
  className?: string;
  /**
   * Test ID applied to the drawer.
   */
  'data-testid'?: string;
  /**
   * Controls whether Escape and backdrop clicks request dismissal. Pass a
   * boolean to enable or disable both behaviors together.
   * @default {isEscapeDismissEnabled: true, isBackdropDismissEnabled: true}
   */
  dismissBehavior?: DrawerDismissBehavior;
  /**
   * Whether the drawer is open.
   */
  isOpen: boolean;
  /**
   * Accessible label for the drawer. A blank label falls back to the
   * title of its LayoutHeader.
   */
  label: string;
  /**
   * Called when the drawer requests an open-state change.
   */
  onOpenChange: (isOpen: boolean) => void;
  /**
   * Edge of the viewport the drawer slides in from.
   * @default 'end'
   */
  placement?: DrawerPlacement;
  /**
   * Ref forwarded to the drawer element.
   */
  ref?: Ref<HTMLDialogElement>;
  /**
   * Width (start/end) or height (top/bottom) of the drawer. Numbers are
   * pixels, strings are used as-is.
   */
  size?: SizeValue;
  /**
   * Inline styles applied to the drawer.
   */
  style?: CSSProperties;
}

const DEFAULT_SIZES: Record<DrawerPlacement, SizeValue> = {
  start: 320,
  end: 320,
  top: '40vh',
  bottom: '40vh',
};

function getSizeStyle(
  placement: DrawerPlacement,
  size: SizeValue,
): CSSProperties {
  const formatted = toPixelSize(size);
  if (placement === 'start' || placement === 'end') {
    return {width: formatted, maxWidth: '100dvw'};
  }
  return {height: formatted, maxHeight: '100dvh'};
}

/**
 * A slide-in panel anchored to an edge of the viewport.
 */
export function Drawer({
  isOpen,
  label,
  onOpenChange,
  placement = 'end',
  size: sizeFromProps,
  dismissBehavior,
  children,
  className,
  'data-testid': dataTestId,
  style,
  ref,
}: DrawerProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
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
    exitDurationMs: DURATION_NORMAL_MS,
    isOpen,
    onBeforeEnter: () => {
      triggerRef.current = document.activeElement as HTMLElement | null;
    },
    onAfterEnter: () => {
      const dialog = dialogRef.current;
      if (dialog == null) {
        return;
      }
      const autofocusTarget =
        dialog.querySelector<HTMLElement>(
          '[data-autofocus="true"], [autofocus]',
        ) ??
        dialog.querySelector<HTMLElement>('[data-dialog-autofocus="true"]');
      autofocusTarget?.focus();
    },
    // Runs after the deferred close(): while the modal drawer is open the
    // rest of the document is inert and focus() would silently fail.
    onAfterExit: () => {
      triggerRef.current?.focus();
      triggerRef.current = null;
    },
  });

  useScrollLock(isOpen);

  const size = sizeFromProps ?? DEFAULT_SIZES[placement];
  const sizeStyle = getSizeStyle(placement, size);
  const classes = drawerRecipe({
    state: isOpen ? 'open' : isClosing ? 'closing' : 'closed',
    placement,
  });

  const mergedRef = useMergeRefs(ref, dialogRef);
  const ariaLabel = label.trim() ? label : undefined;
  return (
    // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events, jsx-a11y-x/no-noninteractive-element-interactions -- native dialog backdrop clicks close the drawer
    <dialog
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel == null ? titleId : undefined}
      className={cx(inheritanceReset(), classes.root, className)}
      data-testid={dataTestId}
      onCancel={event => {
        // Ignore cancels from descendants, e.g. a file picker or a nested dialog.
        if (event.target !== event.currentTarget) {
          return;
        }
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
      style={{...sizeStyle, ...style}}>
      <LayerContext value={layerContextValue}>
        <SizeContext value={null}>
          <DialogContext value={dialogContextValue}>
            <div className={classes.inner}>{children}</div>
          </DialogContext>
        </SizeContext>
      </LayerContext>
    </dialog>
  );
}

Drawer.displayName = 'Drawer';
