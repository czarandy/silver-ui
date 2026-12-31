import {render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {DateInput, type DateEntryError} from 'components/DateInput/DateInput';
import {plainDateCreate, type PlainDate} from 'internal/plainDate';

// Real browser: jsdom doesn't blur a focused input when it becomes disabled.
it('flags an invalid entry when disabled partway through it', async () => {
  function Fixture({isDisabled}: {isDisabled: boolean}): React.JSX.Element {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return (
      <DateInput
        isDisabled={isDisabled}
        label="Due date"
        onChange={setValue}
        value={value}
      />
    );
  }
  const {rerender} = render(<Fixture isDisabled={false} />);
  const input = screen.getByRole('combobox', {name: 'Due date'});

  await userEvent.fill(input, '10/28/20');
  await userEvent.type(input, 'x');
  rerender(<Fixture isDisabled />);

  await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
  expect(input).toHaveValue('10/28/20x');
});

// Real browser: the click is lost when the button moves between press and release.
it('lets a press on a button below finish before showing an error', async () => {
  const onClick = vi.fn();
  render(
    <>
      <DateInput label="Due date" onChange={() => {}} value={null} />
      <button onClick={onClick} type="button">
        Save
      </button>
    </>,
  );
  const input = screen.getByRole('combobox', {name: 'Due date'});

  await userEvent.type(input, 'nope');
  await userEvent.click(screen.getByRole('button', {name: 'Save'}));

  expect(onClick).toHaveBeenCalledOnce();
  await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
});

// Real browser: Testing Library flushes effects before anything can observe
// the message between them.
it('never puts its own message in the page when the app replaces it', async () => {
  function Fixture(): React.JSX.Element {
    const [error, setError] = useState<DateEntryError | null>(null);
    return (
      <DateInput
        label="Due date"
        onChange={() => {}}
        onEntryErrorChange={setError}
        status={
          error == null ? undefined : {message: 'Pick a day', type: 'error'}
        }
        value={null}
      />
    );
  }
  render(<Fixture />);
  const seen: string[] = [];
  const observer = new MutationObserver(() =>
    seen.push(document.body.textContent),
  );
  observer.observe(document.body, {
    characterData: true,
    childList: true,
    subtree: true,
  });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
  try {
    await userEvent.type(
      screen.getByRole('combobox', {name: 'Due date'}),
      'nope',
    );
    await userEvent.tab();
    await waitFor(() => expect(seen.join()).toContain('Pick a day'));
  } finally {
    vi.unstubAllGlobals();
    observer.disconnect();
  }
  expect(seen.join()).not.toContain('Enter a valid date');
});
