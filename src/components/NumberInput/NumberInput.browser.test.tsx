import {render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {InputGroup} from 'components/InputGroup/InputGroup';
import {
  NumberInput,
  type NumberEntryError,
  type NumberInputProps,
} from 'components/NumberInput/NumberInput';

describe('NumberInput clear button layout', () => {
  const props = {
    hasClear: true,
    label: 'Count',
    onChange: () => {},
    units: 'kg',
    value: 42,
  } satisfies NumberInputProps;

  it('keeps units aligned when they are the only adornment', () => {
    const {rerender} = render(<NumberInput {...props} />);
    const initial = screen.getByText('kg').getBoundingClientRect().left;
    rerender(<NumberInput {...props} value={null} />);
    expect(screen.getByText('kg').getBoundingClientRect().left).toBeCloseTo(
      initial,
    );
  });
  it('keeps the suffix still when Clear disappears', () => {
    const input = {
      ...props,
      endContent: <span>Suffix</span>,
      status: {type: 'error'} as const,
    };
    const {rerender} = render(<NumberInput {...input} />);
    const left = screen.getByText('Suffix').getBoundingClientRect().left;
    rerender(<NumberInput {...input} value={null} />);
    expect(screen.getByText('Suffix').getBoundingClientRect().left).toBeCloseTo(
      left,
    );
    expect(
      screen.queryByRole('button', {name: /Clear/}),
    ).not.toBeInTheDocument();
  });
  it.each<{
    name: string;
    adornment: Pick<NumberInputProps, 'endContent' | 'isLoading' | 'status'>;
  }>([
    {name: 'loading', adornment: {isLoading: true}},
    {name: 'a status', adornment: {status: {type: 'error'}}},
    {name: 'end content', adornment: {endContent: <span>Suffix</span>}},
  ])('keeps Clear next to the stepper when $name appears', ({adornment}) => {
    const {rerender} = render(<NumberInput {...props} />);
    const clear = screen.getByRole('button', {name: 'Clear Count'});
    const stepper = screen.getByRole('button', {name: 'Increment value'});
    const initial = clear.getBoundingClientRect();
    expect(initial.width).toBeGreaterThan(0);
    expect(initial.right).toBeLessThan(stepper.getBoundingClientRect().left);

    rerender(<NumberInput {...props} {...adornment} />);

    expect(clear).toBe(screen.getByRole('button', {name: 'Clear Count'}));
    expect(clear.getBoundingClientRect().left).toBeCloseTo(initial.left);
    expect(clear.getBoundingClientRect().right).toBeLessThan(
      stepper.getBoundingClientRect().left,
    );
  });
});

// The click is lost when the button moves between press and release.
it.each([
  {isGrouped: false, name: 'its own message'},
  {isGrouped: true, name: 'its own message in a group'},
  {groupMessage: 'Fix this', isGrouped: true, name: 'the group’s message'},
])(
  'reports an error before a press on a button below clicks, and shows $name after',
  async ({groupMessage, isGrouped}) => {
    const message = groupMessage ?? 'Enter a number';
    const onClick = vi.fn<(...args: unknown[]) => void>();
    function Fixture(): React.JSX.Element {
      const [error, setError] = useState<NumberEntryError | null>(null);
      const input = (
        <NumberInput
          label="Amount"
          onChange={() => {}}
          onEntryErrorChange={setError}
          value={1}
        />
      );
      return (
        <>
          {isGrouped ? (
            <InputGroup
              label="Price"
              status={
                error == null || groupMessage == null
                  ? undefined
                  : {message: groupMessage, type: 'error'}
              }>
              {input}
            </InputGroup>
          ) : (
            input
          )}
          <button
            onClick={event =>
              onClick(
                error?.kind,
                event.currentTarget.getBoundingClientRect().top,
              )
            }
            type="button">
            Save
          </button>
        </>
      );
    }
    render(<Fixture />);
    const save = screen.getByRole('button', {name: 'Save'});
    const {top} = save.getBoundingClientRect();

    await userEvent.fill(screen.getByRole('spinbutton'), '1,500');
    await userEvent.click(save);

    expect(onClick).toHaveBeenCalledExactlyOnceWith('unreadable', top);
    await waitFor(() =>
      expect(save.getBoundingClientRect().top).toBeGreaterThan(top),
    );
    expect(screen.getAllByText(message)).not.toHaveLength(0);
  },
);
