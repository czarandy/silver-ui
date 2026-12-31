import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {createRef, type SyntheticEvent} from 'react';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {iconRecipe} from 'components/Icon/Icon.recipe';
import {InfoTip} from 'components/InfoTip';
import {infoTipRecipe} from 'components/InfoTip/InfoTip.recipe';
import {assertNonNull, createPopoverFocusShim} from 'internal/testHelpers';
import {useEscapeDismiss} from 'internal/useEscapeDismiss';

const shim = createPopoverFocusShim();

function getButton(name = 'More information'): HTMLElement {
  return screen.getByRole('button', {name});
}

// The InfoTip under test is the only layer each test renders.
function getLayer(): HTMLElement {
  // The layer is aria-hidden, so it has no role to query by.
  return assertNonNull(document.querySelector<HTMLElement>('[popover]'));
}

function isLayerOpen(): boolean {
  return shim.isPopoverOpen(getLayer());
}

function EscapeLayer({onEscape}: {onEscape: () => void}): null {
  useEscapeDismiss({isEnabled: true, onEscape});
  return null;
}

function getStatus(): HTMLElement {
  return screen.getByRole('status');
}

beforeAll(shim.install);
afterAll(shim.uninstall);
beforeEach(() => {
  shim.reset();
  // Pointer modality unless a test is about keyboard focus.
  shim.setFocusVisible(false);
});

describe('InfoTip', () => {
  it('renders a named button that reports it is not expanded', () => {
    render(<InfoTip content="Billed monthly." />);

    const button = getButton();
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(isLayerOpen()).toBe(false);
  });

  it('uses label as the accessible name', () => {
    render(<InfoTip content="Billed monthly." label="About billing" />);

    expect(getButton('About billing')).toBeInTheDocument();
  });

  it('is reachable with Tab', async () => {
    const user = userEvent.setup();
    shim.setFocusVisible(true);
    render(<InfoTip content="Billed monthly." />);

    await user.tab();

    expect(getButton()).toHaveFocus();
  });

  it('hides the visual help from assistive technology', () => {
    render(<InfoTip content="Billed monthly." />);

    expect(getLayer()).toHaveAttribute('aria-hidden', 'true');
  });

  it('previews on hover without pinning, and hides when the pointer leaves', async () => {
    render(<InfoTip content="Billed monthly." />);
    const button = getButton();

    fireEvent.mouseEnter(button);
    await waitFor(() => expect(isLayerOpen()).toBe(true));
    expect(button).toHaveAttribute('aria-expanded', 'false');

    fireEvent.mouseLeave(button);
    await waitFor(() => expect(isLayerOpen()).toBe(false));
  });

  it('previews on keyboard focus and hides when focus leaves', async () => {
    const user = userEvent.setup();
    shim.setFocusVisible(true);
    render(
      <>
        <InfoTip content="Billed monthly." />
        <button type="button">Next</button>
      </>,
    );

    await user.tab();
    expect(isLayerOpen()).toBe(true);
    expect(getButton()).toHaveAttribute('aria-expanded', 'false');

    await user.tab();
    await waitFor(() => expect(isLayerOpen()).toBe(false));
  });

  it('pins on click, staying open after the pointer leaves', async () => {
    const user = userEvent.setup();
    render(<InfoTip content="Billed monthly." />);
    const button = getButton();

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(isLayerOpen()).toBe(true);

    await user.unhover(button);
    await act(async () => {
      await new Promise(resolve => {
        setTimeout(resolve, 150);
      });
    });
    expect(isLayerOpen()).toBe(true);
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('announces the help as plain text once it pins', async () => {
    const user = userEvent.setup();
    render(
      <InfoTip
        content={
          <>
            Billed <strong>monthly</strong>.
          </>
        }
      />,
    );

    expect(getStatus()).toBeEmptyDOMElement();

    await user.click(getButton());

    await waitFor(() =>
      expect(getStatus()).toHaveTextContent(/^Billed monthly\.$/),
    );
  });

  it('unpins and hides on a second press, clearing the announcement', async () => {
    const user = userEvent.setup();
    render(<InfoTip content="Billed monthly." />);
    const button = getButton();

    await user.click(button);
    await waitFor(() => expect(getStatus()).toHaveTextContent('Billed'));

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(isLayerOpen()).toBe(false);
    expect(getStatus()).toBeEmptyDOMElement();
  });

  it.each(['{Enter}', ' '])('pins with %s', async key => {
    const user = userEvent.setup();
    render(<InfoTip content="Billed monthly." />);

    await user.tab();
    await user.keyboard(key);

    expect(getButton()).toHaveAttribute('aria-expanded', 'true');
    expect(isLayerOpen()).toBe(true);
  });

  it('dismisses with Escape', async () => {
    const user = userEvent.setup();
    render(<InfoTip content="Billed monthly." />);
    const button = getButton();

    await user.click(button);
    await user.keyboard('{Escape}');

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(isLayerOpen()).toBe(false);
  });

  it('takes Escape before a layer opened under it, such as a dialog', async () => {
    const user = userEvent.setup();
    const onDialogEscape = vi.fn();
    render(
      <>
        <EscapeLayer onEscape={onDialogEscape} />
        <InfoTip content="Billed monthly." />
      </>,
    );

    await user.click(getButton());
    await user.keyboard('{Escape}');

    expect(isLayerOpen()).toBe(false);
    expect(onDialogEscape).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(onDialogEscape).toHaveBeenCalledOnce();
  });

  it('dismisses a previewed help with Escape', async () => {
    const user = userEvent.setup();
    shim.setFocusVisible(true);
    render(<InfoTip content="Billed monthly." />);

    await user.tab();
    expect(isLayerOpen()).toBe(true);

    await user.keyboard('{Escape}');
    expect(isLayerOpen()).toBe(false);
    expect(getButton()).toHaveFocus();
  });

  it('still hides a later preview after Escape closed the help under the pointer', async () => {
    const user = userEvent.setup();
    render(<InfoTip content="Billed monthly." />);
    const button = getButton();
    // Looked up first: opening also announces the same text.
    const help = screen.getByText('Billed monthly.');

    await user.click(button);
    // Escape hides the help while the pointer rests on it, so it never gets a
    // mouseleave.
    fireEvent.mouseEnter(help);
    await user.keyboard('{Escape}');
    expect(isLayerOpen()).toBe(false);

    fireEvent.mouseEnter(button);
    await waitFor(() => expect(isLayerOpen()).toBe(true));
    fireEvent.mouseLeave(button);
    await waitFor(() => expect(isLayerOpen()).toBe(false));
  });

  it('dismisses on a press outside', async () => {
    const user = userEvent.setup();
    render(
      <>
        <InfoTip content="Billed monthly." />
        <p>Elsewhere</p>
      </>,
    );
    const button = getButton();

    await user.click(button);
    await user.click(screen.getByText('Elsewhere'));

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(isLayerOpen()).toBe(false);
  });

  it('stays pinned when the help itself is pressed', async () => {
    const user = userEvent.setup();
    render(<InfoTip content="Billed monthly." />);
    const button = getButton();
    // Looked up first: opening also announces the same text.
    const help = screen.getByText('Billed monthly.');

    await user.click(button);
    await user.click(help);

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(isLayerOpen()).toBe(true);
  });

  it('dismisses when focus leaves the button', async () => {
    const user = userEvent.setup();
    render(
      <>
        <InfoTip content="Billed monthly." />
        <button type="button">Next</button>
      </>,
    );
    const button = getButton();

    await user.tab();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-expanded', 'true');

    await user.tab();
    await waitFor(() => expect(isLayerOpen()).toBe(false));
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not submit an enclosing form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: SyntheticEvent) => {
      event.preventDefault();
    });
    render(
      <form aria-label="Billing" onSubmit={onSubmit}>
        <InfoTip content="Billed monthly." />
      </form>,
    );

    await user.click(getButton());

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('places className, style, data-testid, and ref on the button', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <InfoTip
        className="custom"
        content="Billed monthly."
        data-testid="info"
        ref={ref}
        style={{marginInlineStart: 4}}
      />,
    );
    const button = getButton();

    expect(screen.getByTestId('info')).toBe(button);
    expect(ref.current).toBe(button);
    expect(button).toHaveClass('custom', infoTipRecipe().trigger ?? '');
    expect(button).toHaveStyle({marginInlineStart: '4px'});
  });

  it('forwards arbitrary data attributes to the data-testid element', () => {
    render(
      <InfoTip
        content="Billed monthly."
        data-testid="info"
        data-tracking-id="custom"
      />,
    );

    expect(screen.getByTestId('info')).toHaveAttribute(
      'data-tracking-id',
      'custom',
    );
  });

  it.each(['sm', 'md', 'lg'] as const)('sizes the icon %s', size => {
    render(<InfoTip content="Billed monthly." size={size} />);

    // eslint-disable-next-line testing-library/no-node-access -- the icon is decorative and hidden from the accessibility tree
    const icon = assertNonNull(getButton().querySelector('svg'));
    expect(icon).toHaveClass(iconRecipe({size}));
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });
});
