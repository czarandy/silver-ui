'use client';

import {createContext, use, type RefCallback} from 'react';

export interface DialogContextValue {
  hasCloseButton?: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /**
   * Stable ID for the parent surface's title heading. LayoutHeader applies
   * this ID so surfaces can coordinate accessible labeling and initial focus.
   */
  titleId: string;
  /**
   * Reports the mounted heading to surfaces that label themselves from it.
   */
  titleRef?: RefCallback<HTMLHeadingElement>;
}

export const DialogContext = createContext<DialogContextValue | null>(null);
DialogContext.displayName = 'DialogContext';

export function useDialogContext(): DialogContextValue | null {
  return use(DialogContext);
}
