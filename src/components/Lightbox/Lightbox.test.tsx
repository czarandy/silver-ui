import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {
  beforeAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import {Button} from 'components/Button';
import {Lightbox, type LightboxMedia} from 'components/Lightbox/Lightbox';
import {useLightbox} from 'components/Lightbox/useLightbox';

const media: ReadonlyArray<LightboxMedia> = [
  {alt: 'First image', src: '/first.jpg'},
  {alt: 'Second image', src: '/second.jpg'},
  {alt: 'Third image', src: '/third.jpg'},
];

const video: LightboxMedia = {
  alt: 'Demo video',
  captionsSrc: '/captions.vtt',
  src: '/demo.mp4',
  type: 'video',
};

const pdf: LightboxMedia = {
  alt: 'Insurance card',
  src: '/card.pdf',
  type: 'pdf',
};

let showModalSpy: MockInstance<() => void>;
let closeSpy: MockInstance<() => void>;

function getMediaViewport(element: HTMLElement): HTMLElement {
  // eslint-disable-next-line testing-library/no-node-access -- media gestures are handled by the viewport wrapper
  const parent = element.parentElement;
  if (parent == null) {
    throw new Error('Expected media element to have a viewport parent.');
  }
  return parent;
}

function getBackdropContainer(): HTMLElement {
  // eslint-disable-next-line testing-library/no-node-access -- the layout container is the lightbox's backdrop hit target
  const container = screen.getByRole('dialog').firstElementChild;
  if (!(container instanceof HTMLElement)) {
    throw new Error('Expected the lightbox dialog to have a layout container.');
  }
  return container;
}

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
});

beforeEach(() => {
  showModalSpy = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
  closeSpy = vi.spyOn(HTMLDialogElement.prototype, 'close');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Lightbox', () => {
  it('mirrors previous and next chevrons in RTL', () => {
    render(
      <div dir="rtl">
        <Lightbox index={1} isOpen media={media} onOpenChange={() => {}} />
      </div>,
    );

    const previousButton = screen.getByRole('button', {name: 'Previous'});
    const nextButton = screen.getByRole('button', {name: 'Next'});
    // eslint-disable-next-line testing-library/no-node-access -- verifying the directional class on the rendered icon
    const previousIcon = previousButton.querySelector('svg');
    // eslint-disable-next-line testing-library/no-node-access -- verifying the directional class on the rendered icon
    const nextIcon = nextButton.querySelector('svg');

    expect(previousIcon).toHaveClass(
      'lucide-chevron-left',
      'rtl:silver-trf_scaleX(-1)',
    );
    expect(nextIcon).toHaveClass(
      'lucide-chevron-right',
      'rtl:silver-trf_scaleX(-1)',
    );
  });

  it('opens, closes, and returns focus to the trigger element', async () => {
    function Fixture(): React.JSX.Element {
      const [isOpen, setIsOpen] = useState(false);
      return (
        <>
          <Button label="Open preview" onClick={() => setIsOpen(true)} />
          <Button label="Close preview" onClick={() => setIsOpen(false)} />
          <Lightbox isOpen={isOpen} media={media[0]} onOpenChange={setIsOpen} />
        </>
      );
    }

    render(<Fixture />);

    screen.getByRole('button', {name: 'Open preview'}).focus();
    fireEvent.click(screen.getByRole('button', {name: 'Open preview'}));

    expect(showModalSpy).toHaveBeenCalled();
    expect(
      screen.getByRole('dialog', {name: 'Media lightbox'}),
    ).toHaveAttribute('open');

    fireEvent.click(screen.getByRole('button', {name: 'Close preview'}));

    expect(closeSpy).toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByRole('button', {name: 'Open preview'})).toHaveFocus();
    });
  });

  it('requests close on backdrop click and cancel events', () => {
    const onOpenChange = vi.fn();
    render(<Lightbox isOpen media={media[0]} onOpenChange={onOpenChange} />);

    const backdropContainer = getBackdropContainer();
    fireEvent.pointerDown(backdropContainer);
    fireEvent.click(backdropContainer, {detail: 1});
    expect(onOpenChange).toHaveBeenCalledWith(false);

    const cancelEvent = new Event('cancel', {cancelable: true});
    screen
      .getByRole('dialog', {name: 'Media lightbox'})
      .dispatchEvent(cancelEvent);

    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('stays open when a file picker inside it is cancelled', () => {
    const onOpenChange = vi.fn();

    render(
      <Lightbox
        isOpen
        media={{...media[0], caption: <input aria-label="File" type="file" />}}
        onOpenChange={onOpenChange}
      />,
    );

    const cancelEvent = new Event('cancel', {bubbles: true, cancelable: true});
    screen.getByLabelText('File').dispatchEvent(cancelEvent);

    expect(cancelEvent.defaultPrevented).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('does not close when a pan drag ends on the backdrop', () => {
    const onOpenChange = vi.fn();
    render(
      <Lightbox hasZoom isOpen media={media[0]} onOpenChange={onOpenChange} />,
    );

    const viewport = getMediaViewport(
      screen.getByRole('img', {name: 'First image'}),
    );
    const backdropContainer = getBackdropContainer();
    fireEvent.doubleClick(viewport);
    fireEvent.pointerDown(viewport, {clientX: 100, clientY: 100});
    fireEvent.pointerMove(window, {clientX: 125, clientY: 125});
    fireEvent.pointerUp(backdropContainer, {clientX: 150, clientY: 150});
    fireEvent.click(backdropContainer, {clientX: 150, clientY: 150, detail: 1});

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('navigates galleries with arrow keys and buttons while respecting bounds', async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    const {rerender} = render(
      <Lightbox
        index={0}
        isOpen
        media={media}
        onIndexChange={onIndexChange}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('button', {name: 'Previous'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    fireEvent.keyDown(screen.getByRole('dialog'), {key: 'ArrowLeft'});
    expect(onIndexChange).not.toHaveBeenCalled();

    fireEvent.keyDown(screen.getByRole('dialog'), {key: 'ArrowRight'});
    expect(onIndexChange).toHaveBeenLastCalledWith(1);

    await user.click(screen.getByRole('button', {name: 'Next'}));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);

    rerender(
      <Lightbox
        index={2}
        isOpen
        media={media}
        onIndexChange={onIndexChange}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('button', {name: 'Next'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('button', {name: 'Previous'}));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
  });

  it('supports controlled and uncontrolled gallery indexes', async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    const {rerender} = render(
      <Lightbox
        index={0}
        isOpen
        media={media}
        onIndexChange={onIndexChange}
        onOpenChange={() => {}}
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Next'}));

    expect(onIndexChange).toHaveBeenCalledWith(1);
    expect(screen.getByRole('img', {name: 'First image'})).toBeInTheDocument();

    rerender(
      <Lightbox
        defaultIndex={0}
        isOpen
        media={media}
        onOpenChange={() => {}}
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Next'}));
    expect(screen.getByRole('img', {name: 'Second image'})).toBeInTheDocument();
  });

  describe('navigation announcements', () => {
    // Each Button carries its own loading status region; the gallery
    // announcer is the atomic one.
    function getPoliteRegion(): HTMLElement {
      const region = screen
        .getAllByRole('status', {hidden: true})
        .find(element => element.getAttribute('aria-atomic') === 'true');
      if (region == null) {
        throw new Error('Expected the lightbox to render a polite announcer.');
      }
      return region;
    }

    it('announces the new image alt and position when navigating', async () => {
      const user = userEvent.setup();
      render(<Lightbox isOpen media={media} onOpenChange={() => {}} />);

      // Opening is not announced; the dialog and image speak for themselves.
      expect(getPoliteRegion()).toBeEmptyDOMElement();
      expect(getPoliteRegion()).toHaveAttribute('aria-live', 'polite');

      await user.click(screen.getByRole('button', {name: 'Next'}));
      await waitFor(() => {
        expect(getPoliteRegion()).toHaveTextContent('Second image, 2 of 3');
      });

      fireEvent.keyDown(screen.getByRole('dialog'), {key: 'ArrowRight'});
      await waitFor(() => {
        expect(getPoliteRegion()).toHaveTextContent('Third image, 3 of 3');
      });

      fireEvent.keyDown(screen.getByRole('dialog'), {key: 'ArrowLeft'});
      await waitFor(() => {
        expect(getPoliteRegion()).toHaveTextContent('Second image, 2 of 3');
      });

      // The visual counter is unchanged.
      expect(screen.getByText('2 / 3')).toBeInTheDocument();
    });

    it('announces what a controlled gallery actually shows', async () => {
      const user = userEvent.setup();

      function ControlledLightbox() {
        const [index, setIndex] = useState(0);
        return (
          <Lightbox
            index={index}
            isOpen
            media={media}
            // Skip ahead two, e.g. a parent enforcing its own paging.
            onIndexChange={nextIndex => setIndex(Math.min(nextIndex + 1, 2))}
            onOpenChange={() => {}}
          />
        );
      }

      render(<ControlledLightbox />);

      await user.click(screen.getByRole('button', {name: 'Next'}));
      await waitFor(() => {
        expect(getPoliteRegion()).toHaveTextContent('Third image, 3 of 3');
      });
    });

    it('does not announce when a rejected navigation leaves the index unchanged', async () => {
      const user = userEvent.setup();
      render(
        <Lightbox
          index={0}
          isOpen
          media={media}
          onIndexChange={() => {}}
          onOpenChange={() => {}}
        />,
      );

      await user.click(screen.getByRole('button', {name: 'Next'}));
      await new Promise(resolve => {
        requestAnimationFrame(() => resolve(undefined));
      });
      expect(getPoliteRegion()).toBeEmptyDOMElement();
    });

    it('announces only the position when the alt text is empty', async () => {
      const user = userEvent.setup();
      render(
        <Lightbox
          isOpen
          media={[
            {alt: 'First image', src: '/first.jpg'},
            {alt: '', src: '/decorative.jpg'},
          ]}
          onOpenChange={() => {}}
        />,
      );

      await user.click(screen.getByRole('button', {name: 'Next'}));
      await waitFor(() => {
        expect(getPoliteRegion()).toHaveTextContent(/^2 of 2$/);
      });
    });

    it('announces nothing when an open gallery is emptied or refilled', async () => {
      const {rerender} = render(
        <Lightbox index={2} isOpen media={media} onOpenChange={() => {}} />,
      );
      for (const nextMedia of [[], media]) {
        rerender(
          <Lightbox
            index={2}
            isOpen
            media={nextMedia}
            onOpenChange={() => {}}
          />,
        );
        // Announcements land after a short delay.
        await act(
          async () =>
            new Promise<void>(resolve => void setTimeout(resolve, 200)),
        );
        expect(screen.queryByText(/\d of \d/)).not.toBeInTheDocument();
      }
    });

    it('clears the announcement when closed and does not announce on reopen', async () => {
      const user = userEvent.setup();

      function ToggleLightbox() {
        const [isOpen, setIsOpen] = useState(true);
        const [index, setIndex] = useState(0);
        return (
          <>
            <Button label="Toggle" onClick={() => setIsOpen(open => !open)} />
            <Lightbox
              index={index}
              isOpen={isOpen}
              media={media}
              onIndexChange={setIndex}
              onOpenChange={setIsOpen}
            />
          </>
        );
      }

      render(<ToggleLightbox />);

      await user.click(screen.getByRole('button', {name: 'Next'}));
      await waitFor(() => {
        expect(getPoliteRegion()).toHaveTextContent('Second image, 2 of 3');
      });

      await user.click(screen.getByRole('button', {name: 'Close'}));
      expect(
        screen.queryByText('Second image, 2 of 3'),
      ).not.toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {hidden: true, name: 'Toggle'}),
      );
      await new Promise(resolve => {
        requestAnimationFrame(() => resolve(undefined));
      });
      expect(getPoliteRegion()).toBeEmptyDOMElement();
    });
  });

  it('clamps controlled indexes to available media bounds', () => {
    const {rerender} = render(
      <Lightbox
        index={-1}
        isOpen
        media={media}
        onIndexChange={() => {}}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('img', {name: 'First image'})).toBeInTheDocument();

    rerender(
      <Lightbox
        index={99}
        isOpen
        media={media}
        onIndexChange={() => {}}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('img', {name: 'Third image'})).toBeInTheDocument();
  });

  it('normalizes non-finite and fractional controlled indexes before clamping', async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    const {rerender} = render(
      <Lightbox
        index={Number.NaN}
        isOpen
        media={media}
        onIndexChange={onIndexChange}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('img', {name: 'First image'})).toBeInTheDocument();
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Next'}));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);

    rerender(
      <Lightbox
        index={Number.POSITIVE_INFINITY}
        isOpen
        media={media}
        onIndexChange={onIndexChange}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('img', {name: 'First image'})).toBeInTheDocument();
    expect(screen.getByText('1 / 3')).toBeInTheDocument();

    rerender(
      <Lightbox
        index={1.4}
        isOpen
        media={media}
        onIndexChange={onIndexChange}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('img', {name: 'Second image'})).toBeInTheDocument();
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Next'}));
    expect(onIndexChange).toHaveBeenLastCalledWith(2);

    rerender(
      <Lightbox
        index={1.5}
        isOpen
        media={media}
        onIndexChange={onIndexChange}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('img', {name: 'Third image'})).toBeInTheDocument();
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Previous'}));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
  });

  it('normalizes an uncontrolled NaN or fractional defaultIndex', async () => {
    const user = userEvent.setup();
    const {unmount} = render(
      <Lightbox
        defaultIndex={Number.NaN}
        isOpen
        media={media}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('img', {name: 'First image'})).toBeInTheDocument();
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Next'}));
    expect(screen.getByRole('img', {name: 'Second image'})).toBeInTheDocument();
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    unmount();

    render(
      <Lightbox
        defaultIndex={0.6}
        isOpen
        media={media}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByRole('img', {name: 'Second image'})).toBeInTheDocument();
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Next'}));
    expect(screen.getByRole('img', {name: 'Third image'})).toBeInTheDocument();
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
  });

  it('toggles image zoom and does not zoom videos', () => {
    const {rerender} = render(
      <Lightbox hasZoom isOpen media={media[0]} onOpenChange={() => {}} />,
    );

    const image = screen.getByRole('img', {name: 'First image'});
    const viewport = getMediaViewport(image);
    fireEvent.doubleClick(viewport);
    expect(image).toHaveStyle({transform: 'scale(2) translate(0px, 0px)'});

    fireEvent.doubleClick(viewport);
    expect(image).not.toHaveStyle({transform: 'scale(2) translate(0px, 0px)'});

    rerender(<Lightbox hasZoom isOpen media={video} onOpenChange={() => {}} />);

    const videoElement = screen.getByLabelText('Demo video', {
      selector: 'video',
    });
    fireEvent.doubleClick(getMediaViewport(videoElement));
    expect(
      screen.getByLabelText('Demo video', {selector: 'video'}),
    ).toBeInTheDocument();
  });

  it('pans zoomed images and ignores drag gestures at default zoom', () => {
    render(
      <Lightbox hasZoom isOpen media={media[0]} onOpenChange={() => {}} />,
    );

    const image = screen.getByRole('img', {name: 'First image'});
    const viewport = getMediaViewport(image);

    fireEvent.pointerDown(viewport, {clientX: 0, clientY: 0});
    fireEvent.pointerMove(window, {clientX: 20, clientY: 10});
    expect(image).not.toHaveStyle({transform: 'scale(2) translate(10px, 5px)'});

    fireEvent.doubleClick(viewport);
    fireEvent.pointerDown(viewport, {clientX: 0, clientY: 0});
    fireEvent.pointerMove(window, {clientX: 20, clientY: 10});

    expect(image).toHaveStyle({transform: 'scale(2) translate(10px, 5px)'});
  });

  it('keeps keyboard navigation working after reaching the last item', async () => {
    const user = userEvent.setup();
    render(
      <Lightbox
        defaultIndex={1}
        isOpen
        media={media}
        onOpenChange={() => {}}
      />,
    );

    const next = screen.getByRole('button', {name: 'Next'});
    await user.click(next);
    expect(screen.getByAltText('Third image')).toBeInTheDocument();
    expect(next).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByAltText('Second image')).toBeInTheDocument();
  });

  it('does not pan with a secondary button', () => {
    render(
      <Lightbox hasZoom isOpen media={media[0]} onOpenChange={() => {}} />,
    );
    const image = screen.getByAltText('First image');
    const viewport = getMediaViewport(image);
    fireEvent.doubleClick(viewport);
    fireEvent.pointerDown(viewport, {button: 2, clientX: 0, clientY: 0});
    fireEvent.pointerMove(window, {clientX: 30, clientY: 40});

    expect(image).toHaveStyle({transform: 'scale(2) translate(0px, 0px)'});
  });

  it('stops panning when the pointer is cancelled', () => {
    render(
      <Lightbox hasZoom isOpen media={media[0]} onOpenChange={() => {}} />,
    );
    const image = screen.getByAltText('First image');
    const viewport = getMediaViewport(image);
    fireEvent.doubleClick(viewport);
    fireEvent.pointerDown(viewport, {clientX: 0, clientY: 0});
    fireEvent.pointerCancel(window);
    fireEvent.pointerMove(window, {clientX: 30, clientY: 40});

    expect(image).toHaveStyle({transform: 'scale(2) translate(0px, 0px)'});
  });

  it.each([
    ['zoom is turned off', {hasZoom: false, media: media[0]}],
    ['the source changes', {hasZoom: true, media: {...media[0], src: '/b'}}],
  ])('resets zoom when %s', (_, nextProps) => {
    const {rerender} = render(
      <Lightbox hasZoom isOpen media={media[0]} onOpenChange={() => {}} />,
    );
    const image = screen.getByAltText('First image');
    fireEvent.doubleClick(getMediaViewport(image));
    expect(image.style.transform).toContain('scale(2)');

    rerender(<Lightbox isOpen onOpenChange={() => {}} {...nextProps} />);
    expect(image.style.transform).toHaveLength(0);
  });

  it('resets zoom and pan when navigating', () => {
    render(
      <Lightbox
        defaultIndex={0}
        hasZoom
        isOpen
        media={media}
        onOpenChange={() => {}}
      />,
    );

    const image = screen.getByRole('img', {name: 'First image'});
    const viewport = getMediaViewport(image);
    fireEvent.doubleClick(viewport);
    fireEvent.pointerDown(viewport, {clientX: 0, clientY: 0});
    fireEvent.pointerMove(window, {clientX: 20, clientY: 10});

    expect(image).toHaveStyle({transform: 'scale(2) translate(10px, 5px)'});

    fireEvent.click(screen.getByRole('button', {name: 'Next'}));

    expect(screen.getByRole('img', {name: 'Second image'})).not.toHaveStyle({
      transform: 'scale(2) translate(10px, 5px)',
    });
  });

  it('resets zoom and pan across close and reopen cycles', () => {
    const {rerender} = render(
      <Lightbox hasZoom isOpen media={media[0]} onOpenChange={() => {}} />,
    );

    const image = screen.getByRole('img', {name: 'First image'});
    const viewport = getMediaViewport(image);
    fireEvent.doubleClick(viewport);
    fireEvent.pointerDown(viewport, {clientX: 0, clientY: 0});
    fireEvent.pointerMove(window, {clientX: 20, clientY: 10});

    expect(image).toHaveStyle({transform: 'scale(2) translate(10px, 5px)'});

    rerender(
      <Lightbox
        hasZoom
        isOpen={false}
        media={media[0]}
        onOpenChange={() => {}}
      />,
    );
    rerender(
      <Lightbox hasZoom isOpen media={media[0]} onOpenChange={() => {}} />,
    );

    expect(screen.getByRole('img', {name: 'First image'})).not.toHaveStyle({
      transform: 'scale(2) translate(10px, 5px)',
    });
  });

  it('keeps the dialog label stable while media alt text changes', () => {
    const {rerender} = render(
      <Lightbox index={0} isOpen media={media} onOpenChange={() => {}} />,
    );

    expect(
      screen.getByRole('dialog', {name: 'Media lightbox'}),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', {name: 'First image'})).toBeInTheDocument();

    rerender(
      <Lightbox index={1} isOpen media={media} onOpenChange={() => {}} />,
    );

    expect(
      screen.getByRole('dialog', {name: 'Media lightbox'}),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', {name: 'Second image'})).toBeInTheDocument();
  });

  it('hides gallery controls for single media and renders gallery counter for multiple media', () => {
    const {rerender} = render(
      <Lightbox isOpen media={media[0]} onOpenChange={() => {}} />,
    );

    expect(
      screen.queryByRole('button', {name: 'Previous'}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Next'}),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('1 / 3')).not.toBeInTheDocument();

    rerender(<Lightbox isOpen media={media} onOpenChange={() => {}} />);

    expect(screen.getByRole('button', {name: 'Next'})).toBeInTheDocument();
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('preloads adjacent image slides in a gallery', () => {
    const preloadedSources: string[] = [];
    class MockImage {
      set src(value: string) {
        preloadedSources.push(value);
      }
    }
    vi.stubGlobal('Image', MockImage);

    const {rerender} = render(
      <Lightbox
        index={1}
        isOpen={false}
        media={media}
        onOpenChange={() => {}}
      />,
    );

    expect(preloadedSources).toEqual([]);

    rerender(
      <Lightbox
        index={1}
        isOpen
        media={[media[0], media[1], video]}
        onOpenChange={() => {}}
      />,
    );

    expect(preloadedSources).toEqual(['/first.jpg']);

    rerender(
      <Lightbox index={1} isOpen media={media} onOpenChange={() => {}} />,
    );

    expect(preloadedSources).toEqual([
      '/first.jpg',
      '/first.jpg',
      '/third.jpg',
    ]);
  });

  it('renders video controls and autoplay', () => {
    render(
      <Lightbox hasAutoPlay isOpen media={video} onOpenChange={() => {}} />,
    );

    const videoElement = screen.getByLabelText('Demo video', {
      selector: 'video',
    });
    expect(videoElement.tagName).toBe('VIDEO');
    expect(videoElement).toHaveAttribute('controls');
    expect(videoElement).toHaveAttribute('autoplay');
    // eslint-disable-next-line testing-library/no-node-access -- verifying the media track child attributes
    expect(videoElement.querySelector('track')).toHaveAttribute(
      'src',
      '/captions.vtt',
    );
  });

  it('unmounts media while closed so videos stop playing', () => {
    const {rerender} = render(
      <Lightbox isOpen={false} media={video} onOpenChange={() => {}} />,
    );
    const queryVideo = () =>
      screen.queryByLabelText('Demo video', {selector: 'video'});
    expect(queryVideo()).not.toBeInTheDocument();

    rerender(<Lightbox isOpen media={video} onOpenChange={() => {}} />);
    expect(queryVideo()).toBeInTheDocument();

    rerender(<Lightbox isOpen={false} media={video} onOpenChange={() => {}} />);
    expect(queryVideo()).not.toBeInTheDocument();
  });

  it('embeds PDFs with a link fallback', () => {
    render(<Lightbox isOpen media={pdf} onOpenChange={() => {}} />);

    const embed = screen.getByLabelText('Insurance card', {
      selector: 'object',
    });
    expect(embed).toHaveAttribute('data', '/card.pdf');
    expect(embed).toHaveAttribute('type', 'application/pdf');
    expect(screen.getByRole('link', {name: 'Insurance card'})).toHaveAttribute(
      'href',
      '/card.pdf',
    );
  });

  it('shows a spinner for loading media and swaps in the source when ready', () => {
    const {rerender} = render(
      <Lightbox
        isOpen
        media={[
          {alt: 'Front of card', isLoading: true},
          {alt: 'Back of card', isLoading: true, type: 'pdf'},
        ]}
        onOpenChange={() => {}}
      />,
    );

    expect(
      screen.getByRole('status', {name: 'Loading Front of card'}),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Next'})).toBeInTheDocument();

    rerender(
      <Lightbox
        isOpen
        media={[
          {alt: 'Front of card', src: '/front.jpg'},
          {alt: 'Back of card', src: '/back.pdf', type: 'pdf'},
        ]}
        onOpenChange={() => {}}
      />,
    );

    expect(
      screen.queryByRole('status', {name: 'Loading Front of card'}),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('img', {name: 'Front of card'})).toHaveAttribute(
      'src',
      '/front.jpg',
    );
  });

  it('shows a spinner when an item has no source', () => {
    render(
      <Lightbox isOpen media={{alt: 'Pending'}} onOpenChange={() => {}} />,
    );

    expect(
      screen.getByRole('status', {name: 'Loading Pending'}),
    ).toBeInTheDocument();
  });

  it('does not preload loading or PDF slides', () => {
    const preloadedSources: string[] = [];
    class MockImage {
      set src(value: string) {
        preloadedSources.push(value);
      }
    }
    vi.stubGlobal('Image', MockImage);

    render(
      <Lightbox
        index={1}
        isOpen
        media={[
          {alt: 'Loading', isLoading: true, src: '/stale.jpg'},
          media[1],
          pdf,
        ]}
        onOpenChange={() => {}}
      />,
    );

    expect(preloadedSources).toEqual([]);
  });

  it('forwards ref, className, style, and data-testid to the dialog', () => {
    const ref = vi.fn();

    render(
      <Lightbox
        className="custom-lightbox"
        data-testid="lightbox"
        isOpen
        media={media[0]}
        onOpenChange={() => {}}
        ref={ref}
        style={{color: 'red'}}
      />,
    );

    const dialog = screen.getByTestId('lightbox');
    expect(dialog).toBe(screen.getByRole('dialog', {name: 'Media lightbox'}));
    expect(dialog).toHaveClass('custom-lightbox');
    expect(dialog).toHaveStyle({color: 'rgb(255, 0, 0)'});
    expect(ref).toHaveBeenCalledWith(dialog);
  });

  it('does not crash for an empty media array', () => {
    render(<Lightbox isOpen media={[]} onOpenChange={() => {}} />);

    expect(
      screen.getByRole('dialog', {name: 'Media lightbox'}),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Demo video', {selector: 'video'}),
    ).not.toBeInTheDocument();
  });
});

describe('useLightbox', () => {
  it('opens, closes, and exposes trigger props for a single item', async () => {
    const user = userEvent.setup();

    function Fixture(): React.JSX.Element {
      const lightbox = useLightbox({media: media[0]});
      return (
        <>
          <Button label="Open imperative" onClick={() => lightbox.open()} />
          <Button label="Close imperative" onClick={lightbox.close} />
          <span data-testid="state">{lightbox.isOpen ? 'open' : 'closed'}</span>
          <span data-testid="index">{lightbox.index}</span>
          <div data-testid="trigger" {...lightbox.triggerProps}>
            Thumbnail
          </div>
          {lightbox.element}
        </>
      );
    }

    render(<Fixture />);

    expect(screen.getByTestId('state')).toHaveTextContent('closed');
    expect(screen.getByTestId('trigger')).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
    await user.click(screen.getByTestId('trigger'));
    expect(screen.getByTestId('state')).toHaveTextContent('open');
    expect(screen.getByTestId('index')).toHaveTextContent('0');

    await user.click(screen.getByRole('button', {name: 'Close imperative'}));
    expect(screen.getByTestId('state')).toHaveTextContent('closed');

    screen.getByTestId('trigger').focus();
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('state')).toHaveTextContent('open');
  });

  it('opens a gallery at a specific index with getTriggerProps', async () => {
    const user = userEvent.setup();

    function Fixture(): React.JSX.Element {
      const lightbox = useLightbox({media});
      return (
        <>
          <div data-testid="third-trigger" {...lightbox.getTriggerProps(2)}>
            Third
          </div>
          <span data-testid="index">{lightbox.index}</span>
          {lightbox.element}
        </>
      );
    }

    render(<Fixture />);

    await user.click(screen.getByTestId('third-trigger'));

    expect(screen.getByTestId('third-trigger')).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
    expect(screen.getByTestId('index')).toHaveTextContent('2');
    expect(screen.getByRole('img', {name: 'Third image'})).toBeInTheDocument();
  });
});
