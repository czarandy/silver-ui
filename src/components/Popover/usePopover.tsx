'use client';

import {X} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefCallback,
  type RefObject,
} from 'react';
import {Button} from 'components/Button';
import {DialogContext} from 'components/Dialog/DialogContext';
import {VisuallyHidden} from 'components/VisuallyHidden';
import useMergeRefs from 'hooks/useMergeRefs';
import {useFocusTrap} from 'internal/useFocusTrap';
import useLatest from 'internal/useLatest';
import {useLayer, type ContextRenderProps} from 'internal/useLayer';
import {css} from 'styled-system/css';

export type {LayerAlignment, LayerPlacement} from 'internal/useLayer';

export interface UsePopoverOptions {
  /**
   * Element to position the popover on instead of the trigger. It gets no ARIA
   * or click behavior. The ref is read on mount and on every `show()`, so
   * assign it before calling `show()`. With `isDismissable: false`, that also
   * moves an open popover; a dismissable one is closed by the click on another
   * opener, and that click does not reopen it. While the ref is empty the
   * trigger is used; with no trigger either, `show()` waits until this component
   * renders with the ref filled. On close, focus returns to the trigger, or with
   * no trigger to the element that was focused before opening.
   */
  anchorRef?: RefObject<HTMLElement | null>;
  /**
   * Id of the element that names the popover content, such as its trigger.
   */
  'aria-labelledby'?: string;
  /**
   * Accessible label for the close button rendered when `hasCloseButton` is
   * `true`. Defaults to `'Close popover'`.
   */
  closeButtonLabel?: string;
  /**
   * Preferred initial focus target. Falls back to the first focusable descendant.
   */
  getInitialFocus?: (container: HTMLElement) => HTMLElement | null;
  /**
   * When `true`, focus moves to the first focusable element inside the popover
   * when it opens. Defaults to `true`.
   */
  hasAutoFocus?: boolean;
  /**
   * When `true`, renders a visually hidden close button inside the popover so
   * assistive technology users can dismiss it. Also enables the dialog
   * header close action and marks its title as a dialog focus target.
   * Defaults to `true`.
   */
  hasCloseButton?: boolean;
  /**
   * When `true`, wraps the content in a styled surface (background, border,
   * shadow). Set to `false` to render unstyled content. Defaults to `true`.
   */
  hasSurface?: boolean;
  /**
   * When `true`, the popover can be dismissed by clicking outside or pressing
   * Escape. Defaults to `true`.
   */
  isDismissable?: boolean;
  /**
   * When `true`, the popover's children are not mounted until it first opens;
   * after that they stay mounted, so state inside the content survives
   * close/reopen exactly as if it were always mounted. The popover layer
   * element itself always mounts, so trigger wiring (`aria-controls`, anchor
   * positioning) is unaffected. Set to `false` when closed content must stay
   * in the accessibility tree or be reachable in the DOM before the first
   * open. Defaults to `true`.
   */
  isLazy?: boolean;
  /**
   * Accessible label applied to the popover content via `aria-label`.
   * Required for dialogs without a close button or LayoutHeader title.
   */
  label?: string;
  /**
   * Id applied to the underlying layer element. Falls back to a generated id.
   * Supply this when another element needs a stable `aria-controls` reference
   * to the popover.
   */
  layerId?: string;
  /**
   * Called after the popover is hidden, including via light dismiss.
   */
  onHide?: () => void;
  /**
   * Called after the popover is shown.
   */
  onShow?: () => void;
  /**
   * ARIA role for the popover content. Defaults to `'dialog'`; use `'menu'` for
   * menu-style popovers.
   */
  role?: 'dialog' | 'menu';
}

export interface UsePopoverReturn {
  /**
   * CSS anchor name tying the popover content to its anchor for positioning.
   */
  anchorId: string;
  /**
   * Ref attached to the popover content element.
   */
  contentRef: React.RefObject<HTMLDivElement | null>;
  /**
   * Hides the popover.
   */
  hide: () => void;
  /**
   * Id of the underlying layer element, matching `triggerProps['aria-controls']`.
   */
  id: string;
  /**
   * Whether the popover is currently open.
   */
  isOpen: boolean;
  /**
   * Renders the given children inside the popover layer.
   */
  render: (children: ReactNode, props?: ContextRenderProps) => ReactNode;
  /**
   * Shows the popover, or moves it to the current `anchorRef` element when it
   * is already open. Pass `isAutoFocusSkipped` to suppress moving focus into
   * the content for this open.
   */
  show: (options?: {isAutoFocusSkipped?: boolean}) => void;
  /**
   * Toggles the popover between open and closed.
   */
  toggle: () => void;
  /**
   * ARIA props to spread onto the trigger element.
   */
  triggerProps: {
    'aria-controls': string;
    'aria-expanded': boolean;
    'aria-haspopup': 'dialog' | 'menu';
  };
  /**
   * Ref callback to attach to the trigger element. The popover is positioned on
   * it unless `anchorRef` holds an element.
   */
  triggerRef: RefCallback<HTMLElement>;
}

const styles = {
  surface: css({
    position: 'relative',
    bg: 'bg',
    borderRadius: 'md',
    boxShadow: 'lg',
    borderWidth: 'default',
    borderStyle: 'solid',
    borderColor: 'border',
  }),
} as const;

export function usePopover({
  anchorRef,
  'aria-labelledby': ariaLabelledby,
  onShow,
  onHide,
  isDismissable = true,
  getInitialFocus,
  hasAutoFocus = true,
  hasSurface = true,
  hasCloseButton = true,
  closeButtonLabel = 'Close popover',
  isLazy,
  label,
  role = 'dialog',
  layerId,
}: UsePopoverOptions = {}): UsePopoverReturn {
  const initialFocusRef = useLatest(getInitialFocus);
  const skipAutoFocusRef = useRef(false);
  const autoFocusFrameRef = useRef<number | null>(null);
  const restoreFocusTargetRef = useRef<{
    target: HTMLElement;
    content: HTMLElement;
  } | null>(null);

  const triggerElementRef = useRef<HTMLElement | null>(null);

  const restoreFocus = useCallback(() => {
    if (autoFocusFrameRef.current != null) {
      cancelAnimationFrame(autoFocusFrameRef.current);
      autoFocusFrameRef.current = null;
    }

    const restore = restoreFocusTargetRef.current;
    restoreFocusTargetRef.current = null;
    if (restore != null) {
      const {activeElement, body} = restore.target.ownerDocument;
      // Light dismiss may already have put focus on another control.
      if (
        activeElement == null ||
        activeElement === body ||
        restore.content.contains(activeElement)
      ) {
        // With a separate anchor the popover may have been opened from anywhere,
        // so prefer the trigger, if it can take focus.
        const trigger = anchorRef == null ? null : triggerElementRef.current;
        trigger?.focus();
        if (restore.target.ownerDocument.activeElement !== trigger) {
          restore.target.focus();
        }
      }
    }
  }, [anchorRef]);

  // Guards against a light-dismiss close immediately re-opening the popover.
  // When the trigger is clicked while the popover is open, the browser's native
  // light dismiss closes it (firing `onHide`) *before* the trigger's own click
  // handler opens it again via `show()` or `toggle()`. The flag is
  // cleared on the next animation frame: the browser never paints mid-gesture,
  // so it is reliably still set when the spurious click arrives, yet cleared
  // before any genuine later click.
  const isDismissingRef = useRef(false);

  const handleHide = useCallback(() => {
    isDismissingRef.current = true;
    requestAnimationFrame(() => {
      isDismissingRef.current = false;
    });
    restoreFocus();
    onHide?.();
  }, [onHide, restoreFocus]);

  const layer = useLayer({
    anchorRef,
    isDismissable,
    isEscapeDismissEnabled: true,
    isLazy,
    id: layerId,
    onShow,
    onHide: handleHide,
  });
  const triggerRef = useMergeRefs(triggerElementRef, layer.ref);
  const {containerRef: contentRef, focusFirst} = useFocusTrap<HTMLDivElement>({
    isActive: layer.isOpen,
  });

  useEffect(() => {
    if (!layer.isOpen) {
      skipAutoFocusRef.current = false;
      return;
    }

    if (hasAutoFocus && !skipAutoFocusRef.current) {
      const previouslyFocusedElement =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      autoFocusFrameRef.current = requestAnimationFrame(() => {
        autoFocusFrameRef.current = null;
        const activeElementBeforeFocus = document.activeElement;
        const target =
          contentRef.current && initialFocusRef.current?.(contentRef.current);
        target?.focus();
        if (target == null || document.activeElement !== target) {
          focusFirst();
        }
        const activeElementAfterFocus = document.activeElement;

        if (
          previouslyFocusedElement != null &&
          activeElementAfterFocus !== activeElementBeforeFocus &&
          contentRef.current?.contains(activeElementAfterFocus) === true
        ) {
          restoreFocusTargetRef.current = {
            target: previouslyFocusedElement,
            content: contentRef.current,
          };
        }
      });
    }

    return () => {
      if (autoFocusFrameRef.current != null) {
        cancelAnimationFrame(autoFocusFrameRef.current);
        autoFocusFrameRef.current = null;
      }
    };
  }, [contentRef, focusFirst, initialFocusRef, hasAutoFocus, layer.isOpen]);

  const isUnnamedDialog =
    role === 'dialog' && !hasCloseButton && !label?.trim() && !ariaLabelledby;
  useEffect(() => {
    if (
      process.env.NODE_ENV !== 'production' &&
      layer.isOpen &&
      isUnnamedDialog
    ) {
      console.warn(
        'usePopover: the open dialog has no accessible name. Pass `label`.',
      );
    }
  }, [isUnnamedDialog, layer.isOpen]);

  const show = useCallback(
    (options?: {isAutoFocusSkipped?: boolean}) => {
      if (isDismissingRef.current) {
        return;
      }

      skipAutoFocusRef.current = options?.isAutoFocusSkipped ?? false;
      layer.show();
    },
    [layer],
  );

  const dialogContextValue = useMemo(
    () => ({
      onOpenChange: (isNextOpen: boolean) => {
        if (isNextOpen) {
          show();
        } else {
          layer.hide();
        }
      },
      titleId: `${layer.id}-title`,
    }),
    [layer, show],
  );

  const toggle = useCallback(() => {
    if (layer.isOpen) {
      layer.hide();
      return;
    }

    show();
  }, [layer, show]);

  const render = useCallback(
    (children: ReactNode, props?: ContextRenderProps): ReactNode => {
      const isTitled = hasCloseButton && role === 'dialog';
      const hasLabel = Boolean(label?.trim());
      const surface = (
        <div
          aria-label={hasLabel ? label : undefined}
          aria-labelledby={
            ariaLabelledby ??
            (isTitled && !hasLabel ? dialogContextValue.titleId : undefined)
          }
          className={hasSurface ? styles.surface : undefined}
          ref={contentRef}
          role={role}>
          {children}
          {hasCloseButton ? (
            <VisuallyHidden>
              <Button
                icon={X}
                isIconOnly
                label={closeButtonLabel}
                onClick={layer.hide}
                size="sm"
                variant="ghost"
              />
            </VisuallyHidden>
          ) : null}
        </div>
      );

      return layer.render(
        isTitled ? (
          <DialogContext value={dialogContextValue}>{surface}</DialogContext>
        ) : (
          surface
        ),
        {
          ...props,
          className: props?.className,
        },
      );
    },
    [
      ariaLabelledby,
      closeButtonLabel,
      contentRef,
      dialogContextValue,
      hasCloseButton,
      hasSurface,
      label,
      layer,
      role,
    ],
  );

  const triggerProps = useMemo(
    () => ({
      'aria-controls': layer.id,
      'aria-expanded': layer.isOpen,
      'aria-haspopup': role,
    }),
    [layer.id, layer.isOpen, role],
  );

  return useMemo(
    () => ({
      anchorId: layer.anchorId,
      contentRef,
      hide: layer.hide,
      id: layer.id,
      isOpen: layer.isOpen,
      render,
      show,
      toggle,
      triggerProps,
      triggerRef,
    }),
    [
      contentRef,
      layer.anchorId,
      layer.hide,
      layer.id,
      layer.isOpen,
      render,
      show,
      toggle,
      triggerProps,
      triggerRef,
    ],
  );
}
