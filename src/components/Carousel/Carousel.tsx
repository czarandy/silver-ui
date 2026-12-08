'use client';

import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {Button} from 'components/Button';
import {carouselRecipe} from 'components/Carousel/Carousel.recipe';
import useAnnounce from 'hooks/useAnnounce';
import useListFocus from 'hooks/useListFocus';
import {LogicalChevronEnd, LogicalChevronStart} from 'internal/LogicalChevron';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {observeResize, unobserveResize} from 'internal/sharedResizeObserver';
import type {SpacingToken} from 'internal/spacingTokens';
import {toWidthSize, type WidthValue} from 'internal/toPixelSize';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import useLatest from 'internal/useLatest';
import {cx} from 'utils/cx';

/**
 * Inline, non-modal row of slides that scrolls horizontally with native
 * scroll snapping, with optional prev/next buttons, pagination dots, and a
 * slide counter.
 */
export interface CarouselProps {
  /**
   * Accessible name for the carousel region, such as "Featured products".
   * Ignored when `aria-labelledby` is set.
   * @default 'Carousel'
   */
  'aria-label'?: string;
  /**
   * ID of a visible heading that names the carousel region.
   */
  'aria-labelledby'?: string;
  /**
   * The slides. Each child is wrapped in its own slide element; `null`,
   * `undefined`, and booleans are skipped.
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
   * Initial slide index for uncontrolled usage.
   * @default 0
   */
  defaultIndex?: number;
  /**
   * Space between slides, on the spacing scale.
   * @default 2
   */
  gap?: SpacingToken;
  /**
   * Whether to show previous/next buttons over the edges of the carousel.
   * Each one hides while there is nothing further in its direction.
   * @default true
   */
  hasButtons?: boolean;
  /**
   * Whether to show a visual "n / total" counter below the slides.
   * @default false
   */
  hasCounter?: boolean;
  /**
   * Whether to fade the slides out at an edge that has more content beyond
   * it. Turn it off for slides whose edges must stay fully opaque.
   * @default true
   */
  hasEdgeFade?: boolean;
  /**
   * Whether the previous/next buttons and arrow keys wrap around from the
   * last slide to the first and back.
   * @default false
   */
  hasLoop?: boolean;
  /**
   * Whether to show a dot per slide below the slides. The dot for the
   * current slide is marked, and pressing a dot goes to its slide.
   * @default false
   */
  hasPagination?: boolean;
  /**
   * Whether scrolling comes to rest with a slide aligned to the start edge.
   * Turn it off for a free-scrolling strip.
   * @default true
   */
  hasSnap?: boolean;
  /**
   * Controlled index of the current slide: the slide aligned to the start
   * edge. Use together with `onIndexChange`.
   */
  index?: number;
  /**
   * Called when the current slide changes, whether from the controls, the
   * keyboard, or the user scrolling or swiping.
   */
  onIndexChange?: (index: number) => void;
  /**
   * Inline padding inside the scroll area, on the spacing scale. Slides
   * snap to the padded edge, so neighbors peek in from both sides.
   */
  padding?: SpacingToken;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Width of every slide. Numbers are pixels, strings are used as-is, and
   * `'full'` makes each slide fill the carousel so one shows at a time.
   * When omitted, slides size to their content.
   */
  slideWidth?: WidthValue;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
}

/**
 * The scroll offsets at which each page comes to rest, measured from the
 * inline-start edge (positive in both LTR and RTL). A page is a slide aligned
 * to the start edge; trailing slides that cannot reach the start edge because
 * the row has run out share the final page, so they get no stop of their own.
 */
interface Geometry {
  hasLayout: boolean;
  maxOffset: number;
  stops: ReadonlyArray<number>;
}

const NO_LAYOUT: Geometry = {hasLayout: false, maxOffset: 0, stops: []};

// Sub-pixel slack for comparing scroll offsets, which browsers round.
const EPSILON = 1;

// Pixels per line for wheel events reported in lines (Firefox's mouse wheel).
const WHEEL_LINE_PX = 40;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function isRtl(element: Element): boolean {
  return getComputedStyle(element).direction === 'rtl';
}

/**
 * Scroll offset from the inline-start edge. RTL `scrollLeft` runs from 0 down
 * to negative values, so its magnitude is the logical offset.
 */
function getOffset(viewport: HTMLElement): number {
  return Math.abs(viewport.scrollLeft);
}

function measure(viewport: HTMLElement): Geometry {
  const viewportWidth = viewport.clientWidth;
  const slides = Array.from(viewport.children);
  // jsdom, `display: none`, and not-yet-laid-out trees have no box to measure.
  if (viewportWidth === 0 || slides.length === 0) {
    return NO_LAYOUT;
  }
  const style = getComputedStyle(viewport);
  const rtl = style.direction === 'rtl';
  const scrollPadding = Number.parseFloat(style.scrollPaddingInlineStart) || 0;
  const maxOffset = Math.max(0, viewport.scrollWidth - viewportWidth);
  const viewportRect = viewport.getBoundingClientRect();
  const offset = getOffset(viewport);
  const stops: number[] = [];
  for (const slide of slides) {
    const slideRect = slide.getBoundingClientRect();
    const fromStart = rtl
      ? viewportRect.right - slideRect.right
      : slideRect.left - viewportRect.left;
    const stop = clamp(fromStart + offset - scrollPadding, 0, maxOffset);
    stops.push(stop);
    if (stop >= maxOffset - EPSILON) {
      break;
    }
  }
  return {hasLayout: true, maxOffset, stops};
}

function nearestStopIndex(stops: ReadonlyArray<number>, offset: number) {
  let nearest = 0;
  for (let index = 1; index < stops.length; index++) {
    if (Math.abs(stops[index] - offset) < Math.abs(stops[nearest] - offset)) {
      nearest = index;
    }
  }
  return nearest;
}

type EdgeFade = 'both' | 'end' | 'none' | 'start';

function getEdgeFade(geometry: Geometry, offset: number): EdgeFade {
  if (!geometry.hasLayout) {
    return 'none';
  }
  const hasStart = offset > EPSILON;
  const hasEnd = offset < geometry.maxOffset - EPSILON;
  return hasStart && hasEnd
    ? 'both'
    : hasStart
      ? 'start'
      : hasEnd
        ? 'end'
        : 'none';
}

/**
 * Inline, non-modal carousel. Slides sit in a native horizontal scroll area
 * with CSS scroll snapping, so touch swipes, trackpads, and Shift + mouse
 * wheel scroll it natively. The current slide is the one aligned to the start
 * edge and can be controlled through `index`/`onIndexChange`.
 *
 * ```tsx
 * <Carousel aria-label="Featured" hasPagination slideWidth="full">
 *   <Image alt="A" src="/a.jpg" />
 *   <Image alt="B" src="/b.jpg" />
 * </Carousel>
 * ```
 */
export function Carousel({
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  children,
  className,
  'data-testid': dataTestId,
  defaultIndex = 0,
  gap = 2,
  hasButtons = true,
  hasCounter = false,
  hasEdgeFade = true,
  hasLoop = false,
  hasPagination = false,
  hasSnap = true,
  index: indexFromProps,
  onIndexChange,
  padding,
  ref,
  slideWidth,
  style,
}: CarouselProps): React.JSX.Element {
  const viewportId = useId();
  const viewportRef = useRef<HTMLDivElement>(null);
  const paginationRef = useRef<HTMLDivElement>(null);
  const prevButtonRef = useRef<HTMLElement>(null);
  const nextButtonRef = useRef<HTMLElement>(null);

  // Children.toArray drops null/undefined/boolean children, so slide
  // numbering matches what actually renders.
  // eslint-disable-next-line @eslint-react/no-children-to-array -- every child is wrapped in its own numbered slide element
  const slides = Children.toArray(children);
  const slideCount = slides.length;

  const [geometry, setGeometry] = useState<Geometry>(NO_LAYOUT);
  const [edgeFade, setEdgeFade] = useState<EdgeFade>('none');
  const geometryRef = useRef<Geometry>(NO_LAYOUT);
  // Without layout (server render, jsdom) every slide counts as a page.
  const pageCount = geometry.hasLayout ? geometry.stops.length : slideCount;
  const lastPage = Math.max(pageCount - 1, 0);

  const [uncontrolledIndex, setUncontrolledIndex] = useState(defaultIndex);
  const isControlled = indexFromProps !== undefined;
  const index = clamp(
    isControlled ? indexFromProps : uncontrolledIndex,
    0,
    lastPage,
  );

  // The page the viewport is showing or smoothly scrolling toward.
  const shownIndexRef = useRef(index);
  // The page a programmatic smooth scroll is heading to. While set, the pages
  // the scroll passes through on the way are not reported as changes.
  const pendingIndexRef = useRef<number | null>(null);
  const hasPositionedRef = useRef(false);

  const {announce, announcer} = useAnnounce();
  const latest = useLatest({
    index,
    isControlled,
    onIndexChange,
  });

  const scrollToPage = useCallback(
    (page: number, behavior?: ScrollBehavior) => {
      const viewport = viewportRef.current;
      const {hasLayout, stops} = geometryRef.current;
      if (viewport == null || !hasLayout) {
        return;
      }
      const stop = stops[clamp(page, 0, stops.length - 1)];
      if (Math.abs(stop - getOffset(viewport)) <= EPSILON) {
        return;
      }
      pendingIndexRef.current = behavior === 'instant' ? null : page;
      // No explicit behavior: the viewport's CSS `scroll-behavior` animates
      // the scroll, and drops to instant under prefers-reduced-motion.
      viewport.scrollTo({
        behavior,
        left: isRtl(viewport) ? -stop : stop,
      });
    },
    [],
  );

  const commitIndex = useCallback(
    (page: number) => {
      shownIndexRef.current = page;
      if (!latest.current.isControlled) {
        setUncontrolledIndex(page);
      }
      if (page !== latest.current.index) {
        latest.current.onIndexChange?.(page);
      }
    },
    [latest],
  );

  // Set by the controls so the next index the carousel shows is announced.
  const shouldAnnounceRef = useRef(false);

  const goTo = useCallback(
    (page: number) => {
      shouldAnnounceRef.current = true;
      scrollToPage(page);
      commitIndex(page);
    },
    [commitIndex, scrollToPage],
  );

  // Focus stays on the control that moved the carousel, so the newly shown
  // slide is announced instead of read. Keyed off the shown index, so a
  // controlled carousel announces where its owner actually put it; scrolling
  // and swiping are not announced.
  const announcedIndexRef = useRef(index);
  useEffect(() => {
    if (announcedIndexRef.current === index) {
      return;
    }
    announcedIndexRef.current = index;
    if (shouldAnnounceRef.current) {
      shouldAnnounceRef.current = false;
      announce(`Slide ${index + 1} of ${slideCount}`);
    }
  }, [announce, index, slideCount]);

  const syncFromScroll = useCallback(() => {
    const viewport = viewportRef.current;
    const current = geometryRef.current;
    if (viewport == null || !current.hasLayout) {
      return;
    }
    const offset = getOffset(viewport);
    setEdgeFade(getEdgeFade(current, offset));
    const observed = nearestStopIndex(current.stops, offset);
    const pending = pendingIndexRef.current;
    if (pending != null) {
      if (observed === pending) {
        pendingIndexRef.current = null;
      }
      return;
    }
    if (observed !== shownIndexRef.current) {
      shouldAnnounceRef.current = false;
      commitIndex(observed);
    }
  }, [commitIndex]);

  const remeasure = useCallback(() => {
    const viewport = viewportRef.current;
    if (viewport == null) {
      return;
    }
    const next = measure(viewport);
    const previous = geometryRef.current;
    geometryRef.current = next;
    if (
      next.hasLayout !== previous.hasLayout ||
      next.maxOffset !== previous.maxOffset ||
      next.stops.length !== previous.stops.length ||
      next.stops.some((stop, page) => stop !== previous.stops[page])
    ) {
      setGeometry(next);
    }
    // The first real measurement moves straight to the initial slide.
    if (next.hasLayout && !hasPositionedRef.current) {
      hasPositionedRef.current = true;
      scrollToPage(shownIndexRef.current, 'instant');
    }
    // eslint-disable-next-line @eslint-react/set-state-in-effect -- the fade is derived from measured scroll geometry
    setEdgeFade(getEdgeFade(next, getOffset(viewport)));
  }, [scrollToPage]);

  // Measure before paint, and again whenever the viewport or a slide resizes
  // (images loading, the container reflowing).
  useIsomorphicLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport == null) {
      return;
    }
    remeasure();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observed = [viewport, ...Array.from(viewport.children)];
    const onResize = () => remeasure();
    for (const element of observed) {
      observeResize(element, onResize);
    }
    return () => {
      for (const element of observed) {
        unobserveResize(element, onResize);
      }
    };
  }, [remeasure, slideCount]);

  // Scroll events track the current slide as the user scrolls or swipes.
  // Direct user input cancels an in-flight programmatic scroll, so the pages
  // the user scrolls through report again right away.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport == null) {
      return;
    }
    const cancelPending = () => {
      pendingIndexRef.current = null;
    };
    const onScrollEnd = () => {
      pendingIndexRef.current = null;
      syncFromScroll();
    };
    viewport.addEventListener('scroll', syncFromScroll, {passive: true});
    viewport.addEventListener('scrollend', onScrollEnd);
    viewport.addEventListener('pointerdown', cancelPending, {passive: true});
    viewport.addEventListener('touchstart', cancelPending, {passive: true});
    viewport.addEventListener('wheel', cancelPending, {passive: true});
    return () => {
      viewport.removeEventListener('scroll', syncFromScroll);
      viewport.removeEventListener('scrollend', onScrollEnd);
      viewport.removeEventListener('pointerdown', cancelPending);
      viewport.removeEventListener('touchstart', cancelPending);
      viewport.removeEventListener('wheel', cancelPending);
    };
  }, [syncFromScroll]);

  const hasMultiplePages = pageCount > 1;

  // Shift + mouse wheel scrolls the row sideways. Browsers do this natively,
  // but under mandatory snapping a small native wheel step can settle back on
  // the slide it started from, while a programmatic scrollBy snaps in the
  // direction it was asked to go. Only a purely vertical delta is taken:
  // trackpads (and macOS, which converts Shift + wheel itself) report deltaX
  // and keep their native scrolling, and a wheel without Shift still scrolls
  // the page. A row that fits gets no listener, so page scrolls over it
  // never wait on script.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport == null || !hasMultiplePages) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      if (
        event.defaultPrevented ||
        !event.shiftKey ||
        event.deltaY === 0 ||
        event.deltaX !== 0
      ) {
        return;
      }
      event.preventDefault();
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? viewport.clientWidth
          : event.deltaMode === WheelEvent.DOM_DELTA_LINE
            ? WHEEL_LINE_PX
            : 1;
      viewport.scrollBy({
        // A snapping row animates to the next slide; a free row follows the
        // wheel directly, as a native wheel scroll does.
        behavior: hasSnap ? undefined : 'instant',
        left: event.deltaY * unit,
      });
    };
    viewport.addEventListener('wheel', onWheel, {passive: false});
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [hasMultiplePages, hasSnap]);

  // A controlled index set from outside scrolls the carousel to it. Index
  // changes the carousel reported itself are already on screen.
  useEffect(() => {
    if (indexFromProps === undefined) {
      return;
    }
    const page = clamp(indexFromProps, 0, lastPage);
    if (page === shownIndexRef.current) {
      return;
    }
    shownIndexRef.current = page;
    scrollToPage(page);
  }, [indexFromProps, lastPage, scrollToPage]);

  const canPrev = hasMultiplePages && (hasLoop || index > 0);
  const canNext = hasMultiplePages && (hasLoop || index < lastPage);

  // The page roughly one view away, and always at least one page on, so a
  // row of small slides pages a viewport at a time while full-width slides
  // step one by one.
  const getStepTarget = (direction: -1 | 1): number => {
    if (hasLoop) {
      if (direction === 1 && index >= lastPage) {
        return 0;
      }
      if (direction === -1 && index <= 0) {
        return lastPage;
      }
    }
    const viewport = viewportRef.current;
    const {hasLayout, stops} = geometryRef.current;
    if (viewport == null || !hasLayout) {
      return clamp(index + direction, 0, lastPage);
    }
    const slide = viewport.children[index] as HTMLElement | undefined;
    const slideSize = slide?.offsetWidth ?? 0;
    const distance = Math.max(viewport.clientWidth - slideSize / 2, slideSize);
    let target = nearestStopIndex(stops, stops[index] + direction * distance);
    if (direction === 1 && target <= index) {
      target = index + 1;
    } else if (direction === -1 && target >= index) {
      target = index - 1;
    }
    return clamp(target, 0, lastPage);
  };

  const step = (direction: -1 | 1) => {
    const target = getStepTarget(direction);
    goTo(target);
    // A button that runs out of slides hides and becomes inert; keep the
    // keyboard user in the carousel rather than dropping focus to the page.
    const isExhausted =
      !hasLoop && (direction === 1 ? target >= lastPage : target <= 0);
    const button = (direction === 1 ? nextButtonRef : prevButtonRef).current;
    const activeElement = button?.ownerDocument.activeElement;
    if (isExhausted && activeElement != null && activeElement === button) {
      viewportRef.current?.focus({preventScroll: true});
    }
  };

  const handleViewportKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys typed inside a slide's own controls are theirs.
    if (event.target !== event.currentTarget || !hasMultiplePages) {
      return;
    }
    const rtl = isRtl(event.currentTarget);
    const wrap = (page: number) =>
      hasLoop ? (page + pageCount) % pageCount : clamp(page, 0, lastPage);
    let target: number;
    switch (event.key) {
      case 'ArrowLeft':
        target = wrap(index + (rtl ? 1 : -1));
        break;
      case 'ArrowRight':
        target = wrap(index + (rtl ? -1 : 1));
        break;
      case 'Home':
        target = 0;
        break;
      case 'End':
        target = lastPage;
        break;
      default:
        return;
    }
    event.preventDefault();
    pendingIndexRef.current = null;
    if (target !== index) {
      goTo(target);
    }
  };

  const {handleKeyDown: handlePaginationKeyDown} = useListFocus({
    getItems: () =>
      Array.from(
        paginationRef.current?.querySelectorAll<HTMLElement>('button') ?? [],
      ),
    isLooping: hasLoop,
    onFocusItem: (_item, page) => goTo(page),
    orientation: 'horizontal',
  });

  const classes = carouselRecipe({
    edgeFade: hasEdgeFade ? edgeFade : 'none',
    gap,
    hasSnap,
    padding,
  });
  const prevNavClasses = carouselRecipe({
    isNavHidden: !canPrev,
    navPosition: 'start',
  });
  const nextNavClasses = carouselRecipe({
    isNavHidden: !canNext,
    navPosition: 'end',
  });
  const slideStyle: CSSProperties | undefined =
    slideWidth === undefined ? undefined : {width: toWidthSize(slideWidth)};
  const hasLabelledBy = isNonEmptyReactNode(ariaLabelledBy);
  const resolvedAriaLabel = hasLabelledBy
    ? undefined
    : isNonEmptyReactNode(ariaLabel)
      ? ariaLabel
      : 'Carousel';
  const hasFooter = (hasPagination && hasMultiplePages) || hasCounter;

  return (
    <section
      aria-label={resolvedAriaLabel}
      aria-labelledby={hasLabelledBy ? ariaLabelledBy : undefined}
      aria-roledescription="carousel"
      className={cx(classes.root, className)}
      data-testid={dataTestId}
      ref={ref}
      style={style}>
      <div className={classes.stage}>
        {/* The scroll area is a tab stop while it overflows, so keyboard
            users can scroll it and step through slides with the arrow
            keys. */}
        {/* eslint-disable jsx-a11y-x/no-noninteractive-element-interactions, jsx-a11y-x/no-noninteractive-tabindex -- a focusable scroll region that takes arrow keys */}
        <div
          aria-label="Slides"
          className={classes.viewport}
          data-carousel-viewport=""
          id={viewportId}
          onKeyDown={handleViewportKeyDown}
          ref={viewportRef}
          role="group"
          tabIndex={hasMultiplePages ? 0 : -1}>
          {/* eslint-enable jsx-a11y-x/no-noninteractive-element-interactions, jsx-a11y-x/no-noninteractive-tabindex */}
          {slides.map((child, slideIndex) => (
            <div
              aria-label={`${slideIndex + 1} of ${slideCount}`}
              aria-roledescription="slide"
              className={classes.slide}
              // Elements keep their Children.toArray keys; strings and
              // numbers are positional by definition.
              // eslint-disable-next-line @eslint-react/no-array-index-key -- fallback only for text/number children
              key={isValidElement(child) ? child.key : slideIndex}
              role="group"
              style={slideStyle}>
              {child}
            </div>
          ))}
        </div>
        {hasButtons ? (
          <>
            <div className={prevNavClasses.nav} inert={!canPrev}>
              <div className={prevNavClasses.navPill}>
                <Button
                  aria-controls={viewportId}
                  icon={LogicalChevronStart}
                  isDisabled={!canPrev}
                  isIconOnly
                  label="Previous slide"
                  onClick={() => step(-1)}
                  ref={prevButtonRef}
                  size="sm"
                  variant="ghost"
                />
              </div>
            </div>
            <div className={nextNavClasses.nav} inert={!canNext}>
              <div className={nextNavClasses.navPill}>
                <Button
                  aria-controls={viewportId}
                  icon={LogicalChevronEnd}
                  isDisabled={!canNext}
                  isIconOnly
                  label="Next slide"
                  onClick={() => step(1)}
                  ref={nextButtonRef}
                  size="sm"
                  variant="ghost"
                />
              </div>
            </div>
          </>
        ) : null}
      </div>
      {hasFooter ? (
        <div className={classes.footer}>
          {hasPagination && hasMultiplePages ? (
            // Roving tabindex: the current dot is the one tab stop, and the
            // arrow keys move between dots, selecting as they go.
            <div
              aria-label="Choose slide"
              className={classes.pagination}
              onKeyDown={handlePaginationKeyDown}
              ref={paginationRef}
              role="toolbar">
              {Array.from({length: pageCount}, (_, page) => (
                <button
                  aria-controls={viewportId}
                  aria-current={page === index ? 'true' : undefined}
                  aria-label={`Slide ${page + 1}`}
                  className={classes.dot}
                  key={page}
                  onClick={() => goTo(page)}
                  tabIndex={page === index ? 0 : -1}
                  type="button"
                />
              ))}
            </div>
          ) : null}
          {hasCounter ? (
            // Visual only: "3 / 12" reads as "3 slash 12". The slides' own
            // "n of total" names and the navigation announcements carry the
            // position for assistive technology.
            <span aria-hidden className={classes.counter}>
              {index + 1} / {pageCount}
            </span>
          ) : null}
        </div>
      ) : null}
      {announcer}
    </section>
  );
}

Carousel.displayName = 'Carousel';
