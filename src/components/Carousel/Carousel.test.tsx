import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {createRef, useState} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {Carousel, type CarouselProps} from 'components/Carousel/Carousel';

// jsdom has no layout, so these cover semantics, state, and keyboard wiring;
// scrolling and snapping are covered in Carousel.browser.test.tsx. Without
// layout every slide counts as a page.

function renderCarousel(props: Partial<CarouselProps> = {}, count = 4) {
  return render(
    <Carousel aria-label="Featured" {...props}>
      {Array.from({length: count}, (_, slide) => (
        <div key={slide}>Content {slide + 1}</div>
      ))}
    </Carousel>,
  );
}

function getViewport(): HTMLElement {
  return screen.getByRole('group', {name: 'Slides'});
}

function getButton(name: 'Next slide' | 'Previous slide'): HTMLElement {
  // A hidden button sits in an inert wrapper, which takes it out of the
  // accessibility tree in browsers (jsdom does not model inert).
  return screen.getByRole('button', {hidden: true, name});
}

function getDot(slide: number): HTMLElement {
  return screen.getByRole('button', {name: `Slide ${slide}`});
}

function getPoliteRegion(): HTMLElement {
  const region = screen
    .getAllByRole('status', {hidden: true})
    .find(element => element.getAttribute('aria-atomic') === 'true');
  if (region == null) {
    throw new Error('Expected the carousel to render a polite announcer.');
  }
  return region;
}

describe('Carousel semantics', () => {
  it('is a region with the carousel role description', () => {
    renderCarousel();
    const region = screen.getByRole('region', {name: 'Featured'});
    expect(region).toHaveAttribute('aria-roledescription', 'carousel');
  });

  it('defaults the region name to "Carousel"', () => {
    render(
      <Carousel>
        <div>One</div>
      </Carousel>,
    );
    expect(screen.getByRole('region', {name: 'Carousel'})).toBeInTheDocument();
  });

  it('treats an empty aria-label like no aria-label', () => {
    renderCarousel({'aria-label': ''});
    expect(screen.getByRole('region', {name: 'Carousel'})).toBeInTheDocument();
  });

  it('takes its name from aria-labelledby over aria-label', () => {
    render(
      <>
        <h2 id="heading">Products</h2>
        <Carousel aria-label="Ignored" aria-labelledby="heading">
          <div>One</div>
        </Carousel>
      </>,
    );
    const region = screen.getByRole('region', {name: 'Products'});
    expect(region).not.toHaveAttribute('aria-label');
  });

  it('wraps each child in a numbered slide group', () => {
    renderCarousel();
    const slide = screen.getByRole('group', {name: '2 of 4'});
    expect(slide).toHaveAttribute('aria-roledescription', 'slide');
    expect(slide).toHaveTextContent('Content 2');
  });

  it('skips null and boolean children when numbering slides', () => {
    render(
      <Carousel>
        <div>One</div>
        {null}
        {false}
        <div>Two</div>
      </Carousel>,
    );
    expect(screen.getByRole('group', {name: '2 of 2'})).toHaveTextContent(
      'Two',
    );
  });

  it('applies slideWidth to every slide', () => {
    renderCarousel({slideWidth: 'full'});
    expect(screen.getByRole('group', {name: '1 of 4'})).toHaveStyle({
      width: '100%',
    });
  });

  it('forwards className, style, data-testid, and ref to the root', () => {
    const ref = createRef<HTMLDivElement>();
    renderCarousel({
      className: 'custom',
      'data-testid': 'carousel',
      ref,
      style: {marginTop: 4},
    });
    const root = screen.getByTestId('carousel');
    expect(root).toBe(ref.current);
    expect(root).toHaveClass('custom');
    expect(root).toHaveStyle({marginTop: '4px'});
  });

  it('makes the scroll area a tab stop while there is more than one page', () => {
    renderCarousel();
    expect(getViewport()).toHaveAttribute('tabindex', '0');
  });

  it('keeps a single-slide scroll area out of the tab order', () => {
    renderCarousel({}, 1);
    expect(getViewport()).toHaveAttribute('tabindex', '-1');
  });

  it('turns smooth scrolling off for reduced motion preferences', () => {
    renderCarousel();
    expect(getViewport().className).toContain('prefers-reduced-motion');
  });
});

describe('Carousel buttons', () => {
  it('hides Previous on the first slide and Next on the last', () => {
    renderCarousel({defaultIndex: 0});
    const previous = getButton('Previous slide');
    expect(previous).toBeDisabled();
    // eslint-disable-next-line testing-library/no-node-access -- the inert wrapper is what hides the button
    expect(previous.closest('[inert]')).not.toBeNull();
    expect(getButton('Next slide')).toBeEnabled();
  });

  it('steps the uncontrolled index and reports it', async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    renderCarousel({hasCounter: true, onIndexChange});

    await user.click(getButton('Next slide'));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
    expect(screen.getByText('2 / 4', {exact: false})).toBeInTheDocument();

    await user.click(getButton('Previous slide'));
    expect(onIndexChange).toHaveBeenLastCalledWith(0);
    expect(getButton('Previous slide')).toBeDisabled();
  });

  it('wraps around with hasLoop', async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    renderCarousel({hasLoop: true, onIndexChange});

    expect(getButton('Previous slide')).toBeEnabled();
    await user.click(getButton('Previous slide'));
    expect(onIndexChange).toHaveBeenLastCalledWith(3);

    await user.click(getButton('Next slide'));
    expect(onIndexChange).toHaveBeenLastCalledWith(0);
  });

  it('moves focus to the scroll area when Next runs out', async () => {
    const user = userEvent.setup();
    renderCarousel({defaultIndex: 2});
    const next = getButton('Next slide');
    next.focus();

    await user.keyboard('{Enter}');

    expect(next).toBeDisabled();
    expect(getViewport()).toHaveFocus();
  });

  it('omits the buttons with hasButtons={false}', () => {
    renderCarousel({hasButtons: false});
    expect(
      screen.queryByRole('button', {hidden: true, name: 'Next slide'}),
    ).not.toBeInTheDocument();
  });

  it('announces the slide the controls moved to', async () => {
    const user = userEvent.setup();
    renderCarousel();
    expect(getPoliteRegion()).toBeEmptyDOMElement();

    await user.click(getButton('Next slide'));

    await waitFor(() => {
      expect(getPoliteRegion()).toHaveTextContent('Slide 2 of 4');
    });
  });
});

describe('Carousel controlled index', () => {
  it('shows the controlled index and clamps it to the slides', () => {
    renderCarousel({hasCounter: true, index: 10});
    expect(screen.getByText('4 / 4', {exact: false})).toBeInTheDocument();
  });

  it('reports without moving when the owner does not update index', async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    renderCarousel({hasCounter: true, index: 1, onIndexChange});

    await user.click(getButton('Next slide'));

    expect(onIndexChange).toHaveBeenCalledWith(2);
    expect(screen.getByText('2 / 4', {exact: false})).toBeInTheDocument();
  });

  it('announces where a controlled owner actually put it', async () => {
    const user = userEvent.setup();
    function Skipping(): React.JSX.Element {
      const [index, setIndex] = useState(0);
      return (
        <Carousel
          index={index}
          // The owner skips ahead an extra slide.
          onIndexChange={next => setIndex(Math.min(next + 1, 3))}>
          <div>1</div>
          <div>2</div>
          <div>3</div>
          <div>4</div>
        </Carousel>
      );
    }
    render(<Skipping />);

    await user.click(getButton('Next slide'));

    await waitFor(() => {
      expect(getPoliteRegion()).toHaveTextContent('Slide 3 of 4');
    });
  });
});

describe('Carousel pagination', () => {
  it('renders a dot per page and marks the current one', () => {
    renderCarousel({defaultIndex: 1, hasPagination: true});
    const toolbar = screen.getByRole('toolbar', {name: 'Choose slide'});
    expect(toolbar).toBeInTheDocument();
    expect(getDot(2)).toHaveAttribute('aria-current', 'true');
    expect(getDot(1)).not.toHaveAttribute('aria-current');
  });

  it('makes only the current dot a tab stop', () => {
    renderCarousel({defaultIndex: 2, hasPagination: true});
    expect(getDot(3)).toHaveAttribute('tabindex', '0');
    expect(getDot(1)).toHaveAttribute('tabindex', '-1');
  });

  it('goes to a dot’s slide when pressed', async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    renderCarousel({hasPagination: true, onIndexChange});

    await user.click(getDot(4));

    expect(onIndexChange).toHaveBeenCalledWith(3);
    expect(getDot(4)).toHaveAttribute('aria-current', 'true');
  });

  it('moves between dots with the arrow keys, selecting as it goes', async () => {
    const user = userEvent.setup();
    renderCarousel({hasPagination: true});
    getDot(1).focus();

    await user.keyboard('{ArrowRight}');
    expect(getDot(2)).toHaveFocus();
    expect(getDot(2)).toHaveAttribute('aria-current', 'true');

    await user.keyboard('{End}');
    expect(getDot(4)).toHaveFocus();
    expect(getDot(4)).toHaveAttribute('aria-current', 'true');
  });

  it('hides the dots when there is only one page', () => {
    renderCarousel({hasPagination: true}, 1);
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
  });

  it('hides the visual counter from assistive technology', () => {
    renderCarousel({hasCounter: true});
    expect(screen.getByText('1 / 4', {exact: false})).toHaveAttribute(
      'aria-hidden',
    );
  });
});

describe('Carousel keyboard', () => {
  it('steps slides with the arrow keys on the scroll area', () => {
    const onIndexChange = vi.fn();
    renderCarousel({onIndexChange});
    const viewport = getViewport();

    fireEvent.keyDown(viewport, {key: 'ArrowRight'});
    expect(onIndexChange).toHaveBeenLastCalledWith(1);

    fireEvent.keyDown(viewport, {key: 'End'});
    expect(onIndexChange).toHaveBeenLastCalledWith(3);

    fireEvent.keyDown(viewport, {key: 'ArrowRight'});
    expect(onIndexChange).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(viewport, {key: 'Home'});
    expect(onIndexChange).toHaveBeenLastCalledWith(0);
  });

  it('wraps the arrow keys with hasLoop', () => {
    const onIndexChange = vi.fn();
    renderCarousel({hasLoop: true, onIndexChange});

    fireEvent.keyDown(getViewport(), {key: 'ArrowLeft'});

    expect(onIndexChange).toHaveBeenLastCalledWith(3);
  });

  it('follows the reading direction under RTL', () => {
    const onIndexChange = vi.fn();
    render(
      <div dir="rtl" style={{direction: 'rtl'}}>
        <Carousel onIndexChange={onIndexChange}>
          <div>1</div>
          <div>2</div>
        </Carousel>
      </div>,
    );

    fireEvent.keyDown(getViewport(), {key: 'ArrowLeft'});

    expect(onIndexChange).toHaveBeenLastCalledWith(1);
  });

  it('leaves keys typed inside a slide to the slide', () => {
    const onIndexChange = vi.fn();
    render(
      <Carousel onIndexChange={onIndexChange}>
        <input aria-label="Name" />
        <div>2</div>
      </Carousel>,
    );

    fireEvent.keyDown(screen.getByRole('textbox', {name: 'Name'}), {
      key: 'ArrowRight',
    });

    expect(onIndexChange).not.toHaveBeenCalled();
  });
});
