'use client';

import type {ReactNode, RefCallback} from 'react';
import {useTooltip} from 'components/Tooltip/useTooltip';

export interface UseDisabledReasonTooltipOptions {
  /**
   * Explanation of why the control is disabled. An empty string is absent.
   */
  disabledReason: string | undefined;
  /**
   * Whether the control is disabled. The reason only applies while it is.
   */
  isDisabled: boolean;
}

export interface UseDisabledReasonTooltipResult {
  /**
   * ID of the tooltip holding the reason, to merge into the control's
   * `aria-describedby`; `undefined` when no reason applies.
   */
  describedBy: string | undefined;
  /**
   * Whether a reason applies. The control should then stay focusable and use
   * `aria-disabled` rather than the native `disabled` attribute, so keyboard
   * and screen-reader users can reach the explanation.
   */
  hasDisabledReason: boolean;
  /**
   * Attach to the element the tooltip anchors to and listens on. Focus is
   * observed with `focusin`, so a wrapper around the focusable control works.
   */
  ref: RefCallback<HTMLElement>;
  /**
   * The tooltip layer; render it alongside the control.
   */
  tooltip: ReactNode;
}

/**
 * Shows a disabled control's reason in a tooltip on hover and keyboard focus,
 * and exposes it as the control's accessible description.
 */
export function useDisabledReasonTooltip({
  disabledReason,
  isDisabled,
}: UseDisabledReasonTooltipOptions): UseDisabledReasonTooltipResult {
  const hasDisabledReason =
    isDisabled && disabledReason != null && disabledReason !== '';
  const tooltip = useTooltip({
    // The ref usually lands on a non-focusable wrapper, whose `focusin` still
    // reports focus on the control inside it.
    focusTrigger: 'always',
    isEnabled: hasDisabledReason,
  });

  return {
    describedBy: hasDisabledReason ? tooltip.describedBy : undefined,
    hasDisabledReason,
    ref: tooltip.ref,
    tooltip: hasDisabledReason ? tooltip.renderTooltip(disabledReason) : null,
  };
}
