'use client';

import type {ComponentPropsWithRef} from 'react';
import {
  layoutPanelRecipe,
  layoutRegionRecipe,
} from 'components/Layout/Layout.recipe';
import {useLayoutArea, useLayoutRegions} from 'components/Layout/LayoutContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import type {SpacingToken} from 'internal/spacingTokens';
import {toPixelSize, type SizeValue} from 'internal/toPixelSize';
import {cx} from 'utils/cx';

/**
 * Side panel region within a Layout. Placed in the start or end slot,
 * with optional dividers and scrolling.
 */
export interface LayoutPanelProps extends ComponentPropsWithRef<'div'> {
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Whether the panel scrolls when it overflows.
   */
  isScrollable?: boolean;
  /**
   * Accessible label. Automatically sets role="region" when provided.
   * Takes precedence over `aria-label` when both are provided; `aria-label`
   * alone works as an alias.
   */
  label?: string;
  /**
   * Inner padding.
   */
  padding?: SpacingToken;
  /**
   * Fixed width for the panel. Numbers are pixels, strings are used as-is.
   */
  width?: SizeValue;
}

/**
 * Side panel region within a Layout. Placed in the start or end slot,
 * with optional dividers and scrolling.
 */
export function LayoutPanel({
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
  width,
  ...rest
}: LayoutPanelProps): React.JSX.Element {
  const area = useLayoutArea();
  const regions = useLayoutRegions();
  const hasDivider = regions?.hasDividers ?? false;
  const divider =
    hasDivider && (area === 'start' || area === 'end') ? area : 'none';

  // An empty label names nothing, so it doesn't make a region.
  const ariaLabel = isNonEmptyReactNode(label)
    ? label
    : isNonEmptyReactNode(ariaLabelProp)
      ? ariaLabelProp
      : undefined;

  return (
    <div
      {...rest}
      aria-label={ariaLabel}
      className={cx(
        layoutPanelRecipe({isScrollable, divider}),
        layoutRegionRecipe({padding}),
        className,
      )}
      data-testid={dataTestId}
      ref={ref}
      role={role ?? (ariaLabel != null ? 'region' : undefined)}
      style={{width: toPixelSize(width), ...style}}>
      {children}
    </div>
  );
}

LayoutPanel.displayName = 'LayoutPanel';
