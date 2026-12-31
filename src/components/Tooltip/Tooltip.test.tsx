import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {useCallback} from 'react';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {Button} from 'components/Button';
import {Tooltip} from 'components/Tooltip/Tooltip';
import {useTooltip} from 'components/Tooltip/useTooltip';
import {createPopoverFocusShim} from 'internal/testHelpers';

const shim = createPopoverFocusShim();
const {hidePopover: hidePopoverMock, showPopover: showPopoverMock} = shim;

beforeAll(shim.install);
afterAll(shim.uninstall);

describe('Tooltip', () => {
  it('renders trigger element', () => {
    render(
      <Tooltip content="Tooltip text">
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    expect(screen.getByRole('button', {name: 'Trigger'})).toBeInTheDocument();
  });

  it('sets aria-describedby on element children', () => {
    render(
      <Tooltip content="Tooltip text">
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    expect(trigger).toHaveAttribute('aria-describedby');
    expect(screen.getByRole('tooltip', {hidden: true})).toHaveAttribute(
      'id',
      trigger.getAttribute('aria-describedby'),
    );
  });

  it('renders text children as a focusable trigger', () => {
    render(<Tooltip content="Tooltip text">Trigger text</Tooltip>);

    const trigger = screen.getByText('Trigger text');
    expect(trigger).toHaveAttribute('tabIndex', '0');
    expect(trigger).toHaveAttribute('aria-describedby');
  });

  it('keeps the surface background above the layer reset', () => {
    render(
      <Tooltip content="Tooltip text">
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const tooltip = screen.getByRole('tooltip', {hidden: true});
    expect(tooltip).toHaveClass('silver-layer-reset', 'silver-bg_fg');
    expect(tooltip).not.toHaveClass('silver-bg_transparent');
  });

  it('uses normal font weight inside a bold ancestor', () => {
    render(
      <div style={{fontWeight: 'bold'}}>
        <Tooltip content="Tooltip text">
          <button type="button">Trigger</button>
        </Tooltip>
      </div>,
    );

    expect(screen.getByRole('tooltip', {hidden: true})).toHaveClass(
      'silver-fw_normal',
    );
  });

  it('hides tooltip on mouse leave', async () => {
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={0}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    fireEvent.mouseEnter(trigger);

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalled();
    });

    fireEvent.mouseLeave(trigger);

    await waitFor(() => {
      expect(hidePopoverMock).toHaveBeenCalled();
    });
  });

  it('dismisses tooltip when the trigger is pressed', async () => {
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={0}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    fireEvent.mouseEnter(trigger);

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalled();
    });

    // The pointer stays over the trigger and focus lands on it, so neither
    // mouseleave nor focusout fires.
    fireEvent.pointerDown(trigger);

    await waitFor(() => {
      expect(hidePopoverMock).toHaveBeenCalled();
    });
    expect(
      shim.isPopoverOpen(screen.getByRole('tooltip', {hidden: true})),
    ).toBe(false);
  });

  it('dismisses tooltip when the trigger is activated by keyboard', async () => {
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={0}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    fireEvent.focusIn(trigger);

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalled();
    });

    // Enter/Space on a focused button dispatches a click without a pointerdown.
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(hidePopoverMock).toHaveBeenCalled();
    });
  });

  it('cancels a pending tooltip when the trigger is pressed', () => {
    vi.useFakeTimers();
    showPopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={200}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    fireEvent.mouseEnter(trigger);
    fireEvent.pointerDown(trigger);

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(showPopoverMock).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it('re-shows the tooltip on the next hover after a press', async () => {
    showPopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={0}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    fireEvent.mouseEnter(trigger);

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalledTimes(1);
    });

    fireEvent.pointerDown(trigger);
    fireEvent.mouseLeave(trigger);
    fireEvent.mouseEnter(trigger);

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalledTimes(2);
    });
  });

  it('keeps the tooltip open on press when isHiddenOnPress is false', () => {
    vi.useFakeTimers();
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={0} isHiddenOnPress={false}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    fireEvent.mouseEnter(trigger);

    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(showPopoverMock).toHaveBeenCalled();

    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);

    expect(hidePopoverMock).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it('dismisses tooltip on Escape key', async () => {
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={0}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    fireEvent.mouseEnter(screen.getByRole('button', {name: 'Trigger'}));

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalled();
    });

    fireEvent.keyDown(document, {key: 'Escape'});

    await waitFor(() => {
      expect(hidePopoverMock).toHaveBeenCalled();
    });
  });

  it('does not show tooltip when isEnabled is false', async () => {
    showPopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={0} isEnabled={false}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    fireEvent.mouseEnter(screen.getByRole('button', {name: 'Trigger'}));

    await new Promise(resolve => {
      setTimeout(resolve, 50);
    });

    expect(showPopoverMock).not.toHaveBeenCalled();
  });

  it.each([
    ['cancels a pending open', 0, 0],
    ['closes an open tooltip', 200, 1],
  ])('%s when isEnabled becomes false', (_, hoverTime, openCount) => {
    vi.useFakeTimers();
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();
    const renderTooltip = (isEnabled: boolean) => (
      <Tooltip content="Tooltip text" delay={200} isEnabled={isEnabled}>
        <button type="button">Trigger</button>
      </Tooltip>
    );

    const {rerender} = render(renderTooltip(true));
    fireEvent.mouseEnter(screen.getByRole('button', {name: 'Trigger'}));
    act(() => {
      vi.advanceTimersByTime(hoverTime);
    });
    expect(showPopoverMock).toHaveBeenCalledTimes(openCount);

    rerender(renderTooltip(false));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(showPopoverMock).toHaveBeenCalledTimes(openCount);
    expect(hidePopoverMock).toHaveBeenCalledTimes(openCount);

    vi.useRealTimers();
  });

  it('follows the trigger when its element is replaced', async () => {
    const renderButton = (isDisabled: boolean) => (
      <Button
        href="/settings"
        isDisabled={isDisabled}
        label="Settings"
        tooltip="Open settings"
      />
    );
    const {rerender} = render(renderButton(true));
    rerender(renderButton(false));

    const link = screen.getByRole('link', {name: 'Settings'});
    expect(link).toHaveAccessibleDescription('Open settings');
    showPopoverMock.mockClear();
    fireEvent.mouseEnter(link);
    await waitFor(() => expect(showPopoverMock).toHaveBeenCalledOnce());
  });

  it('keeps describing the trigger when its own description changes', () => {
    const renderTooltip = (errorId?: string) => (
      <>
        <Tooltip content="Tooltip text">
          <button aria-describedby={errorId} type="button">
            Trigger
          </button>
        </Tooltip>
        <span id="error">Failed to save</span>
      </>
    );
    const {rerender} = render(renderTooltip());
    const trigger = screen.getByRole('button', {name: 'Trigger'});

    rerender(renderTooltip('error'));
    expect(trigger).toHaveAccessibleDescription('Failed to save Tooltip text');
    rerender(renderTooltip());
    expect(trigger).toHaveAccessibleDescription('Tooltip text');
  });

  it('useTooltip hook attaches to a ref', () => {
    function Fixture(): React.JSX.Element {
      const handleShow = useCallback(() => {}, []);
      const handleHide = useCallback(() => {}, []);
      const tooltip = useTooltip({
        placement: 'above',
        onShow: handleShow,
        onHide: handleHide,
      });

      return (
        <>
          <button
            aria-describedby={tooltip.describedBy}
            ref={tooltip.ref}
            type="button">
            External trigger
          </button>
          {tooltip.renderTooltip('Hook tooltip')}
        </>
      );
    }

    render(<Fixture />);

    expect(
      screen.getByRole('button', {name: 'External trigger'}),
    ).toHaveAttribute('aria-describedby');
  });

  it('keeps tooltip visible during hideDelay', () => {
    vi.useFakeTimers();
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Tooltip content="Tooltip text" delay={0} hideDelay={300}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    fireEvent.mouseEnter(trigger);

    // delay=0 still uses setTimeout(fn, 0); advance to trigger show.
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(showPopoverMock).toHaveBeenCalled();

    fireEvent.mouseLeave(trigger);

    // Tooltip should still be visible before hideDelay elapses.
    vi.advanceTimersByTime(100);
    expect(hidePopoverMock).not.toHaveBeenCalled();

    // After the full hideDelay, it should hide.
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(hidePopoverMock).toHaveBeenCalled();

    vi.useRealTimers();
  });

  it('stays open until the pointer leaves both the trigger and the tooltip', () => {
    vi.useFakeTimers();

    render(
      <Tooltip content="Tooltip text">
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    const tooltip = screen.getByRole('tooltip', {hidden: true});
    const content = screen.getByText('Tooltip text');
    const advance = (ms: number) => {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    };

    fireEvent.mouseEnter(trigger);
    advance(200);
    expect(shim.isPopoverOpen(tooltip)).toBe(true);

    fireEvent.mouseLeave(trigger);
    advance(50);
    fireEvent.mouseEnter(content);
    advance(1000);
    expect(shim.isPopoverOpen(tooltip)).toBe(true);

    fireEvent.mouseLeave(content);
    advance(50);
    fireEvent.mouseEnter(trigger);
    advance(1000);
    expect(shim.isPopoverOpen(tooltip)).toBe(true);

    fireEvent.mouseLeave(trigger);
    advance(100);
    expect(shim.isPopoverOpen(tooltip)).toBe(false);

    vi.useRealTimers();
  });

  it('applies alignment to the tooltip layer', () => {
    render(
      <Tooltip alignment="start" content="Tooltip text" placement="above">
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const tooltip = screen.getByRole('tooltip', {hidden: true});
    const positionArea = tooltip.style.positionArea;
    expect(positionArea).toBe('block-start span-inline-end');
  });

  it('applies contentStyle to the tooltip content area', () => {
    render(
      <Tooltip content="Tooltip text" contentStyle={{maxWidth: 480}}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    expect(screen.getByText('Tooltip text')).toHaveStyle({maxWidth: '480px'});
  });

  it.each([
    ['start', 'silver-me_1'],
    ['end', 'silver-ms_1'],
  ] as const)(
    'uses a logical default gap for placement=%s',
    (placement, expectedClassName) => {
      render(
        <div dir="rtl">
          <Tooltip content="Tooltip text" placement={placement}>
            <button type="button">Trigger</button>
          </Tooltip>
        </div>,
      );

      expect(screen.getByRole('tooltip', {hidden: true})).toHaveClass(
        expectedClassName,
      );
    },
  );
});

describe('Tooltip empty values', () => {
  it('does not open for empty content', async () => {
    showPopoverMock.mockClear();

    render(
      <Tooltip content="" delay={0}>
        <button type="button">Trigger</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole('button', {name: 'Trigger'});
    fireEvent.mouseEnter(trigger);
    fireEvent.focus(trigger);
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(showPopoverMock).not.toHaveBeenCalled();
  });
});

describe('Tooltip focus trigger', () => {
  function ContainerFixture({
    tabIndex,
  }: {
    tabIndex?: number;
  }): React.JSX.Element {
    const tooltip = useTooltip({delay: 0, hideDelay: 0});

    return (
      <>
        <div data-testid="container" ref={tooltip.ref} tabIndex={tabIndex}>
          <button type="button">Inner</button>
        </div>
        <button type="button">Outside</button>
        {tooltip.renderTooltip('Container tooltip')}
      </>
    );
  }

  function focus(element: HTMLElement): void {
    act(() => {
      element.focus();
    });
  }

  beforeEach(shim.reset);

  it('opens when a tabindex="-1" trigger receives focus directly', () => {
    render(<ContainerFixture tabIndex={-1} />);

    focus(screen.getByTestId('container'));

    expect(showPopoverMock).toHaveBeenCalledTimes(1);
  });

  it.each([-1, 0])(
    'stays open while focus moves inside a tabindex=%i trigger',
    tabIndex => {
      render(<ContainerFixture tabIndex={tabIndex} />);

      focus(screen.getByTestId('container'));
      expect(showPopoverMock).toHaveBeenCalledTimes(1);

      focus(screen.getByRole('button', {name: 'Inner'}));
      expect(hidePopoverMock).not.toHaveBeenCalled();

      focus(screen.getByRole('button', {name: 'Outside'}));
      expect(hidePopoverMock).toHaveBeenCalledTimes(1);
    },
  );

  it('ignores focus inside a wrapper that is not tabbable', () => {
    render(<ContainerFixture />);

    focus(screen.getByRole('button', {name: 'Inner'}));
    focus(screen.getByRole('button', {name: 'Outside'}));

    expect(showPopoverMock).not.toHaveBeenCalled();
    expect(hidePopoverMock).not.toHaveBeenCalled();
  });

  it('closes when focus leaves after the trigger loses its tab stop', () => {
    render(<ContainerFixture tabIndex={0} />);

    focus(screen.getByRole('button', {name: 'Inner'}));
    expect(showPopoverMock).toHaveBeenCalledTimes(1);

    // A roving-tabindex owner moves the tab stop away while focus is inside.
    screen.getByTestId('container').setAttribute('tabindex', '-1');

    focus(screen.getByRole('button', {name: 'Outside'}));
    expect(hidePopoverMock).toHaveBeenCalledTimes(1);
  });
});
