import {act, render, screen, waitFor} from '@testing-library/react';
import {expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Tooltip} from 'components/Tooltip/Tooltip';

// Vitest's native browser events do not wrap React updates in act.
async function hover(element: Element): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- see above
  await act(async () => {
    await userEvent.hover(element);
  });
}

it('stays open while the pointer is on the tooltip', async () => {
  render(
    <div style={{padding: 64}}>
      <Tooltip content="Tooltip text">
        <button type="button">Trigger</button>
      </Tooltip>
      <p>Elsewhere</p>
    </div>,
  );
  const content = screen.getByText('Tooltip text');

  await hover(screen.getByRole('button', {name: 'Trigger'}));
  await waitFor(() => expect(content).toBeVisible());

  await hover(content);
  await new Promise(resolve => {
    setTimeout(resolve, 300);
  });
  expect(content).toBeVisible();

  await hover(screen.getByText('Elsewhere'));
  await waitFor(() => expect(content).not.toBeVisible());
});
