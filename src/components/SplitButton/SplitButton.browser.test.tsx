import {act, render, screen} from '@testing-library/react';
import {expect, it} from 'vitest';
import {userEvent as browserUser} from 'vitest/browser';
import {SplitButton} from 'components/SplitButton';

it('caps the menu at menuMaxHeight', async () => {
  render(
    <SplitButton
      items={Array.from({length: 20}, (_, index) => ({
        label: `Item ${index + 1}`,
      }))}
      label="Save"
      menuMaxHeight={200}
    />,
  );
  await act(async () => {
    await browserUser.click(screen.getByRole('button', {name: 'More actions'}));
  });

  // `clientHeight` leaves out the surface border.
  expect((await screen.findByRole('menu')).clientHeight).toBe(200);
});
