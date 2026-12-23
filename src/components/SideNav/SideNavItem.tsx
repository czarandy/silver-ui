'use client';

import {ChevronDown} from 'lucide-react';
import type {CSSProperties, MouseEventHandler, ReactNode, Ref} from 'react';
import {useCallback, useId, useState} from 'react';
import {useAppShellMobile} from 'components/AppShell/AppShellMobileContext';
import {Icon, type IconComponent} from 'components/Icon';
import {Item} from 'components/Item';
import type {LinkComponent} from 'components/Link';
import {useSideNavCollapse} from 'components/SideNav/SideNavContext';
import {sideNavItemRecipe} from 'components/SideNav/SideNavItem.recipe';
import {Tooltip} from 'components/Tooltip';
import {ActionElement} from 'internal/ActionElement';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {isPlainNavigationClick} from 'internal/navigationClick';
import {cx} from 'utils/cx';

export interface SideNavItemProps {
  /**
   * Independent controls beside the primary target and expand/collapse toggle.
   * Tab order is primary target, toggle (if separate), actions, then children.
   * Hidden in the collapsed rail. Each action owns its disabled state.
   * Use compact controls (for example, Button size="sm") to match row sizing.
   */
  actions?: ReactNode;
  /**
   * Custom link component used when href is set.
   */
  as?: LinkComponent;
  /**
   * Nested sub-items rendered below this item.
   */
  children?: ReactNode;
  /**
   * Additional CSS class names applied to the item.
   */
  className?: string;
  /**
   * Test ID applied to the item.
   */
  'data-testid'?: string;
  /**
   * Content rendered at the end of the item (e.g. a badge).
   */
  endContent?: ReactNode;
  /**
   * Link destination. When set, the item renders as a link.
   */
  href?: string;
  /**
   * Icon rendered before the label.
   */
  icon?: IconComponent;
  /**
   * Whether the item can expand/collapse its children.
   * @default false
   */
  isCollapsible?: boolean;
  /**
   * Whether the item's children are initially expanded.
   * @default true
   */
  isDefaultExpanded?: boolean;
  /**
   * Whether the item is disabled. Controls in `endContent` stay operable;
   * disable them individually if needed.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the item is currently selected.
   * @default false
   */
  isSelected?: boolean;
  /**
   * Accessible item label, also used as visible text.
   */
  label: string;
  /**
   * Click handler for the item. Calling `preventDefault()` also keeps the
   * mobile drawer open.
   */
  onClick?: MouseEventHandler<HTMLElement>;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLElement>;
  /**
   * Inline styles applied to the item.
   */
  style?: CSSProperties;
}

/**
 * A single navigation item inside a SideNav. Renders as a link when
 * `href` is provided, or a button otherwise. Supports nested sub-items
 * via `children` with optional expand/collapse behavior.
 */
export function SideNavItem({
  actions,
  as,
  children,
  className,
  'data-testid': dataTestId,
  endContent,
  href,
  icon,
  isCollapsible: isItemCollapsible = false,
  isDefaultExpanded = true,
  isDisabled = false,
  isSelected = false,
  label,
  onClick,
  ref,
  style,
}: SideNavItemProps): React.JSX.Element {
  const {closeMobileNav, isMobileNavOpen} = useAppShellMobile();
  const {isCollapsed} = useSideNavCollapse();
  const [isExpanded, setIsExpanded] = useState(isDefaultExpanded);
  const childrenId = useId();

  const hasChildren = isNonEmptyReactNode(children);
  const isExpandable = hasChildren && isItemCollapsible;
  const hasPrimaryAction = href != null || onClick != null;

  const classes = sideNavItemRecipe({
    isSelected,
    isDisabled,
    hasActions: isNonEmptyReactNode(actions),
    // Only expandable items animate their children open/closed and rotate a
    // chevron; non-expandable items keep their children fully shown.
    isExpanded: !isExpandable || isExpanded,
  });

  const toggleExpanded = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  const handleClick: MouseEventHandler<HTMLElement> = event => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
    // Dismiss the mobile drawer after navigating, but only when it is actually
    // open so non-mobile render modes don't fire a no-op close on every click.
    // Item also reports clicks on the row around its link, which don't navigate.
    const isOutsideLink =
      href != null && (event.target as Element).closest('a') == null;
    if (isMobileNavOpen && !isOutsideLink && isPlainNavigationClick(event)) {
      closeMobileNav();
    }
  };

  const iconSlot =
    icon != null ? (
      <span aria-hidden="true" className={classes.icon}>
        <Icon icon={icon} size="sm" />
      </span>
    ) : undefined;

  // --- Collapsed sidebar: icon-only rendering ---
  if (isCollapsed) {
    const collapsedClassNames = cx(classes.collapsed, className);

    return (
      <Tooltip content={label} hoverIndication="never" placement="end">
        <ActionElement
          aria-current={isSelected ? 'page' : undefined}
          aria-label={label}
          as={as}
          className={collapsedClassNames}
          data-testid={dataTestId}
          href={isDisabled ? undefined : href}
          isDisabled={href == null || isDisabled ? isDisabled : undefined}
          isLink={href != null && !isDisabled}
          onClick={handleClick}
          ref={ref}
          style={style}
          type="button">
          {iconSlot}
        </ActionElement>
      </Tooltip>
    );
  }

  // --- Expanded sidebar ---

  const chevronSlot = isExpandable ? (
    <span className={classes.chevron}>
      <Icon icon={ChevronDown} size="sm" />
    </span>
  ) : null;

  const wrapRow = (row: React.JSX.Element): React.JSX.Element =>
    isNonEmptyReactNode(actions) ? (
      <div className={classes.row}>
        {row}
        <div className={classes.actions}>{actions}</div>
      </div>
    ) : (
      row
    );

  const childrenContainer = isNonEmptyReactNode(children) ? (
    <div className={classes.childrenContainer} id={childrenId} role="group">
      <div
        className={classes.childrenInner}
        hidden={isExpandable && !isExpanded}>
        {children}
      </div>
    </div>
  ) : null;

  // Collapsible WITHOUT primary action: whole row toggles
  if (isExpandable && !hasPrimaryAction) {
    return (
      <>
        {wrapRow(
          <button
            aria-controls={childrenId}
            aria-expanded={isExpanded}
            className={cx(classes.toggleRow, className)}
            data-testid={dataTestId}
            disabled={isDisabled}
            onClick={toggleExpanded}
            ref={ref as Ref<HTMLButtonElement>}
            style={style}
            type="button">
            <Item
              as="span"
              className={classes.toggleLabel}
              endContent={chevronSlot}
              label={label}
              startContent={iconSlot}
            />
          </button>,
        )}
        {childrenContainer}
      </>
    );
  }

  // Collapsible WITH primary action: split-action (link + chevron)
  if (isExpandable && hasPrimaryAction) {
    return (
      <>
        {wrapRow(
          <Item
            aria-current={isSelected ? 'page' : undefined}
            className={cx(classes.item, className)}
            data-testid={dataTestId}
            endContent={endContent}
            href={href}
            isDisabled={isDisabled}
            label={label}
            linkComponent={as}
            onClick={handleClick}
            ref={ref}
            startContent={iconSlot}
            style={style}
            trailingContent={
              <button
                aria-controls={childrenId}
                aria-expanded={isExpanded}
                aria-label={
                  isExpanded ? `Collapse ${label}` : `Expand ${label}`
                }
                className={classes.toggleButton}
                disabled={isDisabled}
                onClick={toggleExpanded}
                type="button">
                {chevronSlot}
              </button>
            }
          />,
        )}
        {childrenContainer}
      </>
    );
  }

  // Leaf item (no collapsible children): compose Item directly
  return (
    <>
      {wrapRow(
        <Item
          aria-current={isSelected ? 'page' : undefined}
          className={cx(classes.item, className)}
          data-testid={dataTestId}
          endContent={endContent}
          href={href}
          isDisabled={isDisabled}
          label={label}
          linkComponent={as}
          onClick={handleClick}
          ref={ref}
          startContent={iconSlot}
          style={style}
        />,
      )}
      {childrenContainer}
    </>
  );
}

SideNavItem.displayName = 'SideNavItem';
