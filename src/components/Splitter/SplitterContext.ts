'use client';

import {createContext} from 'react';

/**
 * Size along the splitter's axis: a number of pixels, or a percentage of the
 * splitter such as `'30%'`.
 */
export type SplitterSize = number | `${number}%`;

export type SplitterOrientation = 'horizontal' | 'vertical';

/**
 * What the handles need to know about each pane.
 */
export interface SplitterPaneState {
  maxSize: SplitterSize | undefined;
  minSize: SplitterSize | undefined;
  setSize: (size: SplitterSize) => void;
  size: SplitterSize | undefined;
  /**
   * Refreshes the position that the pane's handle reports.
   */
  updateHandle: () => void;
}

export interface SplitterContextValue {
  orientation: SplitterOrientation;
  panes: Map<Element, {readonly current: SplitterPaneState}>;
}

export const SplitterContext = createContext<SplitterContextValue | null>(null);
SplitterContext.displayName = 'SplitterContext';
