'use client';

import type {ComponentPropsWithRef, ElementType} from 'react';
import {
  layoutContentRecipe,
  layoutRegionRecipe,
} from 'components/Layout/Layout.recipe';
import {useLayoutRegions} from 'components/Layout/LayoutContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import type {SpacingToken} from 'internal/spacingTokens';
import {cx} from 'utils/cx';

/**
 * Scrollable main content area within a Layout. Fills the remaining space
 * between panels and stretches to fill the available height.
 */
export interface LayoutContentProps extends ComponentPropsWithRef<'div'> {
  /**
   * HTML element to render. Default is `div`.
   */
  as?: ElementType;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Whether the content area scrolls when it overflows.
   */
  isScrollable?: boolean;
  /**
   * Accessible label. Automatically sets role="region" when provided and `as`
   * is the default `div`. With any other `as`, pass `role` if the element has
   * none of its own.
   * Takes precedence over `aria-label` when both are provided; `aria-label`
   * alone works as an alias.
   */
  label?: string;
  /**
   * Inner padding.
   */
  padding?: SpacingToken;
}

/**
 * Scrollable main content area within a Layout. Fills the remaining space
 * between panels and stretches to fill the available height.
 */
export function LayoutContent({
  as: Element = 'div',
  children,
  className,
  'data-testid': dataTestId,
  isScrollable = true,
  label,
  'aria-label': ariaLabelProp,
  padding = 4,
  ref,
  role,
  style,
  ...rest
}: LayoutContentProps): React.JSX.Element {
  const regions = useLayoutRegions();
  // A divider gives each region its own edge to pad against. Without one the
  // regions read as a single surface, so the content lets the neighbouring
  // header's or footer's padding do the spacing instead of adding its own.
  const collapseAgainst =
    regions != null && !regions.hasDividers ? regions : null;

  // An empty label names nothing, so it doesn't make a region.
  const ariaLabel = isNonEmptyReactNode(label)
    ? label
    : isNonEmptyReactNode(ariaLabelProp)
      ? ariaLabelProp
      : undefined;

  // Other elements, such as `main`, bring a role that "region" would override.
  const defaultRole =
    Element === 'div' && ariaLabel != null ? 'region' : undefined;

  return (
    <Element
      {...rest}
      aria-label={ariaLabel}
      className={cx(
        layoutContentRecipe({
          hasCollapsedBlockEnd: collapseAgainst?.hasFooter ?? false,
          hasCollapsedBlockStart: collapseAgainst?.hasHeader ?? false,
          isScrollable,
        }),
        layoutRegionRecipe({padding}),
        className,
      )}
      data-testid={dataTestId}
      ref={ref}
      role={role ?? defaultRole}
      style={style}>
      {children}
    </Element>
  );
}

LayoutContent.displayName = 'LayoutContent';
