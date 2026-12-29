import {render, screen, waitFor} from '@testing-library/react';
import {expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Timestamp} from 'components/Timestamp/Timestamp';
import {Temporal} from 'internal/temporal';

// jsdom has no popover support or complete CSS cascade, so the linked timestamp is
// checked in a real browser.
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

it('styles the link like the timestamp text', () => {
  render(
    <Timestamp
      data-testid="ts"
      format="date"
      href="#comment"
      size="3xl"
      style={{color: 'rgb(0, 128, 0)'}}
      type="code"
      value="2025-03-21T14:51:53Z"
      weight="bold"
    />,
  );

  const time = getComputedStyle(screen.getByTestId('ts'));
  const link = getComputedStyle(screen.getByRole('link'));
  expect(link.color).toBe('rgb(0, 128, 0)');
  expect(link.fontFamily).toBe(time.fontFamily);
  expect(link.fontFamily).toMatch(/mono/i);
  expect(link.fontSize).toBe(time.fontSize);
  expect(link.fontWeight).toBe(time.fontWeight);
});
