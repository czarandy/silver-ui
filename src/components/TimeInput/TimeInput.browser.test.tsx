import {act, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent as browserUserEvent, server} from 'vitest/browser';
import {Button} from 'components/Button';
import {TimeInput, type TimeEntryError} from 'components/TimeInput/TimeInput';
import {Temporal} from 'internal/temporal';

function Example(): React.JSX.Element {
  const [value, setValue] = useState<Temporal.PlainTime | null>(
    Temporal.PlainTime.from('09:00'),
  );
  return (
    <TimeInput label="Start" onChange={setValue} step={900} value={value} />
  );
}

// Native popover focus restoration can synchronously focus its trigger during
// hidePopover(). Exercise this in Chromium to catch competing tooltip layers.
describe('TimeInput native popover', () => {
  it('focuses the selected hour and restores the trigger on Escape keeping the selection', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const trigger = screen.getByRole('button', {name: 'Choose Start'});
    await user.click(trigger);
    const hours = within(screen.getByRole('listbox', {name: 'Hours'}));
    await waitFor(() =>
      expect(hours.getByRole('option', {selected: true})).toHaveFocus(),
    );
    const minutes = within(screen.getByRole('listbox', {name: 'Minutes'}));
    await user.click(minutes.getByRole('option', {name: '15'}));
    await user.keyboard('{ArrowDown}');
    expect(minutes.getByRole('option', {selected: true})).toHaveTextContent(
      '30',
    );
    expect(screen.getByLabelText<HTMLInputElement>('Start').value).toBe(
      '09:30',
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.getByLabelText<HTMLInputElement>('Start').value).toBe(
      '09:30',
    );
    await act(async () => {
      await new Promise(resolve => requestAnimationFrame(resolve));
    });
    await user.click(trigger);
    expect(
      within(screen.getByRole('listbox', {name: 'Minutes'})).getByRole(
        'option',
        {selected: true},
      ),
    ).toHaveTextContent('30');
    await user.click(screen.getByRole('button', {name: 'Done'}));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(
      screen.queryByRole('listbox', {name: 'Hours'}),
    ).not.toBeInTheDocument();
  });
});

describe('TimeInput selected option styling', () => {
  it.each(['light', 'dark'])(
    'matches primary button hover colors in %s mode',
    async theme => {
      document.documentElement.dataset.theme = theme;
      try {
        render(
          <>
            <Example />
            <Button label="Primary reference" variant="primary" />
          </>,
        );
        const reference = screen.getByRole('button', {
          name: 'Primary reference',
        });
        // Panda's data-hover selector applies the same styles as pointer hover.
        reference.setAttribute('data-hover', '');
        await Promise.all(
          reference.getAnimations().map(async animation => animation.finished),
        );
        const expectedBackground = getComputedStyle(reference).backgroundColor;
        const expectedColor = getComputedStyle(reference).color;
        const user = userEvent.setup();
        await user.click(screen.getByRole('button', {name: 'Choose Start'}));
        const selected = within(
          screen.getByRole('listbox', {name: 'Minutes'}),
        ).getByRole('option', {selected: true});
        selected.setAttribute('data-hover', '');
        expect(getComputedStyle(selected).backgroundColor).toBe(
          expectedBackground,
        );
        expect(getComputedStyle(selected).color).toBe(expectedColor);
      } finally {
        delete document.documentElement.dataset.theme;
      }
    },
  );
});

// Native time inputs ignore pasted text and jsdom has no clipboard.
describe('TimeInput paste', () => {
  it('shows a time pasted from the clipboard', async () => {
    render(
      <>
        <input aria-label="Source" defaultValue="2:30 PM" />
        <Example />
      </>,
    );
    await browserUserEvent.tripleClick(screen.getByLabelText('Source'));
    await browserUserEvent.copy();
    const input = screen.getByLabelText('Start');
    input.focus();
    await browserUserEvent.paste();
    await waitFor(() => expect(input).toHaveValue('14:30'));
  });
});

// jsdom and WebKit on Linux have no hour and minute segments to type into.
describe.skipIf(server.browser === 'webkit')('TimeInput typing', () => {
  function Fixture({
    initialValue = '09:00',
    onEntryErrorChange,
  }: {
    initialValue?: string | null;
    onEntryErrorChange?: (error: TimeEntryError | null) => void;
  }): React.JSX.Element {
    const [value, setValue] = useState(
      initialValue == null ? null : Temporal.PlainTime.from(initialValue),
    );
    return (
      <>
        <TimeInput
          hasClear
          label="Start"
          min={Temporal.PlainTime.from('08:00')}
          onChange={setValue}
          onEntryErrorChange={onEntryErrorChange}
          value={value}
        />
        <output aria-label="Value">{value?.toString() ?? 'none'}</output>
        <button type="button">Save</button>
      </>
    );
  }

  const press = async (keys: string) =>
    act(async () => browserUserEvent.keyboard(keys));

  it('accepts a time whose first digits are out of range', async () => {
    render(<Fixture />);
    const input = screen.getByLabelText('Start');
    act(() => input.focus());
    // "1" alone is 1:00 AM, which is too early.
    await press('1');
    expect(screen.getByLabelText('Value')).toHaveTextContent('none');
    await press('0');
    expect(screen.getByLabelText('Value')).toHaveTextContent('10:00:00');

    await press('{ArrowLeft}07{Enter}');
    expect(screen.getByLabelText('Value')).toHaveTextContent('none');
    expect(input).toHaveValue('07:00');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('flags an incomplete time until it is emptied', async () => {
    const onEntryErrorChange = vi.fn();
    render(
      <Fixture initialValue={null} onEntryErrorChange={onEntryErrorChange} />,
    );
    const input = screen.getByLabelText('Start');
    act(() => input.focus());
    await press('09');
    expect(input).not.toHaveAttribute('aria-invalid');

    await press('{Enter}');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a complete time');

    await press('{ArrowLeft}{Backspace}');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(onEntryErrorChange.mock.calls).toEqual([
      [{kind: 'incomplete', text: ''}],
      [null],
    ]);
  });

  it('flags a time that loses its hour', async () => {
    render(<Fixture />);
    const input = screen.getByLabelText('Start');
    act(() => input.focus());
    await press('{Backspace}{Tab}{Tab}{Tab}{Tab}');
    await waitFor(() =>
      expect(input).toHaveAccessibleDescription('Enter a complete time'),
    );
    expect(screen.getByLabelText('Value')).toHaveTextContent('none');
  });

  it('clears an incomplete time with the clear button', async () => {
    render(<Fixture initialValue={null} />);
    const input = screen.getByLabelText<HTMLInputElement>('Start');
    act(() => input.focus());
    await press('09{Enter}');
    await browserUserEvent.click(
      screen.getByRole('button', {name: 'Clear Start'}),
    );
    expect(input.validity.badInput).toBe(false);
    // Outlast the error that waits for the press to end.
    await act(async () => new Promise(resolve => setTimeout(resolve, 50)));
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('lets a press on a button below finish before showing an error', async () => {
    const onClick = vi.fn();
    render(<Fixture />);
    const save = screen.getByRole('button', {name: 'Save'});
    save.addEventListener('click', onClick);
    const input = screen.getByLabelText('Start');
    act(() => input.focus());
    await press('07');
    await browserUserEvent.click(save);
    expect(onClick).toHaveBeenCalledOnce();
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
  });
});
