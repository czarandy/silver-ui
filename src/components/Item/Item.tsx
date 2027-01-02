'use client';

import {
  useCallback,
  useRef,
  type AriaAttributes,
  type CSSProperties,
  type MouseEvent,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
} from 'react';
import {itemRecipe} from 'components/Item/Item.recipe';
import type {LinkComponent as LinkComponentType} from 'components/Link';
import {Text} from 'components/Text';
import {ActionElement} from 'internal/ActionElement';
import {
  isInteractiveTarget,
  isNestedInteractiveTarget,
} from 'internal/interactiveTarget';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {useRel} from 'internal/linkAccessibility';
import type {SpacingToken} from 'internal/spacingTokens';
import {toWidthSize, type WidthValue} from 'internal/toPixelSize';
import {cx} from 'utils/cx';

const SELECTABLE_ROLES = new Set([
  'option',
  'tab',
  'row',
  'gridcell',
  'treeitem',
]);

export type ItemAlign = 'center' | 'start' | 'first-line';
export type ItemElement = 'div' | 'li' | 'span';

export interface ItemProps {
  /**
   * Vertical alignment of the content slots. `'first-line'` centers each slot
   * on the first line of the label; use it for slots smaller than a line of
   * text, such as status dots and icons. `'start'` pins each slot to the top of
   * the row; use it for taller slots, such as avatars and images.
   * `'first-line'` assumes the label starts with text in the default size.
   * @default 'center'
   */
  align?: ItemAlign;
  /**
   * ARIA current indicator forwarded to the interactive element.
   */
  'aria-current'?: AriaAttributes['aria-current'];
  /**
   * HTML element used for the root.
   * @default 'div'
   */
  as?: ItemElement;
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Supporting text shown below the label.
   */
  description?: ReactNode;
  /**
   * Maximum number of description lines before truncation.
   */
  descriptionLines?: number;
  /**
   * Content rendered after the label and description.
   * Position controlled by `endContentPosition`.
   */
  endContent?: ReactNode;
  /**
   * Where to place `endContent` within the item.
   * `'end'` pushes it to the trailing edge; `'inline'` keeps it next to the label.
   * @default 'end'
   */
  endContentPosition?: 'end' | 'inline';
  /**
   * Whether end content moves below the label and description, at the trailing
   * edge, when the item is too narrow to show it beside them. Without it, end
   * content never shrinks and squeezes the text instead.
   * @default false
   */
  hasWrappingEndContent?: boolean;
  /**
   * Link URL. When set, the content area renders as a link.
   */
  href?: string;
  /**
   * Whether the item is disabled. Its action stays focusable with
   * `aria-disabled`, and a disabled link renders as a button. Controls in
   * `endContent`, `leadingContent`, and `trailingContent` stay operable; disable
   * them individually if needed.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the item should show highlighted styling.
   * @default false
   */
  isHighlighted?: boolean;
  /**
   * Whether the item is selected.
   * @default false
   */
  isSelected?: boolean;
  /**
   * Primary item label.
   */
  label: ReactNode;
  /**
   * Maximum number of label lines before truncation.
   */
  labelLines?: number;
  /**
   * Content rendered outside the interactive area, before it.
   */
  leadingContent?: ReactNode;
  /**
   * Custom link component used when href is set.
   */
  linkComponent?: LinkComponentType;
  /**
   * Click handler. When set without href, the content area renders as a
   * button. When set with href, also fires on link clicks.
   */
  onClick?: MouseEventHandler<HTMLElement>;
  /**
   * Inner padding step.
   * @default 2
   */
  padding?: SpacingToken;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLElement>;
  /**
   * Link relationship. `noopener noreferrer` are added for `_blank` targets.
   */
  rel?: string;
  /**
   * ARIA role applied to the root element. When set, click handling is attached
   * to the root so parent composite widgets can own keyboard behavior.
   */
  role?: string;
  /**
   * Leading visual content, such as an icon, avatar, or image.
   */
  startContent?: ReactNode;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
  /**
   * Link target.
   */
  target?: string;
  /**
   * Content rendered outside the interactive area, after it.
   */
  trailingContent?: ReactNode;
  /**
   * Width of the root element. Numbers are pixels, strings are used as-is,
   * `'full'` fills the container.
   * @default 'full'
   */
  width?: WidthValue;
}

function getMaxLines(
  explicitLines: number | undefined,
  content: ReactNode,
): number {
  if (explicitLines != null) {
    return explicitLines;
  }

  return typeof content === 'string' ? 1 : 0;
}

/**
 * Shared start content, label, description, and end content row primitive.
 */
export function Item({
  align = 'center',
  'aria-current': ariaCurrent,
  as: Component = 'div',
  className,
  'data-testid': dataTestId,
  description,
  descriptionLines,
  endContent,
  endContentPosition = 'end',
  hasWrappingEndContent = false,
  href,
  isDisabled = false,
  isHighlighted = false,
  isSelected = false,
  label,
  labelLines,
  leadingContent,
  linkComponent,
  onClick,
  padding = 2,
  ref,
  rel,
  role,
  startContent,
  style,
  target,
  trailingContent,
  width = 'full',
}: ItemProps): React.JSX.Element {
  const linkRel = useRel({target, rel});
  const isInteractive = href != null || onClick != null;
  const hasParentRole = role != null;
  // The item renders its own interactive control (link/button) only when it is
  // interactive and no parent widget owns the role. Otherwise it renders a
  // plain content wrapper and any interaction is handled by the parent.
  const ownsInteraction = isInteractive && !hasParentRole;
  // Like Clickable, a disabled link renders as a button: it stays focusable and
  // has no URL to open by middle click or the context menu.
  const isLink = href != null && !isDisabled;
  // Tracks the inner interactive control (button/link) so the row handler can
  // tell, precisely, when a click already fired on our own element.
  const interactiveRef = useRef<HTMLElement | null>(null);
  const setInteractiveRef = useCallback((node: HTMLElement | null) => {
    interactiveRef.current = node;
  }, []);
  const hasEndContent =
    isNonEmptyReactNode(endContent) && endContentPosition !== 'inline';
  // When the item owns its interactive element, the end content renders as a
  // sibling of it rather than a child: consumer controls there must stay valid
  // HTML and keep owning their own clicks.
  const hasHoistedEndContent = ownsInteraction && hasEndContent;
  const classes = itemRecipe({
    padding,
    align,
    isInteractive,
    isHighlighted,
    isSelected,
    isDisabled,
    hasWrappingEndContent,
  });

  // Consumer `style` still wins, matching the layout primitives.
  const rootStyle: CSSProperties = {width: toWidthSize(width), ...style};

  const inlineEndContent =
    isNonEmptyReactNode(endContent) && endContentPosition === 'inline' ? (
      <span className={classes.endContentInline}>{endContent}</span>
    ) : null;

  const labelText = (
    <Text
      as="span"
      className={classes.text}
      maxLines={getMaxLines(labelLines, label)}
      type="body">
      {label}
    </Text>
  );

  const labelAndDescription = (
    <>
      {inlineEndContent != null ? (
        <span className={classes.labelRow}>
          {labelText}
          {inlineEndContent}
        </span>
      ) : (
        labelText
      )}
      {isNonEmptyReactNode(description) ? (
        <Text
          as="span"
          className={classes.text}
          maxLines={getMaxLines(descriptionLines, description)}
          type="supporting">
          {description}
        </Text>
      ) : null}
    </>
  );

  const handleContainerClick = (event: MouseEvent<HTMLElement>) => {
    if (isDisabled) {
      return;
    }

    const targetElement = event.target as HTMLElement;
    // Our own interactive control already fired its onClick; don't double-fire.
    if (interactiveRef.current?.contains(targetElement)) {
      return;
    }
    // A consumer-provided interactive control in a slot owns its own click, so
    // the row action should not also fire.
    if (isInteractiveTarget(targetElement)) {
      return;
    }

    onClick?.(event);
  };

  const handleActionClick = (event: MouseEvent<HTMLElement>) => {
    if (isDisabled) {
      return;
    }

    // A control inside a slot owns its own click — including one whose surface
    // portals elsewhere but still bubbles React events back through us — so the
    // row action must not also fire.
    if (isNestedInteractiveTarget(event.target, interactiveRef.current)) {
      return;
    }

    onClick?.(event);
  };

  const endContentSlot = hasEndContent ? (
    <span className={classes.endContent}>{endContent}</span>
  ) : null;

  const innerSlots = (
    <>
      {isNonEmptyReactNode(startContent) ? (
        <span className={classes.startContent}>{startContent}</span>
      ) : null}
      <span
        className={classes.textContent}
        data-item-action-content={ownsInteraction || undefined}>
        {labelAndDescription}
      </span>
      {hasHoistedEndContent ? null : endContentSlot}
    </>
  );

  const content = !ownsInteraction ? (
    <span className={classes.content}>{innerSlots}</span>
  ) : (
    <ActionElement
      aria-current={ariaCurrent ?? undefined}
      aria-disabled={isDisabled || undefined}
      as={isLink ? linkComponent : undefined}
      className={classes.interactiveContent}
      href={isLink ? href : undefined}
      isLink={isLink}
      onClick={handleActionClick}
      ref={setInteractiveRef}
      rel={isLink ? linkRel : undefined}
      target={isLink ? target : undefined}>
      {innerSlots}
    </ActionElement>
  );

  return (
    <Component
      // aria-disabled also covers focusable descendants, so without a role it
      // would announce operable slot controls as disabled.
      aria-disabled={(hasParentRole && isDisabled) || undefined}
      aria-selected={
        isSelected && role != null && SELECTABLE_ROLES.has(role)
          ? true
          : undefined
      }
      className={cx(classes.root, className)}
      data-item-root=""
      data-testid={dataTestId}
      onClick={
        hasParentRole
          ? onClick
          : ownsInteraction
            ? handleContainerClick
            : undefined
      }
      ref={ref as Ref<never>}
      role={role}
      style={rootStyle}>
      {/* Wrapped only when needed: list markers align themselves to the label's
      baseline, which works only as direct children of the root. */}
      {align === 'first-line' && isNonEmptyReactNode(leadingContent) ? (
        <span className={classes.leadingContent}>{leadingContent}</span>
      ) : (
        leadingContent
      )}
      {content}
      {hasHoistedEndContent ? endContentSlot : null}
      {isNonEmptyReactNode(trailingContent) ? (
        <span className={classes.trailingContent}>{trailingContent}</span>
      ) : null}
    </Component>
  );
}

Item.displayName = 'Item';
