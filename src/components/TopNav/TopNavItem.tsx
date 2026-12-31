'use client';

import type {
  AriaAttributes,
  CSSProperties,
  KeyboardEventHandler,
  MouseEventHandler,
  ReactNode,
  Ref,
} from 'react';
import {useAppShellMobile} from 'components/AppShell/AppShellMobileContext';
import {Icon, type IconComponent} from 'components/Icon';
import type {LinkComponent} from 'components/Link';
import {Text} from 'components/Text';
import {useTopNavRenderMode} from 'components/TopNav/TopNavContext';
import {topNavItemRecipe} from 'components/TopNav/TopNavItem.recipe';
import {VisuallyHidden} from 'components/VisuallyHidden';
import {ActionElement} from 'internal/ActionElement';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {getAriaLabel, useRel} from 'internal/linkAccessibility';
import {isPlainNavigationClick} from 'internal/navigationClick';
import {cx} from 'utils/cx';

export interface TopNavItemProps {
  /**
   * Id of the element the item controls, such as a menu it opens.
   */
  'aria-controls'?: AriaAttributes['aria-controls'];
  /**
   * Whether the element the item controls is expanded.
   */
  'aria-expanded'?: AriaAttributes['aria-expanded'];
  /**
   * Kind of popup the item opens. Clicking an item that opens a popup keeps the
   * mobile drawer open. If a menu item then navigates, close the drawer from its
   * `onClick` with `closeMobileNav` from `useAppShellMobile`.
   */
  'aria-haspopup'?: AriaAttributes['aria-haspopup'];
  /**
   * Custom link component used for routing.
   */
  as?: LinkComponent;
  /**
   * Custom label content. Falls back to the `label` prop text.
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
   * Link destination. When set, the item renders as a link. When omitted,
   * the item renders as a button driven by `onClick`.
   */
  href?: string;
  /**
   * Icon rendered before the label.
   */
  icon?: IconComponent;
  /**
   * HTML `id` applied to the anchor or button element.
   */
  id?: string;
  /**
   * Whether the item is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether only the icon is visible (label used for accessibility).
   * @default false
   */
  isIconOnly?: boolean;
  /**
   * Whether the item is currently selected.
   * @default false
   */
  isSelected?: boolean;
  /**
   * Accessible item label, also used as visible text when children are omitted.
   */
  label: string;
  /**
   * Click handler called when the item is clicked. Calling `preventDefault()`
   * also keeps the mobile drawer open.
   */
  onClick?: MouseEventHandler<HTMLElement>;
  /**
   * Keyboard event handler for the anchor or button element.
   */
  onKeyDown?: KeyboardEventHandler<HTMLElement>;
  /**
   * Ref forwarded to the anchor or button element.
   */
  ref?: Ref<HTMLElement>;
  /**
   * The `rel` attribute for the anchor element. `noopener noreferrer` are
   * added automatically for `target="_blank"`. Ignored when rendering as a
   * button (no `href`).
   */
  rel?: string;
  /**
   * Inline styles applied to the item.
   */
  style?: CSSProperties;
  /**
   * The `target` attribute for the anchor element. Ignored when rendering as
   * a button (no `href`).
   */
  target?: string;
}

/**
 * A single navigation item inside a TopNav. Renders as a link when `href`
 * is provided, or a button driven by `onClick` otherwise. Supports icons,
 * selected state, and adapts to drawer layout on mobile. Can also be the
 * `trigger` of a `DropdownMenu`.
 */
export function TopNavItem({
  'aria-controls': ariaControls,
  'aria-expanded': ariaExpanded,
  'aria-haspopup': ariaHaspopup,
  as,
  children,
  className,
  'data-testid': dataTestId,
  href,
  icon,
  id,
  isDisabled = false,
  isIconOnly = false,
  isSelected = false,
  label,
  onClick,
  onKeyDown,
  ref,
  rel,
  style,
  target,
}: TopNavItemProps): React.JSX.Element {
  const renderMode = useTopNavRenderMode();
  const {closeMobileNav} = useAppShellMobile();
  const isDrawer = renderMode === 'drawer';
  const opensPopup = ariaHaspopup != null && ariaHaspopup !== false;
  const opensInNewTab = target === '_blank';
  const linkRel = useRel({target, rel});
  const labelContent = isNonEmptyReactNode(children) ? (
    children
  ) : (
    <Text color="inherit" size="md" type="body" weight="inherit">
      {label}
    </Text>
  );

  const handleClick: MouseEventHandler<HTMLElement> = event => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }

    onClick?.(event);

    if (isDrawer && !opensPopup && isPlainNavigationClick(event)) {
      closeMobileNav();
    }
  };

  const className_ = cx(
    topNavItemRecipe({isSelected, isDisabled, isIconOnly, isDrawer}),
    className,
  );

  const content = (
    <>
      {icon != null ? (
        <Icon aria-hidden="true" color="inherit" icon={icon} size="md" />
      ) : null}
      {!isIconOnly ? labelContent : null}
    </>
  );

  return (
    <ActionElement
      aria-controls={ariaControls}
      aria-current={isSelected ? 'page' : undefined}
      aria-disabled={href != null && isDisabled ? true : undefined}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHaspopup}
      aria-label={isIconOnly ? getAriaLabel(label, opensInNewTab) : undefined}
      as={as}
      className={className_}
      data-testid={dataTestId}
      href={isDisabled ? undefined : href}
      id={id}
      isDisabled={href == null ? isDisabled : undefined}
      isLink={href != null}
      onClick={handleClick}
      onKeyDown={onKeyDown}
      ref={ref}
      rel={href != null && !isDisabled ? linkRel : undefined}
      style={style}
      tabIndex={href != null && isDisabled ? -1 : undefined}
      target={href != null && !isDisabled ? target : undefined}>
      {content}
      {opensInNewTab && !isIconOnly ? (
        <>
          {' '}
          <VisuallyHidden>(opens in new tab)</VisuallyHidden>
        </>
      ) : null}
    </ActionElement>
  );
}

TopNavItem.displayName = 'TopNavItem';
