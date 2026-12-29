'use client';

import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {toolbarRecipe} from 'components/Toolbar/Toolbar.recipe';
import useKeyboardHint from 'hooks/useKeyboardHint';
import useListFocus from 'hooks/useListFocus';
import useMergeRefs from 'hooks/useMergeRefs';
import {
  SizeContext,
  type ComponentSize,
  useResolvedSize,
} from 'internal/SizeContext';
import {FOCUSABLE_SELECTOR} from 'internal/focusable';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import type {SpacingToken} from 'internal/spacingTokens';
import {cx} from 'utils/cx';

export type ToolbarSize = ComponentSize;
export type ToolbarOrientation = 'horizontal' | 'vertical';
export type ToolbarDividerSide = 'bottom' | 'end' | 'start' | 'top';
export type ToolbarGap = SpacingToken;

export interface ToolbarProps {
  /**
   * Content centered between the start and end slots. When present, the
   * layout switches to a three-track grid (`1fr auto 1fr`) so the center
   * stays centered regardless of how wide the outer slots are.
   */
  centerContent?: ReactNode;
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Which sides get a hairline divider border.
   */
  dividers?: ReadonlyArray<ToolbarDividerSide>;
  /**
   * Content aligned to the end (right in LTR).
   */
  endContent?: ReactNode;
  /**
   * Gap between items within each slot, using the spacing scale.
   * @default 1
   */
  gap?: ToolbarGap;
  /**
   * Accessible label for the toolbar.
   */
  label: string;
  /**
   * Layout and keyboard-navigation orientation. Controls which arrow keys
   * move focus between items.
   * @default 'horizontal'
   */
  orientation?: ToolbarOrientation;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Toolbar size. Supported sizeable children inherit it as their default:
   * Button, ButtonGroup, SplitButton, and ToggleButton; InputGroup, TextInput,
   * NumberInput, Select, MultiSelect, AutocompleteInput, TagsInput, TextArea,
   * and SearchFilterInput; plus SegmentedControl, Tabs, and Pagination.
   * Floating layers, Dialogs, and Drawers start a new size cascade.
   * @default 'md'
   */
  size?: ToolbarSize;
  /**
   * Content aligned to the start (left in LTR).
   */
  startContent?: ReactNode;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
}

/**
 * Whether a child has opted the element out of the toolbar's items, such as
 * the input AutocompleteInput hides while its tag is shown. `tabindex="-1"`
 * can't signal this, because the toolbar sets it on its own inactive items.
 */
function isSkipped(element: HTMLElement): boolean {
  return element.hasAttribute('data-silver-toolbar-skip');
}

/**
 * Focusable toolbar items, in DOM order. Disabled elements are excluded
 * whether disablement is native (`:disabled`) or ARIA (`aria-disabled`, used
 * by controls that stay focusable while disabled), as is anything inside a
 * child's popover (an open DropdownMenu's items are not toolbar items — but
 * a popover *around* the whole toolbar does not disqualify anything). A
 * focusable element that wraps other items (a tablist or radiogroup
 * container) is not itself an item; its controls are.
 *
 * An element marked `data-silver-toolbar-skip` is an item only while it is
 * `focusedElement`, so that arrow keys can move away from it but never to it.
 */
function getFocusableItems(
  container: HTMLElement | null,
  focusedElement?: Element | null,
): ReadonlyArray<HTMLElement> {
  if (container == null) {
    return [];
  }
  const candidates = Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(element => {
    if (
      element.matches(':disabled') ||
      element.getAttribute('aria-disabled') === 'true' ||
      (isSkipped(element) && element !== focusedElement)
    ) {
      return false;
    }
    const popover = element.closest('[popover]');
    return popover == null || !container.contains(popover);
  });
  return candidates.filter(
    element =>
      !candidates.some(other => other !== element && element.contains(other)),
  );
}

/**
 * Makes `activeItem` the toolbar's single tab stop, per the WAI-ARIA toolbar
 * pattern. Falls back to the item before it when it is skipped, and to the
 * first item when it is absent.
 */
function applyRovingTabStops(
  items: ReadonlyArray<HTMLElement>,
  activeItem: HTMLElement | null,
): void {
  let tabStop: HTMLElement | undefined = items[0];
  if (activeItem != null && items.includes(activeItem)) {
    tabStop = activeItem;
  } else if (activeItem != null && isSkipped(activeItem)) {
    tabStop =
      items
        .filter(
          item =>
            item.compareDocumentPosition(activeItem) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        )
        .at(-1) ?? tabStop;
  }
  for (const item of items) {
    const tabIndex = item === tabStop ? 0 : -1;
    // Only write on change (comparing the attribute, since the `tabIndex`
    // property reads `0` for natively focusable elements even with no
    // attribute): the MutationObserver watches `tabindex`, and unconditional
    // writes would re-trigger it forever.
    if (item.getAttribute('tabindex') !== String(tabIndex)) {
      item.tabIndex = tabIndex;
    }
  }
}

/**
 * Whether the element handles arrow keys itself (text caret, `<select>`,
 * radios, sliders), in which case the toolbar must not steal them to move
 * focus.
 */
function usesArrowKeys(element: HTMLElement): boolean {
  if (isSkipped(element)) {
    return false;
  }
  if (
    element.matches(
      'select, textarea, [contenteditable]:not([contenteditable="false"])',
    )
  ) {
    return true;
  }
  return (
    element instanceof HTMLInputElement &&
    ![
      'button',
      'checkbox',
      'color',
      'file',
      'image',
      'reset',
      'submit',
    ].includes(element.type)
  );
}

/**
 * General-purpose toolbar with start, center, and end content slots.
 *
 * Renders a `role="toolbar"` container with roving-tabindex keyboard
 * navigation: the whole bar is one tab stop, and the arrow keys move between
 * the controls inside it. The toolbar's `size` cascades through supported
 * sizeable children so the bar's controls stay visually coordinated. A floating
 * layer, Dialog, or Drawer starts a new cascade.
 *
 * Use it for contextual actions within a content area — above a table, as a
 * card header with actions, or in a panel — not for app-wide navigation
 * (use TopNav for that).
 *
 * Do not nest a Toolbar inside another: both would manage focus for the inner
 * controls and conflict, which can hang the page. Use ButtonGroup or a Divider
 * to group controls within one Toolbar.
 */
export function Toolbar({
  centerContent,
  className,
  'data-testid': dataTestId,
  dividers,
  endContent,
  gap = 1,
  label,
  orientation = 'horizontal',
  ref,
  size: sizeProp,
  startContent,
  style,
}: ToolbarProps): React.JSX.Element {
  const size = useResolvedSize(sizeProp);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const getItems = useCallback(
    () => getFocusableItems(containerRef.current, document.activeElement),
    [],
  );
  const {handleKeyDown: handleListKeyDown} = useListFocus({
    getItems,
    orientation,
  });
  const hint = useKeyboardHint({orientation});

  // The toolbar cannot put `tabIndex` on children it does not render, so the
  // roving tab stop is managed in the DOM: applied after mount, and re-applied
  // when children mount, unmount, or change disabled state.
  useEffect(() => {
    const container = containerRef.current;
    if (container == null) {
      return undefined;
    }
    const apply = (): void => {
      if (
        lastFocusedRef.current != null &&
        !lastFocusedRef.current.isConnected
      ) {
        lastFocusedRef.current = null;
      }
      applyRovingTabStops(getFocusableItems(container), lastFocusedRef.current);
    };
    apply();
    const observer = new MutationObserver(records => {
      // Mutations confined to a child popover (an open Select re-rendering
      // its option list on every filter keystroke) cannot change the item
      // set — getFocusableItems excludes that content anyway.
      const isRelevant = records.some(record => {
        const element =
          record.target instanceof Element
            ? record.target
            : record.target.parentElement;
        const popover = element?.closest('[popover]');
        return popover == null || !container.contains(popover);
      });
      if (isRelevant) {
        apply();
      }
    });
    observer.observe(container, {
      // `tabindex` is observed so that children that manage their own
      // tabindex from React (a Tabs selection change writes `0` on the newly
      // selected tab) cannot leave the toolbar with two tab stops. `apply`
      // itself only writes `tabindex` on change, so re-applying settles
      // instead of looping.
      attributeFilter: ['aria-disabled', 'disabled', 'href', 'tabindex'],
      attributes: true,
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, []);

  // Plain functions: `hint` is a fresh object every render, so wrapping these
  // in useCallback would never actually memoize.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    hint.onKeyDown(event);
    if (event.defaultPrevented) {
      // A nested widget (Tabs, SegmentedControl, an opening Select) already
      // consumed the key; moving focus again would double-handle it.
      return;
    }
    const target = event.target;
    if (target instanceof HTMLElement && usesArrowKeys(target)) {
      return;
    }
    handleListKeyDown(event);
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>): void => {
    hint.onFocus(event);
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    if (target === lastFocusedRef.current) {
      // The tab stops are already applied for this item; re-focusing it
      // (clicks, focus returning from a popover) needs no re-scan.
      return;
    }
    const items = getFocusableItems(containerRef.current);
    if (items.includes(target) || isSkipped(target)) {
      // The last-focused item stays the tab stop, so tabbing back into the
      // toolbar returns to where the user left off.
      lastFocusedRef.current = target;
      applyRovingTabStops(items, target);
    }
  };

  const hasCenterContent = isNonEmptyReactNode(centerContent);
  const hasStartContent = isNonEmptyReactNode(startContent);
  const hasEndContent = isNonEmptyReactNode(endContent);

  const classes = toolbarRecipe({
    dividerBottom: dividers?.includes('bottom') ?? false,
    dividerEnd: dividers?.includes('end') ?? false,
    dividerStart: dividers?.includes('start') ?? false,
    dividerTop: dividers?.includes('top') ?? false,
    gap,
    hasCenterContent,
    hasEndContent,
    hasStartContent,
    orientation,
    size,
  });

  const mergedRef = useMergeRefs(containerRef, ref);
  return (
    <SizeContext value={size}>
      <div
        aria-label={label}
        aria-orientation={orientation}
        className={cx(classes.root, className)}
        data-testid={dataTestId}
        onBlur={hint.onBlur}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        ref={mergedRef}
        role="toolbar"
        style={style}>
        {hasStartContent || hasCenterContent ? (
          <div className={classes.start}>{startContent}</div>
        ) : null}
        {hasCenterContent ? (
          <div className={classes.center}>{centerContent}</div>
        ) : null}
        {hasCenterContent || hasEndContent ? (
          <div className={classes.end}>{endContent}</div>
        ) : null}
        {hint.hintElement}
      </div>
    </SizeContext>
  );
}

Toolbar.displayName = 'Toolbar';
