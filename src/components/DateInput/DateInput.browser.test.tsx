import {render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {DateInput} from 'components/DateInput/DateInput';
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
