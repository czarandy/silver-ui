/**
 * The element kinds that can hold focus. Kept in one place so every consumer
 * of a focusable-element query agrees on what "focusable" means; derive
 * stricter selectors from these parts rather than hand-writing a new list.
 */
const FOCUSABLE_PARTS = [
  'a[href]',
  'area[href]',
  'button',
  'input',
  'select',
  'textarea',
  '[tabindex]',
] as const;

/**
 * Matches every potentially focusable element, including disabled ones and
 * those removed from the tab order with `tabindex="-1"`. Callers filter for
 * their own semantics — a roving-tabindex container must keep matching the
 * items it itself sets to `tabindex="-1"`.
 */
export const FOCUSABLE_SELECTOR = FOCUSABLE_PARTS.join(', ');

/**
 * Matches elements in the tab order: focusable, not disabled, and not opted
 * out with `tabindex="-1"`.
 */
export const TABBABLE_SELECTOR = FOCUSABLE_PARTS.map(
  part => `${part}:not([disabled]):not([tabindex="-1"])`,
).join(', ');

// Keep this a single compound selector so jsdom returns mixed roles in DOM order.
export const MENU_ITEM_SELECTOR =
  ':is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]):not(:disabled)';

const ENABLED_MENU_ITEM_SELECTOR = `${MENU_ITEM_SELECTOR}:not([aria-disabled="true"])`;

export function getInitialMenuItem(
  menu: HTMLElement | null,
): HTMLElement | null {
  return (
    menu?.querySelector<HTMLElement>(ENABLED_MENU_ITEM_SELECTOR) ??
    menu?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR) ??
    null
  );
}
