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

function isSameRadioGroup(a: Element | null, b: Element | null): boolean {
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
  const checkedRadios = elements.filter(
    element => element instanceof HTMLInputElement && element.checked,
  );
  return elements.filter(
    element =>
      !checkedRadios.some(
        checked => checked !== element && isSameRadioGroup(checked, element),
      ),
  );
}

function focusFirstDescendant(container: HTMLElement): void {
  getFocusableElements(container)[0]?.focus();
}

function focusLastDescendant(container: HTMLElement): void {
  const elements = getFocusableElements(container);
  elements.at(-1)?.focus();
}

export function useFocusTrap<T extends HTMLElement = HTMLElement>({
  isActive,
}: UseFocusTrapOptions): UseFocusTrapReturn<T> {
  const containerRef = useRef<T>(null);

  const focusFirst = useCallback(() => {
    if (containerRef.current != null) {
      focusFirstDescendant(containerRef.current);
    }
  }, []);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const container = containerRef.current;
      if (container == null) {
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const focusable = getFocusableElements(container);
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      // Tab leaves a radio group from any of its radios.
      const isFocusAt = (stop: HTMLElement): boolean =>
        document.activeElement === stop ||
        isSameRadioGroup(document.activeElement, stop);
      if (event.shiftKey && isFocusAt(first)) {
        event.preventDefault();
        focusLastDescendant(container);
      } else if (!event.shiftKey && isFocusAt(last)) {
        event.preventDefault();
        focusFirstDescendant(container);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isActive]);

  return {containerRef, focusFirst};
}
