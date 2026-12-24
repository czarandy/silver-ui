'use client';

import type {UsePopoverReturn} from 'components/Popover/usePopover';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';

/**
 * Keeps a popover in step with a controlled `isOpen` prop. Does nothing while
 * `isOpen` is `undefined`.
 */
export function useControlledPopover(
  {hide, isOpen: isPopoverOpen, show}: UsePopoverReturn,
  isOpen: boolean | undefined,
): void {
  useIsomorphicLayoutEffect(() => {
    if (isOpen === true && !isPopoverOpen) {
      show();
    } else if (isOpen === false) {
      // Also cancels a show that is still waiting for its anchor.
      hide();
    }
  }, [hide, isOpen, isPopoverOpen, show]);
}
