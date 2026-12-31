import type {
  SplitterContextValue,
  SplitterPaneState,
  SplitterSize,
} from 'components/Splitter/SplitterContext';
import type {ResizeSession} from 'internal/useResizeHandle';

function toPixels(size: SplitterSize, total: number): number {
  return typeof size === 'number' ? size : (parseFloat(size) / 100) * total;
}

interface MeasuredPane {
  element: Element;
  max: number;
  min: number;
  pixels: number;
  size: SplitterSize | undefined;
  state: {readonly current: SplitterPaneState};
}

interface PaneMeasurement {
  /**
   * Index in `measured` of the pane before the handle.
   */
  index: number;
  maxDelta: number;
  measured: MeasuredPane[];
  minDelta: number;
  /**
   * Splitter size in pixels, which percentages are of.
   */
  total: number;
}

/**
 * Measures the panes around a handle, and how far it can move before one of
 * its two neighbors hits a limit.
 */
function measurePanes(
  handle: HTMLElement,
  {orientation, panes}: SplitterContextValue,
): PaneMeasurement | null {
  const root = handle.parentElement;
  if (root == null) {
    return null;
  }
  const isHorizontal = orientation === 'horizontal';
  const total = isHorizontal ? root.clientWidth : root.clientHeight;
  // The DOM gives the panes in order; the map is in mount order.
  const measured = Array.from(root.children).flatMap(
    (element): MeasuredPane[] => {
      const state = panes.get(element);
      if (state == null) {
        return [];
      }
      const rect = element.getBoundingClientRect();
      const {maxSize = Infinity, minSize = 0, size} = state.current;
      return [
        {
          element,
          max: toPixels(maxSize, total),
          min: toPixels(minSize, total),
          pixels: isHorizontal ? rect.width : rect.height,
          size,
          state,
        },
      ];
    },
  );
  const index = measured.findIndex(
    pane => pane.element === handle.previousElementSibling,
  );
  if (total === 0 || index < 0 || index === measured.length - 1) {
    return null;
  }
  const before = measured[index];
  const after = measured[index + 1];
  return {
    index,
    maxDelta: Math.max(
      0,
      Math.min(before.max - before.pixels, after.pixels - after.min),
    ),
    measured,
    minDelta: Math.min(
      0,
      Math.max(before.min - before.pixels, after.pixels - after.max),
    ),
    total,
  };
}

/**
 * Where a handle is and how far it can go, as percentages of the splitter.
 */
export interface HandlePosition {
  max: number;
  min: number;
  now: number;
}

export function getHandlePosition(
  handle: HTMLElement,
  splitter: SplitterContextValue,
): HandlePosition | null {
  const measurement = measurePanes(handle, splitter);
  if (measurement == null) {
    return null;
  }
  const {index, maxDelta, measured, minDelta, total} = measurement;
  const {pixels} = measured[index];
  const toPercent = (value: number) => Math.round((value / total) * 100);
  return {
    max: toPercent(pixels + maxDelta),
    min: toPercent(pixels + minDelta),
    now: toPercent(pixels),
  };
}

export function startResize(
  handle: HTMLElement,
  splitter: SplitterContextValue,
): ResizeSession | null {
  const measurement = measurePanes(handle, splitter);
  if (measurement == null) {
    return null;
  }
  const {index, maxDelta, measured, minDelta, total} = measurement;
  // One pane without a size keeps filling the leftover space. Any others get
  // a size, or they would share out the space this resize frees up.
  const fillIndex = measured.map(pane => pane.size).lastIndexOf(undefined);
  let applied = measured.map(pane => pane.size);
  let hasMoved = false;

  const resize = (delta: number) => {
    const clamped = Math.min(Math.max(delta, minDelta), maxDelta);
    // A press that goes nowhere must not replace sizes with measured ones.
    if (clamped === 0 && !hasMoved) {
      return;
    }
    hasMoved = true;
    const next = measured.map(({pixels, size}, paneIndex) => {
      if (paneIndex === fillIndex) {
        return undefined;
      }
      const target =
        paneIndex === index
          ? pixels + clamped
          : paneIndex === index + 1
            ? pixels - clamped
            : pixels;
      if (size !== undefined && Math.abs(toPixels(size, total) - target) < 1) {
        return size;
      }
      return typeof size === 'number'
        ? Math.round(target)
        : (`${Math.round((target / total) * 10000) / 100}%` as const);
    });
    next.forEach((size, paneIndex) => {
      if (size !== undefined && size !== applied[paneIndex]) {
        measured[paneIndex].state.current.setSize(size);
      }
    });
    applied = next;
  };

  return {
    cancel: () => {
      resize(0);
    },
    commit: resize,
    maxDelta,
    minDelta,
    resize,
  };
}
