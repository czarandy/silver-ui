'use client';

import {
  use,
  useCallback,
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
  SplitterHasHandleContext,
  type SplitterContextValue,
  type SplitterSize,
} from 'components/Splitter/SplitterContext';
import {measurePanes, startResize} from 'components/Splitter/resizePanes';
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
   * percentages stay a percentage.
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

/**
 * Draggable separator that resizes the panes on either side of it.
 */
function SplitterHandle({
  label,
  splitter,
}: {
  label: string | undefined;
  splitter: SplitterContextValue;
}): React.JSX.Element {
  const {orientation} = splitter;
  const isHorizontal = orientation === 'horizontal';
  const handleRef = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<{
    max: number;
    min: number;
    now: number;
  } | null>(null);

  useEffect(() => {
    const handle = handleRef.current;
    const before = handle?.previousElementSibling;
    const after = handle?.nextElementSibling;
    if (
      handle == null ||
      before == null ||
      after == null ||
      typeof ResizeObserver === 'undefined'
    ) {
      return;
    }
    const update = () => {
      const measurement = measurePanes(handle, splitter);
      if (measurement == null) {
        setValues(null);
        return;
      }
      const {index, maxDelta, measured, minDelta, total} = measurement;
      const {pixels} = measured[index];
      const toPercent = (value: number) => Math.round((value / total) * 100);
      setValues({
        max: toPercent(pixels + maxDelta),
        min: toPercent(pixels + minDelta),
        now: toPercent(pixels),
      });
    };
    observeResize(before, update);
    observeResize(after, update);
    return () => {
      unobserveResize(before, update);
      unobserveResize(after, update);
    };
  }, [splitter]);

  const handleProps = useResizeHandle({
    axis: isHorizontal ? 'x' : 'y',
    onResizeStart: useCallback(
      (handle: HTMLElement) => startResize(handle, splitter),
      [splitter],
    ),
  });

  /* eslint-disable jsx-a11y-x/no-noninteractive-tabindex -- ARIA separator uses the window splitter keyboard pattern. */
  return (
    <div
      {...handleProps}
      aria-label={isNonEmptyReactNode(label) ? `Resize ${label}` : 'Resize'}
      aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
      aria-valuemax={values?.max}
      aria-valuemin={values?.min}
      aria-valuenow={values?.now}
      className={splitterRecipe({orientation}).handle}
      ref={handleRef}
      role="separator"
      tabIndex={0}
    />
  );
  /* eslint-enable jsx-a11y-x/no-noninteractive-tabindex */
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
  const hasHandle = use(SplitterHasHandleContext);
  const [internalSize, setInternalSize] = useState(defaultSize);
  const size = controlledSize ?? internalSize;

  const paneRef = useRef<HTMLDivElement>(null);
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

  const isFlexible = size === undefined;
  const min = toPixelSize(minSize);
  const max = toPixelSize(maxSize);

  return (
    <>
      <div
        className={cx(splitterRecipe({isFlexible}).pane, className)}
        data-flexible={isFlexible ? '' : undefined}
        data-testid={dataTestId}
        ref={mergedRef}
        style={{
          flexBasis: toPixelSize(size),
          ...(orientation === 'horizontal'
            ? {maxWidth: max, minWidth: min}
            : {maxHeight: max, minHeight: min}),
          ...style,
        }}>
        {children}
      </div>
      {hasHandle ? <SplitterHandle label={label} splitter={splitter} /> : null}
    </>
  );
}

SplitterPane.displayName = 'SplitterPane';
