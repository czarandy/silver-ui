import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {
  NumberInput,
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
