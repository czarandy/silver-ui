/* eslint-disable @eslint-react/no-array-index-key */
'use client';
import {
  useCallback,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import {Divider} from 'components/Divider';
import {
  DropdownMenuItem,
  MENU_ITEM_SELECTOR,
} from 'components/DropdownMenu/DropdownMenuItem';
import type {
  DropdownMenuItemData,
  DropdownMenuOption,
} from 'components/DropdownMenu/types';
import {Text} from 'components/Text';
import useListFocus from 'hooks/useListFocus';
import useTypeahead from 'hooks/useTypeahead';

import {FOCUSABLE_SELECTOR} from 'internal/focusable';
import {isComposingEvent} from 'internal/isComposingEvent';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {toPixelSize, type SizeValue} from 'internal/toPixelSize';
import {css} from 'styled-system/css';

const menuStyles = {
  section: css({
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5',
  }),
  heading: css({
    px: '2',
    py: '1',
    userSelect: 'none',
  }),
} as const;

export function formatMenuWidth(
  value: number | string | undefined,
): string | undefined {
  if (value == null) {
    return undefined;
  }
  return typeof value === 'number' ? `${value}px` : value;
}

/**
 * Resolves a menu's `maxHeight` prop, leaving room in the viewport for the
 * surface border and the gap to the trigger.
 */
export function formatMenuMaxHeight(
  value: SizeValue | undefined,
): string | undefined {
  const size = toPixelSize(value);
  return size == null ? undefined : `min(${size}, 100dvh - 1rem)`;
}

export function renderMenuItems(
  items: ReadonlyArray<DropdownMenuOption>,
): ReactNode {
  return items.map((item, index) => {
    if ('type' in item && item.type === 'divider') {
      return <Divider key={`divider-${index}`} />;
    }

    if ('type' in item) {
      return (
        <div
          aria-label={item.title}
          className={menuStyles.section}
          key={`section-${item.title ?? index}`}
          role="group">
          {isNonEmptyReactNode(item.title) ? (
            <Text
              as="span"
              className={menuStyles.heading}
              color="secondary"
              type="supporting">
              {item.title}
            </Text>
          ) : null}
          {item.items.map(renderMenuItem)}
        </div>
      );
    }

    return renderMenuItem(item);
  });
}

function renderMenuItem(item: DropdownMenuItemData): React.JSX.Element {
  return (
    <DropdownMenuItem
      description={item.description}
      hasCloseOnSelect={item.hasCloseOnSelect}
      icon={item.icon}
      isDisabled={item.isDisabled}
      isSelected={item.isSelected}
      key={item.label}
      label={item.label}
      onClick={item.onClick}
      selectionMode={item.selectionMode}
      startContent={item.startContent}
      tooltip={item.tooltip}
    />
  );
}

function isDisabledItem(item: Element): boolean {
  return item.closest('[aria-disabled="true"]') != null;
}

export function guardMenuClick(event: MouseEvent<HTMLElement>): void {
  const item =
    event.target instanceof Element
      ? event.target.closest(MENU_ITEM_SELECTOR)
      : null;
  if (item != null && isDisabledItem(item)) {
    event.preventDefault();
    event.stopPropagation();
  }
}

function getAvailableItems(menu: HTMLElement | null): HTMLElement[] {
  if (menu == null) {
    return [];
  }
  return Array.from(
    menu.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR),
  ).filter(
    item =>
      item.matches(FOCUSABLE_SELECTOR) &&
      item.closest('[hidden],[inert]') == null &&
      (typeof item.checkVisibility !== 'function' ||
        item.checkVisibility({visibilityProperty: true})),
  );
}

export function getInitialMenuItem(
  menu: HTMLElement | null,
): HTMLElement | null {
  const items = getAvailableItems(menu);
  return items.find(item => !isDisabledItem(item)) ?? items.at(0) ?? null;
}

export function useMenuKeyboard(
  menuRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  focusTargetRef?: RefObject<HTMLElement | null>,
): (event: KeyboardEvent<HTMLElement>) => void {
  const getMenuItems = useCallback(
    () => getAvailableItems(menuRef.current),
    [menuRef],
  );

  const listFocus = useListFocus({getItems: getMenuItems});
  const handleTypeahead = useTypeahead<HTMLElement>({
    getActiveIndex: listFocus.getActiveIndex,
    getItems: listFocus.getItems,
    // Items publish their label so decorative start content, such as avatar
    // initials, never shifts what typing matches against.
    getLabel: item => item.dataset.typeaheadLabel ?? item.textContent.trim(),
    onMatch: item => item.focus(),
  });

  return useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (isComposingEvent(event)) {
        return;
      }

      switch (event.key) {
        case 'Tab':
          event.preventDefault();
          onClose();
          focusTargetRef?.current?.focus();
          return;
        case 'Enter':
        case ' ':
          // guardMenuClick on the menu stops this click for disabled items.
          if (document.activeElement instanceof HTMLElement) {
            event.preventDefault();
            document.activeElement.click();
          }
          return;
        default:
          if (!listFocus.handleKeyDown(event)) {
            handleTypeahead(event);
          }
      }
    },
    [focusTargetRef, handleTypeahead, listFocus, onClose],
  );
}
