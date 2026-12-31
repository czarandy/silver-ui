'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  type CSSProperties,
  type ReactNode,
  type RefCallback,
} from 'react';
import {layerPlacementGapRecipe} from 'internal/layerPlacementGap.recipe';
import {
  useHoverLayer,
  type HoverLayerFocusTrigger,
} from 'internal/useHoverLayer';
import type {
  ContextRenderProps,
  LayerAlignment,
  LayerPlacement,
} from 'internal/useLayer';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export type TooltipFocusTrigger = HoverLayerFocusTrigger;

export interface UseTooltipOptions {
  alignment?: LayerAlignment;
  delay?: number;
  focusTrigger?: TooltipFocusTrigger;
  hideDelay?: number;
  isEnabled?: boolean;
  isHiddenOnPress?: boolean;
  onHide?: () => void;
  onShow?: () => void;
  placement?: LayerPlacement;
}

export interface TooltipRenderProps extends ContextRenderProps {
  contentStyle?: CSSProperties;
}

export interface UseTooltipReturn {
  /**
   * ID of the anchor element, used for CSS anchor positioning.
   */
  anchorId: string;
  /**
   * ID of the tooltip element. Pass to `aria-describedby` on the trigger.
   */
  describedBy: string;
  /**
   * Attaches hover/focus/keyboard listeners only.
   * Use when another element handles positioning (e.g., a wrapper provides the anchor).
   */
  interactionRef: RefCallback<HTMLElement>;
  /**
   * Attaches CSS anchor positioning only.
   * Use when another element handles interaction listeners.
   */
  positionRef: RefCallback<HTMLElement>;
  /**
   * Combined ref that attaches both positioning and interaction.
   * Use this for the common case where one element is both the anchor and trigger.
   * Do not combine with `interactionRef` or `positionRef` — use one or the other.
   */
  ref: RefCallback<HTMLElement>;
  /**
   * Renders the tooltip content into the layer. Pass `contentStyle` in the
   * second argument to style the content area, for example
   * `renderTooltip(content, {contentStyle: {maxWidth: 480}})`.
   */
  renderTooltip: (children: ReactNode, props?: TooltipRenderProps) => ReactNode;
}

const styles = {
  tooltipContainer: css({
    bg: 'fg',
    color: 'bg',
    borderRadius: 'md',
    fontFamily: 'body',
    fontSize: 'sm',
    fontWeight: 'normal',
    lineHeight: 'normal',
    boxShadow: 'md',
    '--silver-text-color': 'currentColor',
    '--silver-text-color-muted':
      'color-mix(in srgb, currentColor 70%, transparent)',
  }),
  tooltipContent: css({
    px: '2',
    py: '1',
    maxW: 'xs',
    wordBreak: 'break-word',
  }),
} as const;

export function useTooltip(options: UseTooltipOptions = {}): UseTooltipReturn {
  const {
    placement = 'above',
    alignment = 'center',
    delay = 200,
    // Long enough to cross the gap between the trigger and the tooltip.
    hideDelay = 100,
    focusTrigger = 'auto',
    isEnabled = true,
    isHiddenOnPress = true,
    onShow,
    onHide,
  } = options;

  const hoverLayer = useHoverLayer({
    delay,
    focusTrigger,
    hideDelay,
    isEnabled,
    isHiddenOnPress,
    // Tooltip content is an `aria-describedby` target: screen readers read the
    // description from the closed layer without ever opening it, so the
    // content must stay mounted (never lazy).
    isLazy: false,
    onFocusIn: event => {
      const target = event.target as HTMLElement;
      return target.matches(':focus-visible');
    },
    onHide,
    onShow,
  });

  const {clearTimeouts, interactionRef, layer, ref, scheduleHide} = hoverLayer;

  useEffect(() => {
    if (!layer.isOpen) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        layer.hide();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [layer, layer.isOpen]);

  const renderTooltip = useCallback(
    (children: ReactNode, props?: TooltipRenderProps): ReactNode => {
      const renderPlacement = props?.placement ?? placement;
      return layer.render(
        // Hovering the tooltip itself keeps it open (WCAG 1.4.13). React fires
        // `onMouseEnter` before the trigger's native `mouseleave`, which would
        // then schedule the hide anyway; `mouseover` comes after it.
        // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions
        <div
          className={styles.tooltipContent}
          onMouseLeave={scheduleHide}
          // eslint-disable-next-line jsx-a11y-x/mouse-events-have-key-events -- the tooltip is not focusable; focus on the trigger keeps it open
          onMouseOver={clearTimeouts}
          style={props?.contentStyle}>
          {children}
        </div>,
        {
          placement: renderPlacement,
          alignment: props?.alignment ?? alignment,
          className: cx(
            styles.tooltipContainer,
            layerPlacementGapRecipe({placement: renderPlacement}),
            props?.className,
          ),
          role: 'tooltip',
          style: props?.style,
        },
      );
    },
    [alignment, clearTimeouts, layer, placement, scheduleHide],
  );

  return useMemo(
    () => ({
      ref,
      positionRef: layer.ref,
      interactionRef,
      anchorId: layer.anchorId,
      describedBy: layer.id,
      renderTooltip,
    }),
    [ref, layer.ref, interactionRef, layer.anchorId, layer.id, renderTooltip],
  );
}
