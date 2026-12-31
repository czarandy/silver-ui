'use client';

import {Check} from 'lucide-react';
import type {
  AriaAttributes,
  CSSProperties,
  HTMLAttributes,
  ReactNode,
  Ref,
} from 'react';
import {useDropdownMenuContext} from 'components/DropdownMenu/DropdownMenuContext';
import {dropdownMenuItemRecipe} from 'components/DropdownMenu/DropdownMenuItem.recipe';
import {Icon, type IconComponent} from 'components/Icon';
import {Item} from 'components/Item';
import {Tooltip} from 'components/Tooltip';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {cx} from 'utils/cx';

/**
 * How a checkable item behaves. `'checkbox'` items toggle independently;
 * `'radio'` items pick one option from their group.
 */
export type DropdownMenuItemSelectionMode = 'checkbox' | 'radio';

const ROLES = {
  checkbox: 'menuitemcheckbox',
  radio: 'menuitemradio',
} as const satisfies Record<DropdownMenuItemSelectionMode, string>;

// A single compound selector keeps mixed roles in DOM order in jsdom.
export const MENU_ITEM_SELECTOR =
  ':is(' +
  ['menuitem', ...Object.values(ROLES)]
    .map(role => '[role="' + role + '"]')
    .join(', ') +
  '):not(:disabled)';

/**
 * Other HTML attributes and DOM event handlers are forwarded to the item
 * button. The omitted attributes are owned by the item.
 */
export interface DropdownMenuItemProps extends Omit<
  HTMLAttributes<HTMLButtonElement>,
  | 'aria-checked'
  | 'aria-disabled'
  | 'children'
  | 'dangerouslySetInnerHTML'
  | 'onClick'
  | 'role'
  | 'tabIndex'
> {
  /**
   * Custom data attributes applied to the item.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Keyboard shortcuts that activate the menu item.
   */
  'aria-keyshortcuts'?: AriaAttributes['aria-keyshortcuts'];
  /**
   * Additional CSS class names applied to the item.
   */
  className?: string;
  /**
   * Test ID applied to the item.
   */
  'data-testid'?: string;
  /**
   * Supporting text shown below the label.
   */
  description?: ReactNode;
  /**
   * Trailing content.
   */
  endContent?: ReactNode;
  /**
   * Whether activating the item closes the menu. Set to `false` for items
   * users flip repeatedly, such as toggles, so the menu stays open with focus
   * on the item.
   * @default true, or false when `selectionMode` is `'checkbox'`
   */
  hasCloseOnSelect?: boolean;
  /**
   * Icon rendered before the label. Ignored when `startContent` is set.
   */
  icon?: IconComponent;
  /**
   * Whether the item is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether a checkable item is checked. Only applies with `selectionMode`.
   * @default false
   */
  isSelected?: boolean;
  /**
   * Item label.
   */
  label: string;
  /**
   * Called when the item is selected.
   */
  onClick?: () => void;
  /**
   * Ref forwarded to the item button.
   */
  ref?: Ref<HTMLButtonElement>;
  /**
   * Makes the item checkable. It renders as `menuitemcheckbox` or
   * `menuitemradio` with `aria-checked`, and shows a leading check (checkbox)
   * or dot (radio) when `isSelected`. Bound each radio set with dividers or a
   * section so assistive tech knows which options belong together.
   */
  selectionMode?: DropdownMenuItemSelectionMode;
  /**
   * Leading visual content, such as an `Avatar`, rendered before the label in
   * place of `icon` (when both are set, `startContent` wins). It is decorative:
   * hidden from assistive tech and from typeahead, so the item's accessible
   * name stays `label`. Keep it non-interactive. A checkable item still shows
   * its selection indicator before it. An `xsmall` (24px) `Avatar` fits every
   * menu size without growing the row.
   */
  startContent?: ReactNode;
  /**
   * Inline styles applied to the item.
   */
  style?: CSSProperties;
  /**
   * Tooltip content shown when the item is hovered or focused.
   */
  tooltip?: ReactNode;
}

/**
 * Action item inside a `DropdownMenu`.
 */
export function DropdownMenuItem({
  className,
  'data-testid': dataTestId,
  description,
  endContent,
  hasCloseOnSelect,
  icon,
  isDisabled = false,
  isSelected = false,
  label,
  onClick,
  ref,
  selectionMode,
  startContent,
  style,
  tooltip,
  ...htmlProps
}: DropdownMenuItemProps): React.JSX.Element {
  const context = useDropdownMenuContext();
  const menuSize = context?.menuSize ?? 'md';
  const classes = dropdownMenuItemRecipe({size: menuSize});
  const hasTooltip = isNonEmptyReactNode(tooltip);
  // Checkbox items stay open so several can be flipped in one visit; a radio
  // choice, like an action, is done once picked.
  const shouldCloseOnSelect = hasCloseOnSelect ?? selectionMode !== 'checkbox';
  const isCheckable = selectionMode != null;

  const indicator = isCheckable ? (
    <span aria-hidden={true} className={classes.indicator}>
      {isSelected ? (
        selectionMode === 'checkbox' ? (
          <Icon color="accent" icon={Check} size="sm" />
        ) : (
          <span className={classes.radioDot} />
        )
      ) : null}
    </span>
  ) : null;
  const leadingNode = isNonEmptyReactNode(startContent) ? (
    <span aria-hidden={true} className={classes.startContent}>
      {startContent}
    </span>
  ) : icon != null ? (
    <span className={classes.icon}>
      <Icon color="secondary" icon={icon} size="sm" />
    </span>
  ) : null;

  const item = (
    <button
      {...htmlProps}
      aria-checked={isCheckable ? isSelected : undefined}
      aria-disabled={isDisabled || undefined}
      className={cx(classes.root, className)}
      data-testid={dataTestId}
      data-typeahead-label={label}
      onClick={event => {
        if (isDisabled) {
          event.preventDefault();
          return;
        }
        onClick?.();
        if (shouldCloseOnSelect) {
          context?.closeMenu();
        }
      }}
      ref={ref}
      role={selectionMode == null ? 'menuitem' : ROLES[selectionMode]}
      style={style}
      tabIndex={isDisabled ? -1 : undefined}
      type="button">
      <Item
        as="span"
        description={description}
        endContent={endContent}
        label={label}
        startContent={
          indicator != null && leadingNode != null ? (
            <span className={classes.start}>
              {indicator}
              {leadingNode}
            </span>
          ) : (
            (indicator ?? leadingNode)
          )
        }
      />
    </button>
  );

  if (hasTooltip) {
    return (
      <Tooltip content={tooltip} placement="end">
        {item}
      </Tooltip>
    );
  }

  return item;
}

DropdownMenuItem.displayName = 'DropdownMenuItem';
