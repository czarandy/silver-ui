import {render, screen, waitFor} from '@testing-library/react';
import {expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Timestamp} from 'components/Timestamp/Timestamp';
import {Temporal} from 'internal/temporal';

// jsdom has no :focus-visible or popover support, so the focus behavior of the
// linked timestamp is checked in a real browser.
it('is one tab stop that shows the absolute time on keyboard focus', async () => {
  render(
    <>
      <button type="button">before</button>
      <Timestamp
        format="relative"
        href="#comment"
        value={Temporal.Now.instant().subtract({hours: 5})}
      />
      <button type="button">after</button>
    </>,
  );
  const tooltip = screen.getByRole('tooltip', {hidden: true});

  screen.getByRole('button', {name: 'before'}).focus();
  expect(tooltip).not.toBeVisible();

  await userEvent.keyboard('{Tab}');
  expect(screen.getByRole('link')).toHaveFocus();
  await waitFor(() => expect(tooltip).toBeVisible());

  await userEvent.keyboard('{Tab}');
  expect(screen.getByRole('button', {name: 'after'})).toHaveFocus();
  await waitFor(() => expect(tooltip).not.toBeVisible());
});
