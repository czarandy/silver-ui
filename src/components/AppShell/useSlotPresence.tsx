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
 * Whether a slot renders anything, which its node alone cannot say: a component
 * may render null. While the slot is unmounted this keeps the last known
 * answer, since the content may be about to mount elsewhere (AppShell moves it
 * when crossing the mobile breakpoint).
 */
export function useSlotPresence(initialValue = false): {
  hasContent: boolean;
  ref: RefCallback<HTMLDivElement>;
} {
  const [hasContent, setHasContent] = useState(initialValue);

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
