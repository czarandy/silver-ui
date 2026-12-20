import {act, render, screen, waitFor, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {DateRangeInput} from 'components/DateRangeInput/DateRangeInput';
import {
  DATE_FORMAT_WITH_WEEKDAY,
  plainDateCreate,
  plainDateFormat,
} from 'internal/plainDate';

async function pressKey(key: string): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keyboard events update React state.
  await act(async () => {
    await userEvent.keyboard(`{${key}}`);
  });
}

function getDay(day: number) {
  return within(screen.getByRole('dialog', {name: 'Choose Window'})).getByRole(
    'gridcell',
    {
      name: plainDateFormat(
        plainDateCreate(2026, 5, day),
        DATE_FORMAT_WITH_WEEKDAY,
      ),
    },
  );
}

describe('DateRangeInput native popover', () => {
  it('focuses the range start on open and supports arrow keys immediately', async () => {
    render(
      <DateRangeInput
        label="Window"
        min={plainDateCreate(2026, 5, 3)}
        numberOfMonths={2}
        onChange={vi.fn()}
        value={{
          start: plainDateCreate(2026, 5, 10),
          end: plainDateCreate(2026, 5, 12),
        }}
      />,
    );
    const trigger = screen.getByRole('combobox', {name: 'Window'});

    await pressKey('Tab');
    expect(trigger).toHaveFocus();
    await pressKey('ArrowDown');
    await waitFor(() => expect(getDay(10)).toHaveFocus());

    await pressKey('ArrowRight');
    expect(getDay(11)).toHaveFocus();

    await pressKey('PageDown');
    await pressKey('Escape');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await pressKey('ArrowDown');
    await waitFor(() => expect(getDay(10)).toHaveFocus());

    // Committing unmounts the calendar. Focus must still return to the trigger.
    await pressKey('Enter');
    await pressKey('ArrowRight');
    await pressKey('Enter');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await pressKey('ArrowDown');
    await waitFor(() => expect(getDay(10)).toHaveFocus());
  });
});
