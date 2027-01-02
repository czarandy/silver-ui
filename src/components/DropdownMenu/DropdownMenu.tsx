'use client';

import {ChevronDown} from 'lucide-react';
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefCallback,
} from 'react';
import {Button, type ButtonProps, type ButtonSize} from 'components/Button';
import {DropdownMenuContext} from 'components/DropdownMenu/DropdownMenuContext';
import {menuListRecipe} from 'components/DropdownMenu/menuList.recipe';
import {
  formatMenuMaxHeight,
  formatMenuWidth,
  getInitialMenuItem,
  guardMenuClick,
  renderMenuItems,
  useMenuKeyboard,
} from 'components/DropdownMenu/menuUtils';
import type {DropdownMenuOption} from 'components/DropdownMenu/types';
import {Icon} from 'components/Icon';
import {usePopover, type UsePopoverReturn} from 'components/Popover';
import {useControlledPopover} from 'components/Popover/useControlledPopover';
import useMergeRefs from 'hooks/useMergeRefs';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {layerPlacementGapRecipe} from 'internal/layerPlacementGap.recipe';
import type {SizeValue} from 'internal/toPixelSize';
import type {LayerAlignment, LayerPlacement} from 'internal/useLayer';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export type {
  DropdownMenuDivider,
  DropdownMenuItemData,
  DropdownMenuOption,
  DropdownMenuSection,
} from 'components/DropdownMenu/types';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

/**
 * Trigger button props. `ref` and `data-testid` are set with DropdownMenu's own
 * top-level props, and the trigger's end content is reserved for the chevron,
 * so those fields are excluded rather than silently overwritten.
 */
export type DropdownMenuButtonProps = DistributiveOmit<
  ButtonProps,
  'data-testid' | 'endContent' | 'onClick' | 'ref'
> & {
  // Button accepts arbitrary `data-*` attributes through an index signature,
  // which would otherwise still admit `data-testid` after the omit.
  'data-testid'?: never;
};

type MenuAriaTriggerProps = UsePopoverReturn['triggerProps'];

/**
 * Props for the control rendered by `trigger`. Spread all of them, including
 * `ref` and `id`, onto one focusable control, such as a `<button>`.
 */
export interface DropdownMenuTriggerProps extends MenuAriaTriggerProps {
  /**
   * DropdownMenu's own `data-testid`, when set.
   */
  'data-testid'?: string;
  /**
   * Names the menu after the control through `aria-labelledby`.
   */
  id: string;
  /**
   * Toggles the menu.
   */
  onClick: () => void;
  /**
   * Opens the menu with Enter and Space on a control that is not a native
   * button, and moves focus into an open menu with ArrowDown.
   */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  /**
   * Positions the menu on the control.
   */
  ref: RefCallback<HTMLElement>;
}

export interface DropdownMenuProps {
  /**
   * Alignment along the placement axis.
   * @default 'start'
   */
  alignment?: LayerAlignment;
  /**
   * Trigger button props. Mutually exclusive with `trigger`.
   */
  button?: DropdownMenuButtonProps;
  /**
   * Compound menu content (alternative to `items`).
   */
  children?: ReactNode;
  /**
   * Additional CSS class names applied to the menu surface.
   */
  className?: string;
  /**
   * Test ID applied to the trigger.
   */
  'data-testid'?: string;
  /**
   * Whether to auto-focus the first menu item on open.
   * @default true
   */
  hasAutoFocus?: boolean;
  /**
   * Whether to show a chevron on the trigger button. Has no effect with
   * `trigger`.
   * @default true
   */
  hasChevron?: boolean;
  /**
   * Controlled open state.
   */
  isMenuOpen?: boolean;
  /**
   * Data-driven menu items.
   */
  items?: ReadonlyArray<DropdownMenuOption>;
  /**
   * Maximum height of the menu before its items scroll. Strings must be CSS
   * lengths, such as `'25rem'` or `'60vh'`; keywords and percentages are not
   * supported. The menu never grows taller than the viewport.
   * @default 320
   */
  menuMaxHeight?: SizeValue;
  /**
   * Width of the menu surface.
   */
  menuWidth?: number | string;
  /**
   * Gap in pixels between the menu and its trigger along the inline axis.
   */
  offsetX?: number;
  /**
   * Gap in pixels between the menu and its trigger along the block axis.
   */
  offsetY?: number;
  /**
   * Click handler for the trigger.
   */
  onClick?: () => void;
  /**
   * Called when the menu open state changes.
   */
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * Position relative to the trigger.
   * @default 'below'
   */
  placement?: LayerPlacement;
  /**
   * Ref forwarded to the trigger.
   */
  ref?: Ref<HTMLElement>;
  /**
   * Inline styles applied to the menu surface.
   */
  style?: CSSProperties;
  /**
   * Renders the control that opens the menu, in place of the default button.
   * Spread the received props onto it. The control's accessible name also names
   * the menu. Mutually exclusive with `button`.
   */
  trigger?: (props: DropdownMenuTriggerProps) => ReactNode;
}

const styles = {
  menu: menuListRecipe(),
  // Keeps the button at its natural size in a stretching flex or grid parent.
  buttonWrapper: css({display: 'inline-flex'}),
} as const;

const defaultButton: DropdownMenuButtonProps = {label: 'Menu'};

/**
 * Menu of grouped actions, opened from a button or a custom `trigger`.
 */
export function DropdownMenu({
  alignment = 'start',
  button: buttonProp,
  children,
  className,
  'data-testid': dataTestId,
  hasAutoFocus = true,
  hasChevron = true,
  isMenuOpen,
  items,
  menuMaxHeight = 320,
  menuWidth,
  offsetX,
  offsetY,
  onClick,
  onOpenChange,
  placement = 'below',
  ref,
  style,
  trigger,
}: DropdownMenuProps): React.JSX.Element {
  const button =
    trigger == null && buttonProp != null ? buttonProp : defaultButton;
  const generatedId = useId();
  const triggerId = button.id ?? generatedId;
  const menuSize: ButtonSize = button.size ?? 'md';
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement>(null);

  if (process.env.NODE_ENV !== 'production') {
    if (items != null && isNonEmptyReactNode(children)) {
      throw new Error(
        'DropdownMenu: pass either `items` or `children`, not both.',
      );
    }
    if (items == null && !isNonEmptyReactNode(children)) {
      throw new Error('DropdownMenu: provide either `items` or `children`.');
    }
    if (buttonProp != null && trigger != null) {
      console.warn(
        'DropdownMenu: both `button` and `trigger` were provided. `trigger` ' +
          'takes precedence and `button` is ignored. Provide only one.',
      );
    }
  }

  // Stable, so that the menu context does not change on every render.
  const handleHide = useCallback(() => onOpenChange?.(false), [onOpenChange]);
  const popover = usePopover({
    'aria-labelledby': triggerId,
    getInitialFocus: getInitialMenuItem,
    hasAutoFocus,
    hasCloseButton: false,
    onHide: handleHide,
    onShow: () => onOpenChange?.(true),
    role: 'menu',
  });
  useControlledPopover(popover, isMenuOpen);

  const {hide} = popover;

  const handleMenuKeyDown = useMenuKeyboard(menuRef, hide, triggerRef);

  const contextValue = useMemo(
    () => ({
      closeMenu: hide,
      menuSize,
    }),
    [hide, menuSize],
  );

  const menuNode = useMemo(
    (): ReactNode => (items == null ? children : renderMenuItems(items)),
    [items, children],
  );

  const mergedRef = useMergeRefs(ref, triggerRef, popover.triggerRef);

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.defaultPrevented) {
      return;
    }

    if (event.key === 'ArrowDown' && popover.isOpen) {
      event.preventDefault();
      getInitialMenuItem(menuRef.current)?.focus();
    } else if (
      (event.key === 'Enter' || event.key === ' ') &&
      // Native buttons already turn these keys into clicks.
      event.currentTarget.tagName !== 'BUTTON'
    ) {
      event.preventDefault();
      event.currentTarget.click();
    }
  };

  const triggerProps: DropdownMenuTriggerProps = {
    ...popover.triggerProps,
    // Left out when unset so that spreading keeps the control's own test ID.
    ...(dataTestId == null ? null : {'data-testid': dataTestId}),
    id: triggerId,
    onClick: () => {
      popover.toggle();
      onClick?.();
    },
    onKeyDown: handleTriggerKeyDown,
    ref: mergedRef,
  };

  return (
    <>
      {trigger == null ? (
        <div className={styles.buttonWrapper}>
          <Button
            {...button}
            {...triggerProps}
            data-testid={dataTestId}
            endContent={
              hasChevron ? <Icon icon={ChevronDown} size="sm" /> : undefined
            }
            onKeyDown={event => {
              button.onKeyDown?.(event);
              handleTriggerKeyDown(event);
            }}
          />
        </div>
      ) : (
        trigger(triggerProps)
      )}
      {popover.render(
        <div style={{width: formatMenuWidth(menuWidth), ...style}}>
          <DropdownMenuContext value={contextValue}>
            {/* eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- keyboard handler captures events for the parent role="menu" element */}
            <div
              className={cx(styles.menu, className)}
              onClickCapture={guardMenuClick}
              onKeyDown={handleMenuKeyDown}
              ref={menuRef}
              style={{maxHeight: formatMenuMaxHeight(menuMaxHeight)}}
              tabIndex={-1}>
              {menuNode}
            </div>
          </DropdownMenuContext>
        </div>,
        {
          alignment,
          className: layerPlacementGapRecipe({placement}),
          offsetX,
          offsetY,
          placement,
          style: {minWidth: 'anchor-size(width)'},
        },
      )}
    </>
  );
}

DropdownMenu.displayName = 'DropdownMenu';
