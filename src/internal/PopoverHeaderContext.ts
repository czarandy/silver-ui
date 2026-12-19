'use client';
import {createContext, createElement, use, type ReactNode} from 'react';

// undefined inherits normal Dialog/Drawer handling. null marks a nested
// region that must not claim a popover's title or close action.
export const PopoverHeaderContext = createContext<
  | {
      titleId: string;
      hasCloseButton: boolean;
    }
  | null
  | undefined
>(undefined);
PopoverHeaderContext.displayName = 'PopoverHeaderContext';

// Keep the context read in a client component so Card can render on the server.
export function PopoverHeaderBoundary({
  children,
  isDialog = false,
}: {
  children: ReactNode;
  isDialog?: boolean;
}): ReactNode {
  const header = use(PopoverHeaderContext);
  if (isDialog) {
    return createElement(PopoverHeaderContext, {value: undefined}, children);
  }
  return header == null
    ? children
    : createElement(PopoverHeaderContext, {value: null}, children);
}
