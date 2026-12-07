import {act, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {CheckboxInput} from 'components/CheckboxInput';
import {InfoTip} from 'components/InfoTip/InfoTip';
import {Switch} from 'components/Switch';
import {TextInput} from 'components/TextInput';
import {assertNonNull} from 'internal/testHelpers';

function getLayer(): HTMLElement {
  // The layer is aria-hidden, so it has no role to query by.
  return assertNonNull(document.querySelector<HTMLElement>('[popover]'));
}

function isLayerOpen(): boolean {
  return getLayer().matches(':popover-open');
}

// Vitest's native browser events do not wrap React updates in act.
async function press(
  element: Element,
  options?: {force?: boolean},
): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- see above
  await act(async () => {
    await userEvent.click(element, options);
  });
}

describe('InfoTip in a real browser', () => {
  it('pins on click, stays open off the button, and closes on a press elsewhere', async () => {
    render(
      <div style={{padding: 64}}>
        <InfoTip content="Billed monthly." />
        <p>Elsewhere</p>
      </div>,
    );
    const button = screen.getByRole('button', {name: 'More information'});

    await press(button);
    expect(isLayerOpen()).toBe(true);
    expect(button).toHaveAttribute('aria-expanded', 'true');

    // eslint-disable-next-line testing-library/no-unnecessary-act -- see above
    await act(async () => {
      await userEvent.unhover(button);
    });
    await new Promise(resolve => {
      setTimeout(resolve, 200);
    });
    expect(isLayerOpen()).toBe(true);

    await press(screen.getByText('Elsewhere'));
    expect(isLayerOpen()).toBe(false);
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('previews on hover and hides when the pointer leaves', async () => {
    render(
      <div style={{padding: 64}}>
        <InfoTip content="Billed monthly." />
        <p>Elsewhere</p>
      </div>,
    );
    const button = screen.getByRole('button', {name: 'More information'});

    // eslint-disable-next-line testing-library/no-unnecessary-act -- see above
    await act(async () => {
      await userEvent.hover(button);
    });
    await waitFor(() => expect(isLayerOpen()).toBe(true));
    expect(button).toHaveAttribute('aria-expanded', 'false');

    // eslint-disable-next-line testing-library/no-unnecessary-act -- see above
    await act(async () => {
      await userEvent.hover(screen.getByText('Elsewhere'));
    });
    await waitFor(() => expect(isLayerOpen()).toBe(false));
  });

  it('places the help beside the button', async () => {
    render(
      <div style={{padding: 96}}>
        <InfoTip content="Billed monthly." placement="below" />
      </div>,
    );
    const button = screen.getByRole('button', {name: 'More information'});

    await press(button);

    const buttonRect = button.getBoundingClientRect();
    const layerRect = getLayer().getBoundingClientRect();
    expect(layerRect.top).toBeGreaterThanOrEqual(buttonRect.bottom);
    expect(layerRect.top - buttonRect.bottom).toBeLessThan(16);
  });
});

// A press on anything inside a <label> also activates the control it names,
// which jsdom only approximates. These run the real browser behavior.
describe('labelTooltip does not activate the labelled control', () => {
  it('leaves a text input unfocused', async () => {
    render(
      <TextInput
        label="Legal name"
        labelTooltip="As on your ID."
        onChange={() => {}}
        value=""
      />,
    );

    await press(screen.getByRole('button', {name: 'More information'}));

    expect(screen.getByRole('textbox')).not.toHaveFocus();
    expect(isLayerOpen()).toBe(true);
  });

  it('leaves a switch untoggled', async () => {
    const onChange = vi.fn();
    render(
      <Switch
        isSelected={false}
        label="Updates"
        labelTooltip="At most monthly."
        onChange={onChange}
      />,
    );

    await press(screen.getByRole('button', {name: 'More information'}));

    expect(onChange).not.toHaveBeenCalled();
    expect(isLayerOpen()).toBe(true);
  });

  it('leaves a checkbox untoggled, and still opens when it is disabled', async () => {
    const onChange = vi.fn();
    render(
      <CheckboxInput
        isDisabled
        label="Share"
        labelTooltip="Anonymous counts only."
        onChange={onChange}
        value={false}
      />,
    );
    const button = screen.getByRole('button', {name: 'More information'});
    const rect = button.getBoundingClientRect();

    const hit = document.elementFromPoint(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
    );
    // The disabled row turns off pointer events; the button must still be hit.
    expect(button).toContainElement(hit as HTMLElement | null);

    // Item marks the disabled row aria-disabled, which Playwright's
    // actionability check inherits; the pointer still reaches the button, as
    // elementFromPoint shows above.
    await press(button, {force: true});

    expect(onChange).not.toHaveBeenCalled();
    expect(isLayerOpen()).toBe(true);
  });
});
