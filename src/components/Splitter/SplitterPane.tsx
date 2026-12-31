'use client';

import {
  use,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {splitterRecipe} from 'components/Splitter/Splitter.recipe';
import {
  SplitterContext,
  type SplitterSize,
} from 'components/Splitter/SplitterContext';
import {
  getHandlePosition,
  startResize,
  type HandlePosition,
} from 'components/Splitter/resizePanes';
import useMergeRefs from 'hooks/useMergeRefs';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {observeResize, unobserveResize} from 'internal/sharedResizeObserver';
import {toPixelSize} from 'internal/toPixelSize';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import useLatest from 'internal/useLatest';
import useResizeHandle from 'internal/useResizeHandle';
import {cx} from 'utils/cx';

export type {SplitterSize} from 'components/Splitter/SplitterContext';

/**
 * One resizable region of a `Splitter`.
 */
export interface SplitterPaneProps {
  /**
   * Pane content. Scrolls when it overflows.
   */
  children?: ReactNode;
  /**
   * Additional CSS class names applied to the pane element.
   */
  className?: string;
  /**
   * Test ID applied to the pane element.
   */
  'data-testid'?: string;
  /**
   * Initial size when uncontrolled. Numbers are pixels, percentages are of
   * the splitter. Panes without a size share the space the others leave.
   */
  defaultSize?: SplitterSize;
  /**
   * Names the pane for assistive technology, on the handle that follows it:
   * "Sidebar" gives "Resize Sidebar". Unused on the last pane.
   */
  label?: string;
  /**
   * Largest size the pane can be resized to.
   */
  maxSize?: SplitterSize;
  /**
   * Smallest size the pane can be resized to.
   * @default 0
   */
  minSize?: SplitterSize;
  /**
   * Called with the new size as the user resizes the pane, including on every
   * move of a drag. Keeps the unit of the current size: pixels stay a number,
   * percentages stay a percentage. Not called on a pane without a size while it
   * fills the leftover space, so put it on the pane that has one.
   */
  onSizeChange?: (size: SplitterSize) => void;
  /**
   * Ref forwarded to the pane element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Controlled size. Pair with `onSizeChange`.
   */
  size?: SplitterSize;
  /**
   * Inline styles applied to the pane element.
   */
  style?: CSSProperties;
}

export function SplitterPane({
  children,
  className,
  'data-testid': dataTestId,
  defaultSize,
  label,
  maxSize,
  minSize,
  onSizeChange,
  ref,
  size: controlledSize,
  style,
}: SplitterPaneProps): React.JSX.Element {
  const splitter = use(SplitterContext);
  if (splitter == null) {
    throw new Error('SplitterPane must be used within a Splitter.');
  }
  const {orientation, panes} = splitter;
  const [internalSize, setInternalSize] = useState(defaultSize);
  const size = controlledSize ?? internalSize;

  const paneRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<HandlePosition | null>(null);
  const mergedRef = useMergeRefs(paneRef, ref);
  const stateRef = useLatest({
    maxSize,
    minSize,
    setSize: (nextSize: SplitterSize) => {
      if (controlledSize === undefined) {
        setInternalSize(nextSize);
      }
      onSizeChange?.(nextSize);
    },
    size,
    updateHandle: () => {
      const handle = handleRef.current;
      setPosition(handle == null ? null : getHandlePosition(handle, splitter));
    },
  });

  useIsomorphicLayoutEffect(() => {
    const element = paneRef.current;
    if (element == null) {
      return;
    }
    panes.set(element, stateRef);
    return () => {
      panes.delete(element);
    };
  }, [panes, stateRef]);

  // Resizing any pane, or changing its limits, can move the range of the other
  // handles. Observing also reports the initial size.
  useEffect(() => {
    const element = paneRef.current;
    if (element == null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const updateHandles = () => {
      panes.forEach(pane => {
        pane.current.updateHandle();
      });
    };
    observeResize(element, updateHandles);
    return () => {
      unobserveResize(element, updateHandles);
    };
  }, [maxSize, minSize, orientation, panes]);

  const isHorizontal = orientation === 'horizontal';
  const handleProps = useResizeHandle({
    axis: isHorizontal ? 'x' : 'y',
    onResizeStart: handle => startResize(handle, splitter),
  });

  const classes = splitterRecipe({orientation});
  const min = toPixelSize(minSize);
  const max = toPixelSize(maxSize);

  return (
    <>
      <div
        className={cx(classes.pane, className)}
        data-flexible={size === undefined ? '' : undefined}
        data-testid={dataTestId}
        ref={mergedRef}
        style={{
          flexBasis: toPixelSize(size),
          ...(isHorizontal
            ? {maxWidth: max, minWidth: min}
            : {maxHeight: max, minHeight: min}),
          ...style,
        }}>
        {children}
      </div>
      {/* eslint-disable jsx-a11y-x/no-noninteractive-tabindex -- ARIA separator uses the window splitter keyboard pattern. */}
      <div
        {...handleProps}
        aria-label={isNonEmptyReactNode(label) ? `Resize ${label}` : 'Resize'}
        aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
        aria-valuemax={position?.max}
        aria-valuemin={position?.min}
        aria-valuenow={position?.now}
        className={classes.handle}
        ref={handleRef}
        role="separator"
        tabIndex={0}
      />
      {/* eslint-enable jsx-a11y-x/no-noninteractive-tabindex */}
    </>
  );
}

SplitterPane.displayName = 'SplitterPane';
