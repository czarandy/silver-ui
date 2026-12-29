'use client';

import {useCallback, useEffect, useRef} from 'react';
import {TABBABLE_SELECTOR} from 'internal/focusable';

export interface UseFocusTrapOptions {
  isActive: boolean;
}

export interface UseFocusTrapReturn<T extends HTMLElement = HTMLElement> {
  containerRef: React.RefObject<T | null>;
  focusFirst: () => void;
}

function isSameRadioGroup(a: Element, b: Element): boolean {
  return (
    a instanceof HTMLInputElement &&
    b instanceof HTMLInputElement &&
    a.type === 'radio' &&
    b.type === 'radio' &&
    a.name !== '' &&
    a.name === b.name &&
    a.form === b.form
  );
}

function isFocusable(element: HTMLElement): boolean {
  return (
    !element.matches(':disabled') &&
    element.closest('[inert]') == null &&
    // An <area> never has a box of its own, and jsdom has no checkVisibility.
    (element instanceof HTMLAreaElement ||
      typeof element.checkVisibility !== 'function' ||
      element.checkVisibility({visibilityProperty: true}))
  );
}

/**
 * The elements Tab can stop on, in DOM order. A radio group with a checked
 * radio has only that one stop; without one, every radio is returned, since Tab
 * enters at the first and Shift+Tab at the last.
 */
function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const elements = Array.from(
    container.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR),
  ).filter(isFocusable);
  const checkedRadios = elements.filter(element =>
    element.matches('input[type="radio"]:checked'),
  );
  return elements.filter(
    element =>
      !checkedRadios.some(
        checked => checked !== element && isSameRadioGroup(checked, element),
      ),
  );
}

export function useFocusTrap<T extends HTMLElement = HTMLElement>({
  isActive,
}: UseFocusTrapOptions): UseFocusTrapReturn<T> {
  const containerRef = useRef<T>(null);

  const focusFirst = useCallback(() => {
    if (containerRef.current != null) {
      getFocusableElements(containerRef.current)[0]?.focus();
    }
  }, []);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const container = containerRef.current;
      const active = document.activeElement;
      if (
        event.key !== 'Tab' ||
        active == null ||
        container?.contains(active) !== true
      ) {
        return;
      }

      // Wrap only when Tab has nowhere left to go inside the container. Other
      // radios in the focused group don't count, since Tab skips past them.
      const stops = getFocusableElements(container);
      const ahead = event.shiftKey
        ? Node.DOCUMENT_POSITION_PRECEDING
        : Node.DOCUMENT_POSITION_FOLLOWING;
      const hasStopAhead = stops.some(
        stop =>
          !isSameRadioGroup(stop, active) &&
          (active.compareDocumentPosition(stop) & ahead) !== 0,
      );
      if (stops.length > 0 && !hasStopAhead) {
        event.preventDefault();
        stops.at(event.shiftKey ? -1 : 0)?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isActive]);

  return {containerRef, focusFirst};
}
