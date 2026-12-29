'use client';

import {useCallback, useState, type RefCallback} from 'react';

function hasChildContent(element: HTMLElement): boolean {
  for (const node of element.childNodes) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      return true;
    }

    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== '') {
      return true;
    }
  }

  return false;
}

/**
 * Whether a slot's component actually rendered something; it may return null.
 * Assumes so until measured, and keeps the last answer while the slot is
 * unmounted, since AppShell moves slots when crossing the mobile breakpoint.
 */
export function useSlotPresence(): {
  hasContent: boolean;
  ref: RefCallback<HTMLDivElement>;
} {
  const [hasContent, setHasContent] = useState(true);

  const ref = useCallback((node: HTMLDivElement | null) => {
    if (node == null) {
      return undefined;
    }

    const update = (): void => setHasContent(hasChildContent(node));
    update();
    const observer = new MutationObserver(update);
    observer.observe(node, {childList: true});
    return () => observer.disconnect();
  }, []);

  return {hasContent, ref};
}
