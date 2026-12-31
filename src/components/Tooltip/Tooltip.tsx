'use client';

import type {CSSProperties, ReactNode, Ref} from 'react';
import {
  useTooltip,
  type TooltipFocusTrigger,
} from 'components/Tooltip/useTooltip';
import {HoverLayerTrigger} from 'internal/HoverLayerTrigger';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import type {LayerAlignment, LayerPlacement} from 'internal/useLayer';

export type {TooltipFocusTrigger} from 'components/Tooltip/useTooltip';

export interface TooltipProps {
  /**
   * Cross-axis alignment of the tooltip relative to the anchor.
   * @default 'center'
   */
  alignment?: LayerAlignment;
  /**
   * Element(s) that the tooltip is anchored to.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the wrapper.
   */
  className?: string;
  /**
   * Content rendered inside the tooltip popup.
   */
  content: ReactNode;
  /**
   * Inline styles applied to the tooltip content area. Set `maxWidth` to change
   * how wide the content can grow before it wraps, for example
   * `contentStyle={{maxWidth: 480}}`.
   */
  contentStyle?: CSSProperties;
  /**
   * Test ID applied to the wrapper.
   */
  'data-testid'?: string;
  /**
   * Delay in milliseconds before the tooltip appears.
   * @default 200
   */
  delay?: number;
  /**
   * How focus opens the tooltip. `'auto'` opens it when the trigger itself
   * receives keyboard focus — including a `tabindex="-1"` trigger reached by
   * roving-tabindex navigation, as in a `Toolbar` — or when focus enters a
   * descendant of a tabbable trigger. `'always'` also opens it for focus on
   * any descendant, and `'never'` ignores focus. Only `:focus-visible` focus
   * opens it, so a pointer press never does.
   * @default 'auto'
   */
  focusTrigger?: TooltipFocusTrigger;
  /**
   * Delay in milliseconds before the tooltip hides after the pointer leaves
   * both the trigger and the tooltip, or focus leaves the trigger. It gives the
   * pointer time to cross the gap onto the tooltip, so avoid `0`.
   * @default 100
   */
  hideDelay?: number;
  /**
   * Dashed underline display for tooltip triggers.
   * @default 'auto'
   */
  hoverIndication?: 'always' | 'auto' | 'never';
  /**
   * Whether the tooltip can be shown.
   * @default true
   */
  isEnabled?: boolean;
  /**
   * Whether pressing or clicking the trigger dismisses the tooltip.
   * Set to `false` for triggers that remain engaged while pressed,
   * such as a drag handle.
   * @default true
   */
  isHiddenOnPress?: boolean;
  /**
   * Preferred placement of the tooltip relative to the anchor.
   * @default 'above'
   */
  placement?: LayerPlacement;
  /**
   * Ref forwarded to the wrapper element.
   */
  ref?: Ref<HTMLDivElement | HTMLSpanElement>;
  /**
   * Inline styles applied to the wrapper.
   */
  style?: CSSProperties;
}

/**
 * Displays contextual information in a popup anchored to a trigger element.
 *
 * For attaching a tooltip to an external ref (without wrapping children),
 * use the `useTooltip` hook directly.
 */
export function Tooltip({
  children,
  content,
  contentStyle,
  placement = 'above',
  alignment = 'center',
  delay = 200,
  hideDelay = 100,
  focusTrigger = 'auto',
  isEnabled = true,
  isHiddenOnPress = true,
  hoverIndication = 'auto',
  className,
  'data-testid': dataTestId,
  style,
  ref,
}: TooltipProps): React.JSX.Element {
  const tooltip = useTooltip({
    placement,
    alignment,
    delay,
    hideDelay,
    focusTrigger,
    // Empty content would open an empty bubble.
    isEnabled: isEnabled && isNonEmptyReactNode(content),
    isHiddenOnPress,
  });

  return (
    <HoverLayerTrigger
      className={className}
      data-testid={dataTestId}
      describedBy={tooltip.describedBy}
      hoverIndication={hoverIndication}
      layer={tooltip.renderTooltip(content, {contentStyle})}
      nonTextWrapperElement="div"
      style={style}
      triggerRef={tooltip.ref}
      wrapperRef={ref}>
      {children}
    </HoverLayerTrigger>
  );
}

Tooltip.displayName = 'Tooltip';
