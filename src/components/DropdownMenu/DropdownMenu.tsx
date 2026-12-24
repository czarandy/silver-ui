'use client';

import {ChevronDown} from 'lucide-react';
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {Button, type ButtonProps, type ButtonSize} from 'components/Button';
import {DropdownMenuContext} from 'components/DropdownMenu/DropdownMenuContext';
import {menuListRecipe} from 'components/DropdownMenu/menuList.recipe';
import {
  formatMenuWidth,
  getInitialMenuItem,
  guardMenuClick,
  renderMenuItems,
  useMenuKeyboard,
} from 'components/DropdownMenu/menuUtils';
import type {DropdownMenuOption} from 'components/DropdownMenu/types';
import {Icon} from 'components/Icon';
import {Popover, type PopoverTriggerProps} from 'components/Popover';
import useMergeRefs from 'hooks/useMergeRefs';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import type {LayerAlignment, LayerPlacement} from 'internal/useLayer';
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

/**
 * Props for the control rendered by `trigger`. Spread all of them, including
 * `ref` and `id`, onto one focusable control, such as a `<button>`.
 */
export interface DropdownMenuTriggerProps extends PopoverTriggerProps {
  /**
   * DropdownMenu's own `data-testid`, when set.
   */
  'data-testid'?: string;
  /**
   * Names the menu after the control through `aria-labelledby`.
   */
  id: string;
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
} as const;

const defaultButton: DropdownMenuButtonProps = {label: 'Menu'};

interface CustomTriggerProps extends DropdownMenuTriggerProps {
  menuTriggerRef: Ref<HTMLElement>;
  render: (props: DropdownMenuTriggerProps) => ReactNode;
}

/**
 * Calls the `trigger` render prop. A component so that the merged ref stays
 * stable across renders.
 */
function CustomTrigger({
  'data-testid': dataTestId,
  menuTriggerRef,
  ref,
  render,
  ...triggerProps
}: CustomTriggerProps): ReactNode {
  const mergedRef = useMergeRefs(ref, menuTriggerRef);
  return render({
    ...triggerProps,
    // Left out when unset so that spreading keeps the control's own test ID.
    ...(dataTestId == null ? null : {'data-testid': dataTestId}),
    ref: mergedRef,
  });
}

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
  const button = buttonProp ?? defaultButton;
  const triggerId = useId();
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = isMenuOpen !== undefined;
  const isOpen = isControlled ? isMenuOpen : internalOpen;
  const menuSize: ButtonSize =
    (trigger == null ? button.size : undefined) ?? 'md';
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

  const hide = useCallback(() => {
    if (isControlled) {
      onOpenChange?.(false);
    } else {
      setInternalOpen(false);
    }
  }, [isControlled, onOpenChange]);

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

  const mergedRef = useMergeRefs(ref, triggerRef);

  const focusMenuOnArrowDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (!event.defaultPrevented && isOpen && event.key === 'ArrowDown') {
      event.preventDefault();
      getInitialMenuItem(menuRef.current)?.focus();
    }
  };

  return (
    <Popover
      alignment={alignment}
      aria-labelledby={trigger == null ? undefined : triggerId}
      content={
        <DropdownMenuContext value={contextValue}>
          {/* eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- keyboard handler captures events for the parent role="menu" element */}
          <div
            className={cx(styles.menu, className)}
            onClickCapture={guardMenuClick}
            onKeyDown={handleMenuKeyDown}
            ref={menuRef}
            tabIndex={-1}>
            {menuNode}
          </div>
        </DropdownMenuContext>
      }
      getInitialFocus={getInitialMenuItem}
      hasAutoFocus={hasAutoFocus}
      hasCloseButton={false}
      isOpen={isOpen}
      offsetX={offsetX}
      offsetY={offsetY}
      onOpenChange={(isNextOpen: boolean): void => {
        if (isControlled) {
          onOpenChange?.(isNextOpen);
        } else {
          setInternalOpen(isNextOpen);
        }
      }}
      placement={placement}
      role="menu"
      style={{width: formatMenuWidth(menuWidth), ...style}}>
      {trigger == null ? (
        <Button
          {...button}
          data-testid={dataTestId}
          endContent={
            hasChevron ? <Icon icon={ChevronDown} size="sm" /> : undefined
          }
          onClick={onClick}
          onKeyDown={event => {
            button.onKeyDown?.(event);
            focusMenuOnArrowDown(event);
          }}
          ref={mergedRef}
        />
      ) : (
        popoverTriggerProps => (
          <CustomTrigger
            {...popoverTriggerProps}
            data-testid={dataTestId}
            id={triggerId}
            menuTriggerRef={mergedRef}
            onClick={() => {
              onClick?.();
              popoverTriggerProps.onClick();
            }}
            onKeyDown={event => {
              popoverTriggerProps.onKeyDown(event);
              focusMenuOnArrowDown(event);
            }}
            render={trigger}
          />
        )
      )}
    </Popover>
  );
}

DropdownMenu.displayName = 'DropdownMenu';
