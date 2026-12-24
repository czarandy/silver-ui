'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type RefCallback,
  type RefObject,
} from 'react';
import useMergeRefs from 'hooks/useMergeRefs';
import useLatest from 'internal/useLatest';
import {useLayer, type LayerReturn} from 'internal/useLayer';

/**
 * How focus opens a hover layer.
 *
 * - `'auto'`: opens when the trigger itself receives focus — including a
 *   `tabindex="-1"` trigger reached through roving-tabindex navigation — or
 *   when focus enters a descendant while the trigger is tabbable. A
 *   non-tabbable wrapper therefore ignores focus on the controls inside it.
 * - `'always'`: opens when focus lands on the trigger or anything inside it.
 * - `'never'`: focus never opens the layer.
 *
 * Moving focus between elements inside the trigger keeps the layer open.
 */
export type HoverLayerFocusTrigger = 'auto' | 'always' | 'never';

export interface UseHoverLayerOptions {
  delay?: number;
  focusTrigger?: HoverLayerFocusTrigger;
  hideDelay?: number;
  isEnabled?: boolean;
  /**
   * Forwarded to the underlying layer: while open, the layer joins the shared
   * Escape-dismiss stack, so Escape closes it before any layer beneath it (a
   * dialog it sits in, say). Defaults to `false`.
   */
  isEscapeDismissEnabled?: boolean;
  isHiddenOnPress?: boolean;
  /**
   * Forwarded to the underlying layer: children are not mounted until the
   * layer first opens. Set to `false` when closed content must stay in the
   * accessibility tree, e.g. tooltip content referenced by `aria-describedby`.
   * Defaults to `true`.
   */
  isLazy?: boolean;
  /**
   * Forwarded to the underlying layer: called when Escape reaches this layer
   * through the Escape-dismiss stack. Defaults to hiding the layer.
   */
  onEscape?: () => void;
  onFocusIn?: (event: FocusEvent) => boolean;
  onFocusOut?: (event: FocusEvent) => boolean;
  onHide?: () => void;
  onShow?: () => void;
  onTriggerEscape?: (event: KeyboardEvent) => void;
  shouldHide?: () => boolean;
}

export interface UseHoverLayerReturn {
  anchorId: string;
  clearTimeouts: () => void;
  describedBy: string;
  hide: () => void;
  interactionRef: RefCallback<HTMLElement>;
  layer: LayerReturn;
  positionRef: RefCallback<HTMLElement>;
  ref: RefCallback<HTMLElement>;
  scheduleHide: () => void;
  show: () => void;
  triggerRef: RefObject<HTMLElement | null>;
}

function isFocusable(element: HTMLElement): boolean {
  if (element.hasAttribute('tabindex')) {
    return element.tabIndex >= 0;
  }

  if (
    ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(element.tagName)
  ) {
    return !(element as HTMLButtonElement).disabled;
  }

  return element.isContentEditable;
}

function isTriggerFocus(event: FocusEvent): boolean {
  const trigger = event.currentTarget as HTMLElement;
  // A roving trigger can receive focus before its tab stop is updated.
  // For focus bubbling from descendants, keep the existing focusable-trigger rule.
  return event.target === trigger || isFocusable(trigger);
}

function isFocusMovingWithin(event: FocusEvent): boolean {
  const trigger = event.currentTarget as HTMLElement;
  return (
    event.relatedTarget instanceof Node && trigger.contains(event.relatedTarget)
  );
}

function isTouchDevice(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none)').matches
  );
}

export function useHoverLayer({
  delay = 200,
  focusTrigger = 'auto',
  hideDelay = 0,
  isEnabled = true,
  isEscapeDismissEnabled,
  isHiddenOnPress = false,
  isLazy,
  onEscape,
  onFocusIn,
  onFocusOut,
  onHide,
  onShow,
  onTriggerEscape,
  shouldHide,
}: UseHoverLayerOptions = {}): UseHoverLayerReturn {
  const layer = useLayer({
    isEscapeDismissEnabled,
    isLazy,
    onEscape,
    onHide,
    onShow,
  });
  const showTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  // Whether focus entered the trigger through an accepted `focusin`. The
  // matching `focusout` is then always handled, even if the trigger's tab stop
  // changed in between (roving tabindex), so focus never strands an open layer.
  const hasTriggerFocusRef = useRef(false);

  const clearTimeouts = useCallback(() => {
    if (showTimeoutRef.current != null) {
      clearTimeout(showTimeoutRef.current);
      showTimeoutRef.current = null;
    }

    if (hideTimeoutRef.current != null) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
  }, []);

  const scheduleShow = useCallback(() => {
    if (!isEnabled) {
      return;
    }

    clearTimeouts();
    showTimeoutRef.current = setTimeout(() => layer.show(), delay);
  }, [clearTimeouts, delay, isEnabled, layer]);

  const hideIfAllowed = useCallback(() => {
    if (shouldHide?.() === false) {
      return;
    }

    layer.hide();
  }, [layer, shouldHide]);

  const scheduleHide = useCallback(() => {
    clearTimeouts();

    if (hideDelay > 0) {
      hideTimeoutRef.current = setTimeout(hideIfAllowed, hideDelay);
      return;
    }

    hideIfAllowed();
  }, [clearTimeouts, hideDelay, hideIfAllowed]);

  const handleMouseEnter = useCallback(() => {
    if (isTouchDevice()) {
      return;
    }

    scheduleShow();
  }, [scheduleShow]);

  const handleMouseLeave = useCallback(() => {
    scheduleHide();
  }, [scheduleHide]);

  const handlePress = useCallback(() => {
    clearTimeouts();
    layer.hide();
  }, [clearTimeouts, layer]);

  const handleFocusIn = useCallback(
    (event: FocusEvent) => {
      if (focusTrigger !== 'always' && !isTriggerFocus(event)) {
        return;
      }

      hasTriggerFocusRef.current = true;

      if (!isEnabled || onFocusIn?.(event) === false) {
        return;
      }

      clearTimeouts();
      layer.show();
    },
    [clearTimeouts, focusTrigger, isEnabled, layer, onFocusIn],
  );

  const handleFocusOut = useCallback(
    (event: FocusEvent) => {
      // Focus is moving between elements inside the trigger, so it has not
      // left. The descendant's own `focusin` may not qualify (a non-tabbable
      // container), so closing here could leave the layer hidden.
      if (isFocusMovingWithin(event)) {
        return;
      }

      const hadTriggerFocus = hasTriggerFocusRef.current;
      hasTriggerFocusRef.current = false;

      if (
        !hadTriggerFocus &&
        focusTrigger !== 'always' &&
        !isTriggerFocus(event)
      ) {
        return;
      }

      if (onFocusOut?.(event) === false) {
        return;
      }

      scheduleHide();
    },
    [focusTrigger, onFocusOut, scheduleHide],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape' && layer.isOpen) {
        onTriggerEscape?.(event);
      }
    },
    [layer.isOpen, onTriggerEscape],
  );

  const handlersRef = useLatest({
    focusIn: handleFocusIn,
    focusOut: handleFocusOut,
    keyDown: handleKeyDown,
    mouseEnter: handleMouseEnter,
    mouseLeave: handleMouseLeave,
    press: handlePress,
  });

  const stableMouseEnter = useCallback(() => {
    handlersRef.current.mouseEnter();
  }, []);
  const stableMouseLeave = useCallback(() => {
    handlersRef.current.mouseLeave();
  }, []);
  const stableFocusIn = useCallback((event: Event) => {
    handlersRef.current.focusIn(event as FocusEvent);
  }, []);
  const stableFocusOut = useCallback((event: Event) => {
    handlersRef.current.focusOut(event as FocusEvent);
  }, []);
  const stableKeyDown = useCallback((event: Event) => {
    handlersRef.current.keyDown(event as KeyboardEvent);
  }, []);
  const stablePress = useCallback(() => {
    handlersRef.current.press();
  }, []);

  const hasTriggerEscape = onTriggerEscape != null;

  const interactionRef: RefCallback<HTMLElement> = useCallback(
    element => {
      if (triggerRef.current != null) {
        triggerRef.current.removeEventListener('mouseenter', stableMouseEnter);
        triggerRef.current.removeEventListener('mouseleave', stableMouseLeave);
        triggerRef.current.removeEventListener('focusin', stableFocusIn);
        triggerRef.current.removeEventListener('focusout', stableFocusOut);
        triggerRef.current.removeEventListener('keydown', stableKeyDown);
        triggerRef.current.removeEventListener('pointerdown', stablePress);
        triggerRef.current.removeEventListener('click', stablePress);
      }

      hasTriggerFocusRef.current = false;

      if (element != null) {
        element.addEventListener('mouseenter', stableMouseEnter);
        element.addEventListener('mouseleave', stableMouseLeave);

        if (focusTrigger !== 'never') {
          element.addEventListener('focusin', stableFocusIn);
          element.addEventListener('focusout', stableFocusOut);
        }

        if (hasTriggerEscape) {
          element.addEventListener('keydown', stableKeyDown);
        }

        // `pointerdown` covers mouse/touch presses, where neither `mouseleave`
        // nor `focusout` fires; `click` also covers keyboard activation.
        if (isHiddenOnPress) {
          element.addEventListener('pointerdown', stablePress);
          element.addEventListener('click', stablePress);
        }
      }

      triggerRef.current = element;
    },
    [
      focusTrigger,
      hasTriggerEscape,
      isHiddenOnPress,
      stableFocusIn,
      stableFocusOut,
      stableKeyDown,
      stableMouseEnter,
      stableMouseLeave,
      stablePress,
    ],
  );

  const ref = useMergeRefs(layer.ref, interactionRef);

  useEffect(() => {
    return () => clearTimeouts();
  }, [clearTimeouts]);

  const {hide} = layer;
  useEffect(() => {
    if (!isEnabled) {
      clearTimeouts();
      hide();
    }
  }, [clearTimeouts, hide, isEnabled]);

  return useMemo(
    () => ({
      anchorId: layer.anchorId,
      clearTimeouts,
      describedBy: layer.id,
      hide: layer.hide,
      interactionRef,
      layer,
      positionRef: layer.ref,
      ref,
      scheduleHide,
      show: layer.show,
      triggerRef,
    }),
    [clearTimeouts, interactionRef, layer, ref, scheduleHide],
  );
}
