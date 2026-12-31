'use client';

import {useMemo, type CSSProperties, type ReactNode, type Ref} from 'react';
import {splitterRecipe} from 'components/Splitter/Splitter.recipe';
import {
  SplitterContext,
  type SplitterContextValue,
  type SplitterOrientation,
} from 'components/Splitter/SplitterContext';
import useConstant from 'hooks/useConstant';
import {cx} from 'utils/cx';

export type {SplitterOrientation} from 'components/Splitter/SplitterContext';

/**
 * Splits its space into panes, with a draggable handle between each. Fills
 * its container, so a vertical splitter needs a container with a height.
 */
export interface SplitterProps {
  /**
   * Two or more `SplitterPane`s, with no elements around or between them.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Direction the panes are laid out in: `horizontal` places them side by
   * side, `vertical` stacks them.
   * @default 'horizontal'
   */
  orientation?: SplitterOrientation;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
}

export function Splitter({
  children,
  className,
  'data-testid': dataTestId,
  orientation = 'horizontal',
  ref,
  style,
}: SplitterProps): React.JSX.Element {
  const panes = useConstant<SplitterContextValue['panes']>(() => new Map());
  const contextValue = useMemo(
    () => ({orientation, panes}),
    [orientation, panes],
  );

  return (
    <SplitterContext value={contextValue}>
      <div
        className={cx(splitterRecipe({orientation}).root, className)}
        data-testid={dataTestId}
        ref={ref}
        style={style}>
        {children}
      </div>
    </SplitterContext>
  );
}

Splitter.displayName = 'Splitter';
