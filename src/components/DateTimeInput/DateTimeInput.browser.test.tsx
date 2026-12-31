import {act, render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {
  DateTimeInput,
  type DateTimeEntryError,
  type PlainDateTime,
} from 'components/DateTimeInput/DateTimeInput';

// Real browser: jsdom can't hold a partly typed time.
it('keeps an incomplete time instead of filling in the current time', async () => {
  const onEntryErrorChange = vi.fn();
  function Fixture(): React.JSX.Element {
    const [value, setValue] = useState<PlainDateTime | null>(null);
    return (
      <>
        <DateTimeInput
          label="Meeting"
          onChange={setValue}
          onEntryErrorChange={onEntryErrorChange}
          value={value}
        />
        <output aria-label="Value">{value?.toString() ?? 'none'}</output>
      </>
    );
  }
  render(<Fixture />);
  const timeInput = screen.getByLabelText<HTMLInputElement>('Meeting time');
  act(() => timeInput.focus());
  await userEvent.keyboard('09');
  const dateInput = screen.getByLabelText('Meeting date');
  await userEvent.fill(dateInput, '2026-05-21');
  await userEvent.keyboard('{Enter}');

  expect(screen.getByLabelText('Value')).toHaveTextContent('none');
  expect(dateInput).toHaveValue('May 21, 2026');
  expect(timeInput.validity.badInput).toBe(true);
  await waitFor(() =>
    expect(timeInput).toHaveAccessibleDescription('Enter a complete time'),
  );

  const timeError = {field: 'time', kind: 'incomplete', text: ''};
  expect(onEntryErrorChange).toHaveBeenLastCalledWith(timeError);

  // The date's error comes first when both are rejected.
  await userEvent.fill(dateInput, 'nope');
  await userEvent.keyboard('{Enter}');
  await waitFor(() =>
    expect(onEntryErrorChange).toHaveBeenLastCalledWith({
      field: 'date',
      kind: 'unreadable',
      text: 'nope',
    }),
  );
  await userEvent.fill(dateInput, '');
  await waitFor(() =>
    expect(onEntryErrorChange).toHaveBeenLastCalledWith(timeError),
  );
});

it('reports an error before a press on a button below clicks, and shows the app’s message after', async () => {
  const onClick = vi.fn<(...args: unknown[]) => void>();
  function Fixture(): React.JSX.Element {
    const [error, setError] = useState<DateTimeEntryError | null>(null);
    return (
      <>
        <DateTimeInput
          label="Meeting"
          onChange={() => {}}
          onEntryErrorChange={setError}
          status={
            error == null ? undefined : {message: 'Pick a day', type: 'error'}
          }
          value={null}
        />
        <button
          onClick={() => onClick(error?.kind, screen.queryByText('Pick a day'))}
          type="button">
          Save
        </button>
      </>
    );
  }
  render(<Fixture />);

  await userEvent.type(screen.getByLabelText('Meeting date'), 'nope');
  await userEvent.click(screen.getByRole('button', {name: 'Save'}));

  expect(onClick).toHaveBeenCalledExactlyOnceWith('unreadable', null);
  expect(await screen.findByText('Pick a day')).toBeVisible();
});
