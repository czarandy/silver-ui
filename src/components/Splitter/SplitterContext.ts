'use client';

import {createContext} from 'react';

/**
 * Size along the splitter's axis: a number of pixels, or a percentage of the
 * splitter such as `'30%'`.
 */
export type SplitterSize = number | `${number}%`;

export type SplitterOrientation = 'horizontal' | 'vertical';

/**
 * What a handle needs to know about the panes it resizes.
 */
export interface SplitterPaneState {
  maxSize: SplitterSize | undefined;
  minSize: SplitterSize | undefined;
  setSize: (size: SplitterSize) => void;
  size: SplitterSize | undefined;
}

export interface SplitterContextValue {
  orientation: SplitterOrientation;
  panes: Map<Element, {readonly current: SplitterPaneState}>;
}

export const SplitterContext = createContext<SplitterContextValue | null>(null);
SplitterContext.displayName = 'SplitterContext';

/**
 * Whether a pane is followed by another one, and so renders a handle.
 */
export const SplitterHasHandleContext = createContext(false);
SplitterHasHandleContext.displayName = 'SplitterHasHandleContext';
