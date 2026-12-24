import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import {useRef} from 'react';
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
import {ButtonGroup} from 'components/ButtonGroup/ButtonGroup';
import {Card} from 'components/Card';
import {DialogContext, useDialogContext} from 'components/Dialog/DialogContext';
import {Fieldset} from 'components/Fieldset';
import {InputGroup} from 'components/InputGroup';
import {Layout, LayoutContent, LayoutHeader} from 'components/Layout';
import {Popover} from 'components/Popover/Popover';
import {usePopover} from 'components/Popover/usePopover';
import {TextInput} from 'components/TextInput';
import {SizeContext} from 'internal/SizeContext';
import {assertNonNull} from 'internal/testHelpers';
import type {LayerAlignment, LayerPlacement} from 'internal/useLayer';
import {token} from 'styled-system/tokens';

it('resets Fieldset context for its content', async () => {
  showPopoverMock.mockClear();

  render(
    <Fieldset isReadOnly legend="Outer form">
      <TextInput label="Outer email" onChange={() => {}} value="" />
      <Popover
        content={
          <TextInput label="Popover email" onChange={() => {}} value="" />
        }
        isOpen
        label="Actions">
        <Button label="Open" />
      </Popover>
    </Fieldset>,
  );

  await waitFor(() => {
    expect(showPopoverMock).toHaveBeenCalled();
  });

  const outerInput = screen.getByRole('textbox', {
    name: 'Outer email',
  });
  const popoverInput = screen.getByRole('textbox', {
    hidden: true,
    name: 'Popover email',
  });

  expect(outerInput).toHaveAttribute('readonly');
  expect(popoverInput).not.toHaveAttribute('readonly');
  expect(screen.getByText('Popover email')).toBeInTheDocument();
});

it('keeps a disabled Fieldset disabled in its content', async () => {
  showPopoverMock.mockClear();

  // The native fieldset already disables every native control in the layer, a
  // DOM descendant, so silver-ui controls in it must report disabled as well.
  render(
    <Fieldset isDisabled legend="Outer form">
      <Popover
        content={
          <Fieldset legend="Popover form">
            <TextInput label="Popover email" onChange={() => {}} value="" />
          </Fieldset>
        }
        isOpen
        label="Actions">
        <Button label="Open" />
      </Popover>
    </Fieldset>,
  );

  await waitFor(() => {
    expect(showPopoverMock).toHaveBeenCalled();
  });

  // toBeDisabled() is satisfied by the outer native fieldset alone; the
  // attributes show that the components read the disabled state themselves.
  expect(
    screen.getByRole('group', {hidden: true, name: 'Popover form'}),
    // eslint-disable-next-line jest-dom-ya/prefer-enabled-disabled -- checks the component's own attribute, not the inherited state
  ).toHaveAttribute('disabled');
  expect(
    screen.getByRole('textbox', {hidden: true, name: 'Popover email'}),
    // eslint-disable-next-line jest-dom-ya/prefer-enabled-disabled -- checks the component's own attribute, not the inherited state
  ).toHaveAttribute('disabled');
});

it('resets InputGroup context for its content', async () => {
  showPopoverMock.mockClear();

  render(
    <InputGroup isDisabled label="Outer group" size="lg">
      <Popover
        content={
          <TextInput label="Popover email" onChange={() => {}} value="" />
        }
        isOpen
        label="Actions">
        <Button label="Open" />
      </Popover>
    </InputGroup>,
  );

  await waitFor(() => {
    expect(showPopoverMock).toHaveBeenCalled();
  });

  const popoverInput = screen.getByRole('textbox', {
    hidden: true,
    name: 'Popover email',
  });

  expect(popoverInput).toBeEnabled();
  expect(screen.getByText('Popover email')).toBeInTheDocument();
});

it('resets ButtonGroup context for its content', async () => {
  showPopoverMock.mockClear();

  render(
    <ButtonGroup isDisabled label="Outer actions" size="lg">
      <Popover
        content={<Button label="Popover action" />}
        isOpen
        label="Actions">
        <Button label="Open" />
      </Popover>
    </ButtonGroup>,
  );

  await waitFor(() => {
    expect(showPopoverMock).toHaveBeenCalled();
  });

  const popoverButton = screen.getByRole('button', {
    hidden: true,
    name: 'Popover action',
  });

  expect(popoverButton).toBeEnabled();
  expect(popoverButton).toHaveClass('silver-h_component.md');
});

const showPopoverMock = vi.fn();
const hidePopoverMock = vi.fn();

// jsdom lacks a ToggleEvent constructor; fake the `newState` the layer reads.
function closeToggleEvent(): Event {
  const event = new Event('toggle');
  Object.assign(event, {newState: 'closed', oldState: 'open'});
  return event;
}

async function nextAnimationFrame(): Promise<void> {
  await new Promise(resolve => {
    requestAnimationFrame(() => resolve(undefined));
  });
}

// The native popover element carries the `toggle` listener but has no
// accessible role to query by, so reach for the `[popover]` attribute directly.
function getPopoverElement(): HTMLElement {
  return assertNonNull(document.querySelector<HTMLElement>('[popover]'));
}

function getStyleProperty(element: HTMLElement, property: string): string {
  const style = element.style as unknown as Record<string, string | undefined>;
  return style[property] ?? '';
}

const positionAreaCases = [
  ['above', 'start', 'block-start span-inline-end', 'ltr'],
  ['above', 'center', 'block-start', 'rtl'],
  ['above', 'end', 'block-start span-inline-start', 'ltr'],
  ['below', 'start', 'block-end span-inline-end', 'rtl'],
  ['below', 'center', 'block-end', 'ltr'],
  ['below', 'end', 'block-end span-inline-start', 'rtl'],
  ['start', 'start', 'inline-start span-block-end', 'ltr'],
  ['start', 'center', 'inline-start center', 'rtl'],
  ['start', 'end', 'inline-start span-block-start', 'ltr'],
  ['end', 'start', 'inline-end span-block-end', 'rtl'],
  ['end', 'center', 'inline-end center', 'ltr'],
  ['end', 'end', 'inline-end span-block-start', 'rtl'],
] as const satisfies ReadonlyArray<
  readonly [LayerPlacement, LayerAlignment, string, 'ltr' | 'rtl']
>;

beforeAll(() => {
  HTMLElement.prototype.showPopover = showPopoverMock;
  HTMLElement.prototype.hidePopover = hidePopoverMock;
});

afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
});

describe('Popover', () => {
  it('starts a new size cascade for its content', () => {
    render(
      <SizeContext value="lg">
        <Popover
          content={
            <>
              <Button label="Default overlay action" />
              <Button label="Small overlay action" size="sm" />
            </>
          }
          label="Actions">
          <Button label="Open" />
        </Popover>
      </SizeContext>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));

    expect(screen.getByRole('button', {name: 'Open'})).toHaveClass(
      'silver-h_component.lg',
    );
    expect(
      screen.getByRole('button', {
        hidden: true,
        name: 'Default overlay action',
      }),
    ).toHaveClass('silver-h_component.md');
    expect(
      screen.getByRole('button', {
        hidden: true,
        name: 'Small overlay action',
      }),
    ).toHaveClass('silver-h_component.sm');
  });

  it.each(positionAreaCases)(
    'maps placement=%s and alignment=%s to %s under dir=%s',
    (placement, alignment, expectedPositionArea, direction) => {
      render(
        <div dir={direction}>
          <Popover
            alignment={alignment}
            content={<div>Popover content</div>}
            label="Actions"
            placement={placement}>
            <Button label="Open" />
          </Popover>
        </div>,
      );

      const positionArea = getPopoverElement().style.positionArea;
      expect(positionArea).toBe(expectedPositionArea);
      expect(positionArea).not.toMatch(
        /\b(?:top|bottom|left|right|span-top|span-bottom|span-left|span-right)\b/,
      );
    },
  );

  it.each([
    ['start', 'silver-me_1'],
    ['end', 'silver-ms_1'],
  ] as const)(
    'uses a logical default gap for placement=%s',
    (placement, expectedClassName) => {
      render(
        <div dir="rtl">
          <Popover
            content={<div>Popover content</div>}
            label="Actions"
            placement={placement}>
            <Button label="Open" />
          </Popover>
        </div>,
      );

      expect(getPopoverElement()).toHaveClass(expectedClassName);
    },
  );

  it('attaches dialog trigger attributes to a button child', () => {
    render(
      <Popover content={<div>Popover content</div>} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    const trigger = screen.getByRole('button', {name: 'Open'});
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-controls');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('supplies its anchor as the native popover source', () => {
    showPopoverMock.mockClear();
    render(
      <Popover content={<div>Popover content</div>} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    const trigger = screen.getByRole('button', {name: 'Open'});
    fireEvent.click(trigger);

    // eslint-disable-next-line testing-library/no-node-access -- Popover intentionally anchors the wrapper around arbitrary trigger content
    const source = trigger.parentElement;
    expect(showPopoverMock).toHaveBeenCalledWith({source});
  });

  it('preserves the positioning anchor across open-state updates', () => {
    function Fixture(): React.JSX.Element {
      const anchorRef = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={anchorRef} type="button">
            Toggle
          </button>
          <Popover
            anchorRef={anchorRef}
            content={<div>Popover content</div>}
            label="Actions"
          />
        </>
      );
    }

    render(<Fixture />);

    const trigger = screen.getByRole('button', {name: 'Toggle'});
    const anchorName = getStyleProperty(trigger, 'anchorName');
    const assignedAnchorNames: string[] = [];
    expect(anchorName).not.toBe('');

    Object.defineProperty(trigger.style, 'anchorName', {
      configurable: true,
      get: () => anchorName,
      set: (value: string) => assignedAnchorNames.push(value),
    });

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    expect(assignedAnchorNames).not.toContain('');
  });

  it('anchors to an ancestor anchorRef and keeps it across open-state updates', () => {
    function Fixture({isOpen}: {isOpen: boolean}): React.JSX.Element {
      const anchorRef = useRef<HTMLDivElement>(null);
      return (
        <div data-testid="anchor" ref={anchorRef}>
          <Popover
            anchorRef={anchorRef}
            content={<div>Popover content</div>}
            isOpen={isOpen}
            label="Actions"
          />
        </div>
      );
    }

    const {rerender} = render(<Fixture isOpen={false} />);

    // React attaches an ancestor's ref only after this Popover's layout
    // effects have run, so the anchor must not depend on the layout phase.
    const anchor = screen.getByTestId('anchor');
    const anchorName = getStyleProperty(anchor, 'anchorName');
    expect(anchorName).not.toBe('');
    expect(getStyleProperty(getPopoverElement(), 'positionAnchor')).toBe(
      anchorName,
    );

    const assignedAnchorNames: string[] = [];
    Object.defineProperty(anchor.style, 'anchorName', {
      configurable: true,
      get: () => anchorName,
      set: (value: string) => assignedAnchorNames.push(value),
    });

    rerender(<Fixture isOpen />);
    expect(showPopoverMock).toHaveBeenCalled();
    rerender(<Fixture isOpen={false} />);

    expect(assignedAnchorNames).not.toContain('');
  });

  it('preserves another layer anchor when a shared trigger detaches', () => {
    function Fixture({hasSecond}: {hasSecond: boolean}): React.JSX.Element {
      const anchorRef = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={anchorRef} type="button">
            Shared trigger
          </button>
          <Popover
            anchorRef={anchorRef}
            content={<div>First content</div>}
            label="First"
          />
          {hasSecond ? (
            <Popover
              anchorRef={anchorRef}
              content={<div>Second content</div>}
              label="Second"
            />
          ) : null}
        </>
      );
    }

    const {rerender} = render(<Fixture hasSecond />);
    const trigger = screen.getByRole('button', {name: 'Shared trigger'});
    const initialAnchorNames = getStyleProperty(trigger, 'anchorName').split(
      ', ',
    );
    expect(initialAnchorNames).toHaveLength(2);

    rerender(<Fixture hasSecond={false} />);

    const remainingAnchorName = getStyleProperty(trigger, 'anchorName');
    expect(initialAnchorNames).toContain(remainingAnchorName);
    expect(remainingAnchorName).not.toBe('');
    expect(getStyleProperty(getPopoverElement(), 'positionAnchor')).toBe(
      remainingAnchorName,
    );
  });

  it('applies offsetX/offsetY as logical margins toward the trigger', () => {
    render(
      <Popover
        content={<div>Popover content</div>}
        label="Actions"
        offsetX={8}
        offsetY={4}
        placement="below">
        <Button label="Open" />
      </Popover>,
    );

    const style = getPopoverElement().getAttribute('style') ?? '';
    // `below` placement: the gap sits on the block-start edge (toward the
    // trigger above) and the inline-start edge.
    expect(style).toContain('margin-block-start: 4px');
    expect(style).toContain('margin-inline-start: 8px');
  });

  it('puts the inline gap on the trigger-facing edge so it flips with placement', () => {
    // `end`: gap on its inline-start edge. When `position-try` flips it to
    // `start`, that margin flips to inline-end, keeping the gap between the
    // popover and trigger.
    const {unmount} = render(
      <Popover
        content={<div>Popover content</div>}
        label="Actions"
        offsetX={6}
        placement="end">
        <Button label="Open" />
      </Popover>,
    );
    expect(getPopoverElement().getAttribute('style') ?? '').toContain(
      'margin-inline-start: 6px',
    );
    unmount();

    // `start`: gap on the opposite (inline-end) edge.
    render(
      <Popover
        content={<div>Popover content</div>}
        label="Actions"
        offsetX={6}
        placement="start">
        <Button label="Open" />
      </Popover>,
    );
    expect(getPopoverElement().getAttribute('style') ?? '').toContain(
      'margin-inline-end: 6px',
    );
  });

  it('puts the block gap on the trigger-facing edge for above placement', () => {
    render(
      <Popover
        content={<div>Popover content</div>}
        label="Actions"
        offsetY={5}
        placement="above">
        <Button label="Open" />
      </Popover>,
    );

    expect(getPopoverElement().getAttribute('style') ?? '').toContain(
      'margin-block-end: 5px',
    );
  });

  it('omits the gap margins when no offset is provided', () => {
    render(
      <Popover content={<div>Popover content</div>} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    const style = getPopoverElement().getAttribute('style') ?? '';
    expect(style).not.toContain('margin-block');
    expect(style).not.toContain('margin-inline');
  });

  it('opens when the trigger is clicked', async () => {
    showPopoverMock.mockClear();

    render(
      <Popover content={<div>Popover content</div>} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalled();
    });
  });

  it('closes when the trigger is clicked again', async () => {
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Popover content={<div>Popover content</div>} label="Actions">
        <Button label="Toggle" />
      </Popover>,
    );

    const trigger = screen.getByRole('button', {name: 'Toggle'});
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalled();
    });

    fireEvent.click(trigger);

    await waitFor(() => {
      expect(hidePopoverMock).toHaveBeenCalled();
    });
  });

  it('does not reopen when a trigger click follows a light-dismiss close', async () => {
    showPopoverMock.mockClear();

    render(
      <Popover content={<div>Popover content</div>} label="Actions">
        <Button label="Toggle" />
      </Popover>,
    );

    const trigger = screen.getByRole('button', {name: 'Toggle'});
    fireEvent.click(trigger);
    await waitFor(() => expect(showPopoverMock).toHaveBeenCalledTimes(1));

    // Native light dismiss: the browser closes the popover (firing `toggle`)
    // before the trigger's own click handler runs in the same gesture.
    fireEvent(getPopoverElement(), closeToggleEvent());
    fireEvent.click(trigger);

    // The guard must swallow that click so the popover stays closed.
    expect(showPopoverMock).toHaveBeenCalledTimes(1);
  });

  it('reopens on a later trigger click once the dismiss frame passes', async () => {
    showPopoverMock.mockClear();

    render(
      <Popover content={<div>Popover content</div>} label="Actions">
        <Button label="Toggle" />
      </Popover>,
    );

    const trigger = screen.getByRole('button', {name: 'Toggle'});
    fireEvent.click(trigger);
    await waitFor(() => expect(showPopoverMock).toHaveBeenCalledTimes(1));

    fireEvent(getPopoverElement(), closeToggleEvent());

    // The guard clears on the next animation frame, so a genuine later click
    // opens the popover again.
    await nextAnimationFrame();
    fireEvent.click(trigger);

    await waitFor(() => expect(showPopoverMock).toHaveBeenCalledTimes(2));
  });

  it('supports controlled isOpen', async () => {
    showPopoverMock.mockClear();

    const {rerender} = render(
      <Popover content={<div>Content</div>} isOpen={false} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    expect(showPopoverMock).not.toHaveBeenCalled();

    rerender(
      <Popover content={<div>Content</div>} isOpen label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    await waitFor(() => {
      expect(showPopoverMock).toHaveBeenCalled();
    });
  });

  it('does not open when isEnabled is false', () => {
    showPopoverMock.mockClear();

    render(
      <Popover content={<div>Content</div>} isEnabled={false} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));
    expect(showPopoverMock).not.toHaveBeenCalled();
  });

  it('attaches to an external anchor ref', () => {
    function Fixture(): React.JSX.Element {
      const ref = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={ref} type="button">
            External
          </button>
          <Popover
            anchorRef={ref}
            content={<div>External content</div>}
            label="External actions"
          />
        </>
      );
    }

    render(<Fixture />);

    expect(screen.getByRole('button', {name: 'External'})).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
  });

  it('applies className, style, and data-testid to the content', () => {
    render(
      <Popover
        className="custom-popover"
        content={<div>Content</div>}
        data-testid="popover"
        label="Actions"
        style={{color: 'red'}}>
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));

    const popover = screen.getByTestId('popover');
    expect(popover).toHaveClass('custom-popover');
    expect(popover).toHaveStyle({color: 'rgb(255, 0, 0)'});
  });

  it('renders an auto (light-dismiss) popover when isDismissable defaults', () => {
    render(
      <Popover content={<div>Content</div>} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    expect(getPopoverElement()).toHaveAttribute('popover', 'auto');
  });

  it('renders a manual popover when isDismissable is false', () => {
    render(
      <Popover
        content={<div>Content</div>}
        isDismissable={false}
        label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    expect(getPopoverElement()).toHaveAttribute('popover', 'manual');
  });

  it('moves focus to the first focusable element when opened', async () => {
    showPopoverMock.mockClear();

    render(
      <Popover content={<button type="button">Inside</button>} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));

    // The popover content is `display:none` until shown (and `showPopover` is
    // mocked), so query it with `hidden: true`. Focus still moves to it.
    await waitFor(() =>
      expect(
        screen.getByRole('button', {hidden: true, name: 'Inside'}),
      ).toHaveFocus(),
    );
  });

  it('restores focus after Escape closes a popover that moved focus', async () => {
    render(
      <Popover content={<button type="button">Inside</button>} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    const trigger = screen.getByRole('button', {name: 'Open'});
    trigger.focus();
    fireEvent.click(trigger);

    await waitFor(() =>
      expect(
        screen.getByRole('button', {hidden: true, name: 'Inside'}),
      ).toHaveFocus(),
    );

    fireEvent.keyDown(document, {key: 'Escape'});

    expect(trigger).toHaveFocus();
  });

  it('keeps focus on an outside control that light dismiss moved it to', async () => {
    render(
      <>
        <Popover
          content={<button type="button">Inside</button>}
          label="Actions">
          <Button label="Open" />
        </Popover>
        <Button label="Elsewhere" />
      </>,
    );

    const trigger = screen.getByRole('button', {name: 'Open'});
    trigger.focus();
    fireEvent.click(trigger);
    await waitFor(() =>
      expect(
        screen.getByRole('button', {hidden: true, name: 'Inside'}),
      ).toHaveFocus(),
    );

    const elsewhere = screen.getByRole('button', {name: 'Elsewhere'});
    elsewhere.focus();
    fireEvent(getPopoverElement(), closeToggleEvent());

    expect(elsewhere).toHaveFocus();
  });

  it('leaves focus alone when opening did not move focus', async () => {
    render(
      <>
        <Popover
          content={<div>Nothing focusable</div>}
          hasCloseButton={false}
          label="Actions">
          <Button label="Open" />
        </Popover>
        <Button label="Elsewhere" />
      </>,
    );

    const trigger = screen.getByRole('button', {name: 'Open'});
    trigger.focus();
    fireEvent.click(trigger);
    await nextAnimationFrame();

    const elsewhere = screen.getByRole('button', {name: 'Elsewhere'});
    elsewhere.focus();
    fireEvent(getPopoverElement(), closeToggleEvent());

    expect(elsewhere).toHaveFocus();
  });

  it('does not move focus when hasAutoFocus is false', async () => {
    showPopoverMock.mockClear();

    render(
      <Popover
        content={<button type="button">Inside</button>}
        hasAutoFocus={false}
        label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    const trigger = screen.getByRole('button', {name: 'Open'});
    trigger.focus();
    fireEvent.click(trigger);

    // Give the auto-focus animation frame a chance to run before asserting it
    // did not steal focus.
    await nextAnimationFrame();
    expect(
      screen.getByRole('button', {hidden: true, name: 'Inside'}),
    ).not.toHaveFocus();
  });

  it('renders a keyboard-accessible close button that hides the popover', async () => {
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Popover content={<div>Content</div>} label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));
    await waitFor(() => expect(showPopoverMock).toHaveBeenCalled());

    fireEvent.click(
      screen.getByRole('button', {hidden: true, name: 'Close popover'}),
    );
    await waitFor(() => expect(hidePopoverMock).toHaveBeenCalled());
  });

  it('integrates its close action into LayoutHeader', async () => {
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();

    render(
      <Popover
        content={
          <Layout
            content={<LayoutContent>Content</LayoutContent>}
            header={<LayoutHeader title="Details" />}
            height="auto"
          />
        }
        label="Details">
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));
    await waitFor(() => expect(showPopoverMock).toHaveBeenCalled());

    const closeButton = screen.getByRole('button', {
      hidden: true,
      name: 'Close',
    });
    expect(closeButton).toHaveClass('silver-mbs_-2');

    fireEvent.click(closeButton);
    await waitFor(() => expect(hidePopoverMock).toHaveBeenCalled());
  });

  it('does not add a LayoutHeader close action when close buttons are disabled', () => {
    render(
      <Popover
        content={<LayoutHeader title="Details" />}
        hasCloseButton={false}
        label="Details">
        <Button label="Open" />
      </Popover>,
    );

    expect(
      screen.queryByRole('button', {hidden: true, name: 'Close'}),
    ).not.toBeInTheDocument();
  });

  it('honors a custom closeButtonLabel', () => {
    render(
      <Popover
        closeButtonLabel="Dismiss"
        content={<div>Content</div>}
        label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));

    expect(
      screen.getByRole('button', {hidden: true, name: 'Dismiss'}),
    ).toBeInTheDocument();
  });

  it('omits the close button when hasCloseButton is false', () => {
    render(
      <Popover
        content={<div>Content</div>}
        hasCloseButton={false}
        label="Actions">
        <Button label="Open" />
      </Popover>,
    );

    expect(
      screen.queryByRole('button', {hidden: true, name: 'Close popover'}),
    ).not.toBeInTheDocument();
  });

  it('exposes a menu role on the content and trigger when role is "menu"', () => {
    render(
      <Popover content={<div>Content</div>} label="Actions" role="menu">
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));

    expect(screen.getByRole('button', {name: 'Open'})).toHaveAttribute(
      'aria-haspopup',
      'menu',
    );
    expect(screen.getByRole('menu', {hidden: true})).toBeInTheDocument();
  });

  it('hands trigger props to a function child without wrapping it', () => {
    render(
      <Popover
        aria-labelledby="row"
        content="Details"
        hasAutoFocus={false}
        hasCloseButton={false}>
        {props => (
          <div {...props} id="row" role="button" tabIndex={0}>
            Row
            <button type="button">Nested</button>
          </div>
        )}
      </Popover>,
    );

    const row = screen.getByRole('button', {name: /Row/});
    // eslint-disable-next-line testing-library/no-node-access -- the absence of a wrapper has no accessible signal
    expect(row.nextElementSibling).toBe(getPopoverElement());
    expect(row).toHaveAttribute('aria-haspopup', 'dialog');
    expect(row).toHaveAttribute('aria-expanded', 'false');
    expect(getStyleProperty(row, 'anchorName')).not.toBe('');
    expect(getStyleProperty(getPopoverElement(), 'positionAnchor')).toBe(
      getStyleProperty(row, 'anchorName'),
    );

    fireEvent.keyDown(row, {key: 'Enter'});
    expect(row).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', {hidden: true})).toHaveAttribute(
      'aria-labelledby',
      'row',
    );

    // Keys pressed in a nested control are left to that control.
    fireEvent.keyDown(screen.getByRole('button', {name: 'Nested'}), {
      key: ' ',
    });
    expect(row).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyDown(row, {key: ' '});
    expect(row).toHaveAttribute('aria-expanded', 'false');
  });

  it('applies padding to the content', () => {
    render(
      <Popover
        content={<div>Content</div>}
        data-testid="popover"
        label="Actions"
        padding={4}>
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));

    expect(screen.getByTestId('popover')).toHaveStyle({
      padding: token('spacing.4'),
    });
  });

  it('forwards ref to the content element', () => {
    const ref = vi.fn<(el: HTMLDivElement | null) => void>();

    render(
      <Popover content={<div>Content</div>} label="Actions" ref={ref}>
        <Button label="Open" />
      </Popover>,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Open'}));

    expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement));
  });
});

describe('usePopover isLazy', () => {
  function PopoverHarness({isLazy}: {isLazy?: boolean}) {
    const popover = usePopover({isLazy, label: 'Harness popover'});
    return (
      <>
        <button
          data-testid="harness-trigger"
          onClick={popover.toggle}
          ref={popover.triggerRef}
          type="button"
          {...popover.triggerProps}>
          Open
        </button>
        {popover.render(<div data-testid="harness-content">Content</div>)}
      </>
    );
  }

  it('mounts content while closed with isLazy false', () => {
    render(<PopoverHarness isLazy={false} />);

    expect(screen.getByTestId('harness-content')).toBeInTheDocument();
  });

  it('defers content until first open by default, then keeps it mounted', () => {
    render(<PopoverHarness />);

    expect(screen.queryByTestId('harness-content')).not.toBeInTheDocument();

    const trigger = screen.getByTestId('harness-trigger');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('harness-content')).toBeInTheDocument();

    // Light dismiss closes the popover; the content stays mounted so its state
    // survives a reopen exactly as it would without `isLazy`.
    fireEvent(getPopoverElement(), closeToggleEvent());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('harness-content')).toBeInTheDocument();
  });
});

describe('usePopover dismissal protection', () => {
  function ContextOpener() {
    const dialog = useDialogContext();
    return (
      <button onClick={() => dialog?.onOpenChange(true)} type="button">
        Context open
      </button>
    );
  }

  function Fixture({
    isAutoFocusSkipped = false,
  }: {
    isAutoFocusSkipped?: boolean;
  }) {
    const popover = usePopover({isLazy: false, label: 'Actions'});
    return (
      <>
        <button
          onClick={() => popover.show({isAutoFocusSkipped})}
          ref={popover.triggerRef}
          type="button"
          {...popover.triggerProps}>
          Show
        </button>
        <button onClick={popover.toggle} type="button">
          Toggle
        </button>
        {popover.render(<ContextOpener />)}
      </>
    );
  }

  it.each(['Show', 'Toggle', 'Context open'])(
    'blocks %s during dismissal and allows it after the next frame',
    async name => {
      showPopoverMock.mockClear();
      render(<Fixture />);
      const trigger = screen.getByRole('button', {name: 'Show'});
      const opener = screen.getByRole('button', {hidden: true, name});
      fireEvent.click(trigger);
      expect(showPopoverMock).toHaveBeenCalledTimes(1);

      act(() => {
        getPopoverElement().dispatchEvent(closeToggleEvent());
        opener.click();
      });
      expect(showPopoverMock).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      // Also exercise the updated callbacks after React commits the close.
      fireEvent.click(opener);
      expect(showPopoverMock).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      await nextAnimationFrame();
      fireEvent.click(opener);
      expect(showPopoverMock).toHaveBeenCalledTimes(2);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    },
  );

  it.each([false, true])(
    'preserves isAutoFocusSkipped=%s on a later show after dismissal',
    async isAutoFocusSkipped => {
      showPopoverMock.mockClear();
      const {rerender} = render(
        <Fixture isAutoFocusSkipped={!isAutoFocusSkipped} />,
      );
      const trigger = screen.getByRole('button', {name: 'Show'});
      trigger.focus();
      fireEvent.click(trigger);
      await nextAnimationFrame();

      act(() => {
        getPopoverElement().dispatchEvent(closeToggleEvent());
        trigger.click();
      });
      expect(showPopoverMock).toHaveBeenCalledTimes(1);

      await nextAnimationFrame();
      rerender(<Fixture isAutoFocusSkipped={isAutoFocusSkipped} />);
      trigger.focus();
      fireEvent.click(trigger);
      await nextAnimationFrame();

      expect(showPopoverMock).toHaveBeenCalledTimes(2);
      const contentButton = screen.getByRole('button', {
        hidden: true,
        name: 'Context open',
      });
      expect(isAutoFocusSkipped ? trigger : contentButton).toHaveFocus();
    },
  );
});

describe('usePopover anchorRef', () => {
  function Fixture({
    hasAnchor = true,
    hasTrigger = true,
  }: {
    hasAnchor?: boolean;
    hasTrigger?: boolean;
  }) {
    const anchorRef = useRef<HTMLDivElement>(null);
    const popover = usePopover({
      anchorRef,
      isDismissable: false,
      label: 'Details',
    });
    return (
      <>
        {hasTrigger ? (
          <button
            onClick={popover.toggle}
            ref={popover.triggerRef}
            type="button"
            {...popover.triggerProps}>
            Trigger
          </button>
        ) : null}
        <button onClick={() => popover.show()} type="button">
          Show
        </button>
        <button onClick={popover.hide} type="button">
          Hide
        </button>
        <button
          onClick={() => {
            anchorRef.current = screen.getByTestId<HTMLDivElement>('second');
            popover.show();
          }}
          type="button">
          Show on second
        </button>
        {hasAnchor ? <div data-testid="first" ref={anchorRef} /> : null}
        <div data-testid="second" />
        {popover.render(<button type="button">Content action</button>)}
      </>
    );
  }

  function getAnchorName(element: HTMLElement): string {
    return getStyleProperty(element, 'anchorName');
  }

  function getPositionAnchor(): string {
    return getStyleProperty(getPopoverElement(), 'positionAnchor');
  }

  beforeEach(() => {
    showPopoverMock.mockClear();
    hidePopoverMock.mockClear();
  });

  it('positions on the anchor and keeps toggle and ARIA on the trigger', () => {
    render(<Fixture />);
    const trigger = screen.getByRole('button', {name: 'Trigger'});
    const anchor = screen.getByTestId('first');

    fireEvent.click(trigger);

    expect(getAnchorName(anchor)).toBe(getPositionAnchor());
    expect(getAnchorName(trigger)).toBe('');
    expect(showPopoverMock).toHaveBeenCalledWith({source: trigger});
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', getPopoverElement().id);
    expect(anchor).not.toHaveAttribute('aria-expanded');
    expect(anchor).not.toHaveAttribute('aria-controls');
    expect(anchor).not.toHaveAttribute('aria-haspopup');

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('positions on the trigger while the anchor ref is empty', () => {
    render(<Fixture hasAnchor={false} />);
    const trigger = screen.getByRole('button', {name: 'Trigger'});

    fireEvent.click(trigger);

    expect(showPopoverMock).toHaveBeenCalledTimes(1);
    expect(getAnchorName(trigger)).toBe(getPositionAnchor());
  });

  it('moves the open popover when shown on another anchor', () => {
    render(<Fixture />);
    fireEvent.click(screen.getByRole('button', {name: 'Show'}));
    fireEvent.click(screen.getByRole('button', {name: 'Show on second'}));

    expect(getAnchorName(screen.getByTestId('first'))).toBe('');
    expect(getAnchorName(screen.getByTestId('second'))).toBe(
      getPositionAnchor(),
    );
    expect(showPopoverMock).toHaveBeenCalledTimes(1);
    expect(hidePopoverMock).not.toHaveBeenCalled();
  });

  it('opens on the anchor without a trigger', () => {
    render(<Fixture hasTrigger={false} />);
    fireEvent.click(screen.getByRole('button', {name: 'Show'}));

    const anchor = screen.getByTestId('first');
    expect(getAnchorName(anchor)).toBe(getPositionAnchor());
    expect(showPopoverMock).toHaveBeenCalledWith({source: anchor});
  });

  it('waits for the anchor when shown without a trigger', () => {
    const {rerender} = render(<Fixture hasAnchor={false} hasTrigger={false} />);
    fireEvent.click(screen.getByRole('button', {name: 'Show'}));
    expect(showPopoverMock).not.toHaveBeenCalled();

    rerender(<Fixture hasTrigger={false} />);
    expect(showPopoverMock).toHaveBeenCalledTimes(1);
    expect(getAnchorName(screen.getByTestId('first'))).toBe(
      getPositionAnchor(),
    );
  });

  it('moves an open popover once its replaced anchor mounts', () => {
    const {rerender} = render(<Fixture hasTrigger={false} />);
    const show = screen.getByRole('button', {name: 'Show'});
    fireEvent.click(show);
    rerender(<Fixture hasAnchor={false} hasTrigger={false} />);
    fireEvent.click(show);

    rerender(<Fixture hasTrigger={false} />);
    expect(getAnchorName(screen.getByTestId('first'))).toBe(
      getPositionAnchor(),
    );
    expect(showPopoverMock).toHaveBeenCalledTimes(1);
  });

  it('cancels a waiting move when dismissed', () => {
    const {rerender} = render(<Fixture hasTrigger={false} />);
    const show = screen.getByRole('button', {name: 'Show'});
    fireEvent.click(show);
    rerender(<Fixture hasAnchor={false} hasTrigger={false} />);
    fireEvent.click(show);
    fireEvent(getPopoverElement(), closeToggleEvent());

    rerender(<Fixture hasTrigger={false} />);
    expect(showPopoverMock).toHaveBeenCalledTimes(1);
  });

  it('cancels a waiting show when hidden', () => {
    const {rerender} = render(<Fixture hasAnchor={false} hasTrigger={false} />);
    fireEvent.click(screen.getByRole('button', {name: 'Show'}));
    fireEvent.click(screen.getByRole('button', {name: 'Hide'}));

    rerender(<Fixture hasTrigger={false} />);
    expect(showPopoverMock).not.toHaveBeenCalled();
  });

  it('cancels a waiting controlled Popover when isOpen becomes false', () => {
    function Controlled({
      hasAnchor,
      isOpen,
    }: {
      hasAnchor: boolean;
      isOpen: boolean;
    }) {
      const anchorRef = useRef<HTMLDivElement>(null);
      return (
        <>
          {hasAnchor ? <div ref={anchorRef} /> : null}
          <Popover
            anchorRef={anchorRef}
            content="Content"
            isOpen={isOpen}
            label="Details"
          />
        </>
      );
    }

    const {rerender} = render(<Controlled hasAnchor={false} isOpen />);
    rerender(<Controlled hasAnchor={false} isOpen={false} />);
    rerender(<Controlled hasAnchor isOpen={false} />);
    expect(showPopoverMock).not.toHaveBeenCalled();
  });

  it.each([
    {expected: 'Trigger', hasTrigger: true},
    {expected: 'Show', hasTrigger: false},
  ])(
    'returns focus to $expected when hasTrigger=$hasTrigger',
    async ({expected, hasTrigger}) => {
      render(<Fixture hasTrigger={hasTrigger} />);
      const opener = screen.getByRole('button', {name: 'Show'});
      opener.focus();
      fireEvent.click(opener);
      await waitFor(() => {
        expect(
          screen.getByRole('button', {hidden: true, name: 'Content action'}),
        ).toHaveFocus();
      });

      fireEvent.click(screen.getByRole('button', {name: 'Hide'}));
      expect(screen.getByRole('button', {name: expected})).toHaveFocus();
    },
  );

  it('removes its anchor name when unmounted', () => {
    const anchor = document.createElement('div');
    const {unmount} = renderHook(() =>
      usePopover({anchorRef: {current: anchor}, label: 'Details'}),
    );
    expect(getAnchorName(anchor)).not.toBe('');

    unmount();
    expect(getAnchorName(anchor)).toBe('');
  });
});

it('prefers the requested initial focus target over the first button', async () => {
  render(
    <Popover
      content={
        <>
          <button type="button">First</button>
          <button type="button">Second</button>
        </>
      }
      getInitialFocus={() => screen.getByText('Second')}
      isOpen
    />,
  );
  await waitFor(() => expect(screen.getByText('Second')).toHaveFocus());
});

it('does not repeat initial focus on rerender with a fresh callback', async () => {
  function Example() {
    return (
      <Popover
        content={
          <>
            <button type="button">First</button>
            <button type="button">Second</button>
          </>
        }
        getInitialFocus={() => screen.getByText('First')}
        isOpen
      />
    );
  }
  const {rerender} = render(<Example />);
  await waitFor(() => expect(screen.getByText('First')).toHaveFocus());
  screen.getByText('Second').focus();
  rerender(<Example />);
  await act(async () => {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  });
  expect(screen.getByText('Second')).toHaveFocus();
});

it('falls back to the first focusable element when the initial focus target cannot take focus', async () => {
  render(
    <Popover
      content={
        <>
          <button type="button">First</button>
          <button disabled type="button">
            Unfocusable
          </button>
        </>
      }
      getInitialFocus={() => screen.getByText('Unfocusable')}
      isOpen
    />,
  );
  await waitFor(() => expect(screen.getByText('First')).toHaveFocus());
});

describe('Popover accessible name', () => {
  it.each([undefined, '  '])(
    'uses the LayoutHeader title for label %s',
    label => {
      render(
        <Popover
          content={<Layout header={<LayoutHeader title="Details" />} />}
          isOpen
          label={label}
        />,
      );
      const dialog = screen.getByRole('dialog', {hidden: true});
      expect(dialog).not.toHaveAttribute('aria-label');
      expect(dialog).toHaveAccessibleName('Details');
    },
  );

  it('keeps the title and close action inside a Card', () => {
    render(
      <Popover
        content={
          <Card>
            <Layout header={<LayoutHeader title="Card surface" />} />
          </Card>
        }
        isOpen
      />,
    );
    expect(screen.getByRole('dialog', {hidden: true})).toHaveAccessibleName(
      'Card surface',
    );
    expect(
      screen.getByRole('button', {hidden: true, name: 'Close'}),
    ).toBeInTheDocument();
  });

  it('respects explicit labels and does not label menus from headings', () => {
    const {rerender} = render(
      <Popover
        content={<LayoutHeader title="Details" />}
        isOpen
        label="Activity"
      />,
    );
    const dialog = screen.getByRole('dialog', {hidden: true});
    expect(dialog).toHaveAccessibleName('Activity');
    expect(dialog).not.toHaveAttribute('aria-labelledby');
    rerender(
      <Popover content={<LayoutHeader title="Details" />} isOpen role="menu" />,
    );
    expect(screen.getByRole('menu', {hidden: true})).not.toHaveAttribute(
      'aria-labelledby',
    );
  });

  it('preserves the surrounding public dialog context without a close action', () => {
    const outer = {titleId: 'outer', onOpenChange: vi.fn()};
    function Probe() {
      return <span>{useDialogContext()?.titleId}</span>;
    }
    render(
      <DialogContext value={outer}>
        <Popover content={<Probe />} hasCloseButton={false} isOpen />
      </DialogContext>,
    );
    expect(screen.getByText('outer')).toBeInTheDocument();
    expect(screen.getByRole('dialog', {hidden: true})).not.toHaveAttribute(
      'aria-labelledby',
    );
  });
});
