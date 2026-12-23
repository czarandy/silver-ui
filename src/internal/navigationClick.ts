import type {MouseEvent as ReactMouseEvent} from 'react';

type ClickEvent = MouseEvent | ReactMouseEvent;

/**
 * Whether the browser handles the click by opening the link elsewhere (a new
 * tab, a new window, or a download) instead of navigating the current page.
 */
export function isModifiedClick(event: ClickEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/**
 * Whether a click navigates in place: an unmodified primary click (or keyboard
 * activation) that no handler cancelled, on something other than a new-tab link.
 */
export function isPlainNavigationClick(event: ClickEvent): boolean {
  const link =
    event.target instanceof Element ? event.target.closest('a') : null;

  return (
    event.button === 0 &&
    !isModifiedClick(event) &&
    !event.defaultPrevented &&
    link?.target !== '_blank'
  );
}
