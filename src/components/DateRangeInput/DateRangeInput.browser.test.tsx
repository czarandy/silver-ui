import {act, render, screen, waitFor, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {DateRangeInput} from 'components/DateRangeInput/DateRangeInput';
import {
  DATE_FORMAT_WITH_WEEKDAY,
  plainDateCreate,
  plainDateFormat,
} from 'internal/plainDate';
import {Temporal} from 'internal/temporal';

async function pressKey(key: string): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keyboard events update React state.
  await act(async () => {
    await userEvent.keyboard(`{${key}}`);
  });
}

async function openWithClick(): Promise<void> {
  const trigger = screen.getByRole('combobox', {name: 'Window'});
  // eslint-disable-next-line testing-library/no-unnecessary-act -- Native clicks update React state.
  await act(async () => {
    await userEvent.click(trigger);
  });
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
    const dialog = within(screen.getByRole('dialog', {name: 'Choose Window'}));
    const start = dialog.getByRole('gridcell', {
      name: plainDateFormat(
        plainDateCreate(2026, 5, 10),
        DATE_FORMAT_WITH_WEEKDAY,
      ),
    });
    await waitFor(() => expect(start).toHaveFocus());

    await pressKey('ArrowRight');
    expect(
      dialog.getByRole('gridcell', {
        name: plainDateFormat(
          plainDateCreate(2026, 5, 11),
          DATE_FORMAT_WITH_WEEKDAY,
        ),
      }),
    ).toHaveFocus();

    await pressKey('Escape');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await pressKey('ArrowDown');
    await waitFor(() => expect(start).toHaveFocus());
  });

  it('focuses today when opening an empty range', async () => {
    render(<DateRangeInput label="Window" onChange={vi.fn()} value={null} />);

    await openWithClick();
    const today = within(
      screen.getByRole('dialog', {name: 'Choose Window'}),
    ).getByRole('gridcell', {current: 'date'});
    await waitFor(() => expect(today).toHaveFocus());
  });

  it('focuses the first enabled day when the range start is disabled', async () => {
    render(
      <DateRangeInput
        getIsDateDisabled={date => date.day === 10}
        label="Window"
        min={plainDateCreate(2026, 5, 3)}
        onChange={vi.fn()}
        value={{
          start: plainDateCreate(2026, 5, 10),
          end: plainDateCreate(2026, 5, 12),
        }}
      />,
    );

    const clock = vi
      .spyOn(Temporal.Now, 'plainDateISO')
      .mockReturnValue(plainDateCreate(2026, 6, 15));
    try {
      await openWithClick();
      const firstEnabled = within(
        screen.getByRole('dialog', {name: 'Choose Window'}),
      ).getByRole('gridcell', {
        name: plainDateFormat(
          plainDateCreate(2026, 5, 3),
          DATE_FORMAT_WITH_WEEKDAY,
        ),
      });
      await waitFor(() => expect(firstEnabled).toHaveFocus());
    } finally {
      clock.mockRestore();
    }
  });
});
