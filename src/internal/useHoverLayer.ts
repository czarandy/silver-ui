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

function isTriggerFocus(event: Event): boolean {
  const trigger = event.currentTarget as HTMLElement;
  // A roving trigger can receive focus before its tab stop is updated.
  // For focus bubbling from descendants, keep the existing focusable-trigger rule.
  return event.target === trigger || isFocusable(trigger);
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
      if (!isEnabled || onFocusIn?.(event) === false) {
        return;
      }

      clearTimeouts();
      layer.show();
    },
    [clearTimeouts, isEnabled, layer, onFocusIn],
  );

  const handleFocusOut = useCallback(
    (event: FocusEvent) => {
      if (onFocusOut?.(event) === false) {
        return;
      }

      scheduleHide();
    },
    [onFocusOut, scheduleHide],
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
  const stableFocusIn = useCallback(
    (event: Event) => {
      if (focusTrigger === 'always' || isTriggerFocus(event)) {
        handlersRef.current.focusIn(event as FocusEvent);
      }
    },
    [focusTrigger],
  );
  const stableFocusOut = useCallback(
    (event: Event) => {
      if (focusTrigger === 'always' || isTriggerFocus(event)) {
        handlersRef.current.focusOut(event as FocusEvent);
      }
    },
    [focusTrigger],
  );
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
