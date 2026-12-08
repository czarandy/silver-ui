import {act, render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Carousel, type CarouselProps} from 'components/Carousel/Carousel';

// Real-layout tests: jsdom has no scroll geometry, so paging, snapping, and
// the scroll-driven index can only be checked in a real browser.

const SLIDE_COUNT = 5;

function Slides({count = SLIDE_COUNT}: {count?: number}): React.JSX.Element[] {
  return Array.from({length: count}, (_, slide) => (
    <div
      data-testid={`slide-content-${slide}`}
      key={slide}
      style={{height: 120, background: slide % 2 === 0 ? '#ccc' : '#999'}}>
      Slide {slide + 1}
    </div>
  ));
}

type HarnessProps = Omit<CarouselProps, 'index' | 'onIndexChange'> & {
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
};

// Owns the index the way an app would, also reporting each change to an
// optional spy.
function StatefulCarousel({
  initialIndex = 0,
  onIndexChange,
  ...props
}: HarnessProps): React.JSX.Element {
  const [index, setIndex] = useState(initialIndex);
  return (
    <Carousel
      {...props}
      index={index}
      onIndexChange={next => {
        setIndex(next);
        onIndexChange?.(next);
      }}
    />
  );
}

// With an explicit `index`, the owner holds it fixed and ignores changes.
type RenderProps = Partial<CarouselProps> & {initialIndex?: number};

function CarouselUnderTest({
  children,
  index,
  onIndexChange,
  ...props
}: RenderProps & {children: React.ReactNode}): React.JSX.Element {
  return index === undefined ? (
    <StatefulCarousel {...props} onIndexChange={onIndexChange}>
      {children}
    </StatefulCarousel>
  ) : (
    <Carousel
      {...props}
      index={index}
      onIndexChange={onIndexChange ?? (() => {})}>
      {children}
    </Carousel>
  );
}

function renderCarousel(
  props: RenderProps = {},
  {count = SLIDE_COUNT, width = 400} = {},
) {
  return render(
    <div style={{width}}>
      <CarouselUnderTest aria-label="Test" slideWidth="full" {...props}>
        {Slides({count})}
      </CarouselUnderTest>
    </div>,
  );
}

function getViewport(): HTMLElement {
  return screen.getByRole('group', {name: 'Slides'});
}

function getSlide(index: number): HTMLElement {
  return screen.getByRole('group', {
    name: `${index + 1} of ${SLIDE_COUNT}`,
  });
}

// Whether the slide's start edge lines up with the viewport's.
function isAtStart(slide: HTMLElement, viewport: HTMLElement): boolean {
  return (
    Math.abs(
      slide.getBoundingClientRect().left -
        viewport.getBoundingClientRect().left,
    ) < 2
  );
}

describe('Carousel layout', () => {
  it('shows one full-width slide at a time', () => {
    renderCarousel();
    const viewport = getViewport();
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
    expect(getSlide(0).getBoundingClientRect().width).toBeCloseTo(
      viewport.clientWidth,
      0,
    );
  });

  it('starts at the initial index without animating there', async () => {
    renderCarousel({initialIndex: 3, hasCounter: true});
    const viewport = getViewport();
    await waitFor(() => expect(isAtStart(getSlide(3), viewport)).toBe(true));
    expect(screen.getByText('4 / 5', {exact: false})).toBeInTheDocument();
  });

  it('Next scrolls the following slide to the start edge', async () => {
    const onIndexChange = vi.fn();
    renderCarousel({onIndexChange});
    const viewport = getViewport();

    await userEvent.click(screen.getByRole('button', {name: 'Next slide'}));

    await waitFor(() => expect(isAtStart(getSlide(1), viewport)).toBe(true));
    // The smooth scroll passes no other page on the way, and the arrival
    // does not report the same index twice.
    expect(onIndexChange.mock.calls).toEqual([[1]]);
  });

  it('a pagination dot jumps straight to its slide, reporting only it', async () => {
    const onIndexChange = vi.fn();
    renderCarousel({hasPagination: true, onIndexChange});
    const viewport = getViewport();

    await userEvent.click(screen.getByRole('button', {name: 'Slide 5'}));

    await waitFor(() => expect(isAtStart(getSlide(4), viewport)).toBe(true));
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(onIndexChange.mock.calls).toEqual([[4]]);
  });

  it('reports the slide a user scroll comes to rest on', async () => {
    const onIndexChange = vi.fn();
    renderCarousel({hasPagination: true, onIndexChange});
    const viewport = getViewport();

    act(() => {
      viewport.scrollTo({behavior: 'instant', left: viewport.clientWidth * 2});
    });

    await waitFor(() => expect(onIndexChange).toHaveBeenLastCalledWith(2));
    expect(screen.getByRole('button', {name: 'Slide 3'})).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('scrolls to a controlled index set from outside', async () => {
    function Controlled(): React.JSX.Element {
      const [index, setIndex] = useState(0);
      return (
        <div style={{width: 400}}>
          <button onClick={() => setIndex(3)} type="button">
            Jump
          </button>
          <Carousel
            aria-label="Test"
            index={index}
            onIndexChange={setIndex}
            slideWidth="full">
            {Slides({})}
          </Carousel>
        </div>
      );
    }
    render(<Controlled />);
    const viewport = getViewport();

    await userEvent.click(screen.getByRole('button', {name: 'Jump'}));

    await waitFor(() => expect(isAtStart(getSlide(3), viewport)).toBe(true));
  });

  it('pages a viewport at a time through content-sized slides', async () => {
    // 100px slides with an 8px gap in a 400px viewport: about four fit.
    renderCarousel({slideWidth: 100}, {count: 12});
    const viewport = getViewport();

    await userEvent.click(screen.getByRole('button', {name: 'Next slide'}));

    await waitFor(() => expect(viewport.scrollLeft).toBeGreaterThan(300));
  });

  it('counts the trailing slides that cannot reach the start as one page', () => {
    // 12 slides of 100px + 8px gaps: the last three share the final page.
    renderCarousel({hasCounter: true, slideWidth: 100}, {count: 12});
    expect(screen.getByText('1 / 10', {exact: false})).toBeInTheDocument();
  });

  it('hides the buttons and pagination when every slide fits', () => {
    renderCarousel({hasPagination: true, slideWidth: 80}, {count: 3});
    expect(
      screen.queryByRole('toolbar', {name: 'Choose slide'}),
    ).not.toBeInTheDocument();
    expect(getViewport()).toHaveAttribute('tabindex', '-1');
  });

  it('fades only the edges that have more content beyond them', async () => {
    renderCarousel();
    const viewport = getViewport();
    const maskAt = () => getComputedStyle(viewport).maskImage;
    expect(maskAt()).toContain('to left');

    act(() => {
      viewport.scrollTo({behavior: 'instant', left: viewport.clientWidth});
    });
    await waitFor(() => expect(maskAt()).toMatch(/to right.*calc/));
  });
});

describe('Carousel right-to-left', () => {
  it('starts at the right edge and pages leftward', async () => {
    render(
      <div dir="rtl" style={{width: 400}}>
        <StatefulCarousel aria-label="Test" hasCounter slideWidth="full">
          {Slides({})}
        </StatefulCarousel>
      </div>,
    );
    const viewport = getViewport();
    const isAtRightEdge = (slide: HTMLElement) =>
      Math.abs(
        slide.getBoundingClientRect().right -
          viewport.getBoundingClientRect().right,
      ) < 2;
    expect(isAtRightEdge(getSlide(0))).toBe(true);
    expect(getComputedStyle(viewport).maskImage).toContain('to right');

    await userEvent.click(screen.getByRole('button', {name: 'Next slide'}));

    await waitFor(() => expect(isAtRightEdge(getSlide(1))).toBe(true));
    expect(viewport.scrollLeft).toBeLessThan(0);
    expect(screen.getByText('2 / 5', {exact: false})).toBeInTheDocument();
  });
});

describe('Carousel keyboard', () => {
  it('arrow keys on the focused scroll area step one slide', async () => {
    renderCarousel();
    const viewport = getViewport();
    viewport.focus();

    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => expect(isAtStart(getSlide(1), viewport)).toBe(true));

    await userEvent.keyboard('{End}');
    await waitFor(() => expect(isAtStart(getSlide(4), viewport)).toBe(true));
  });

  it('moves focus to the scroll area when Next runs out of slides', async () => {
    renderCarousel({initialIndex: 3});
    const next = screen.getByRole('button', {name: 'Next slide'});
    next.focus();

    await userEvent.keyboard('{Enter}');

    expect(getViewport()).toHaveFocus();
  });
});

describe('Carousel mouse wheel', () => {
  it('Shift + wheel scrolls the row horizontally', async () => {
    renderCarousel({hasSnap: false});
    const viewport = getViewport();

    await userEvent.keyboard('{Shift>}');
    await userEvent.wheel(viewport, {delta: {y: 120}});
    await userEvent.keyboard('{/Shift}');

    await waitFor(() => expect(viewport.scrollLeft).toBeGreaterThan(0));
  });

  it('Shift + wheel in lines scrolls by whole lines', () => {
    renderCarousel({hasSnap: false});
    const viewport = getViewport();
    const event = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaMode: WheelEvent.DOM_DELTA_LINE,
      deltaY: 3,
      shiftKey: true,
    });

    act(() => {
      viewport.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(true);
    expect(viewport.scrollLeft).toBe(120);
  });

  it('leaves a wheel without Shift, and a horizontal swipe, to the browser', () => {
    renderCarousel();
    const viewport = getViewport();
    const plain = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: 120,
    });
    const swipe = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaX: 120,
      deltaY: 4,
      shiftKey: true,
    });

    viewport.dispatchEvent(plain);
    viewport.dispatchEvent(swipe);

    expect(plain.defaultPrevented).toBe(false);
    expect(swipe.defaultPrevented).toBe(false);
  });

  it('Shift + wheel advances a snapping carousel to the next slide', async () => {
    renderCarousel();
    const viewport = getViewport();

    await userEvent.keyboard('{Shift>}');
    await userEvent.wheel(viewport, {delta: {y: 120}});
    await userEvent.keyboard('{/Shift}');

    await waitFor(() => expect(isAtStart(getSlide(1), viewport)).toBe(true));
  });
});
