import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {TextInput, type TextInputProps} from 'components/TextInput/TextInput';

describe('TextInput clear button layout', () => {
  const props = {
    hasClear: true,
    label: 'Search',
    onChange: () => {},
    value: 'Ada',
  } satisfies TextInputProps;

  it.each<{name: string; adornment: Partial<TextInputProps>}>([
    {name: 'loading', adornment: {isLoading: true}},
    {name: 'a status', adornment: {status: {type: 'error'}}},
    {name: 'end content', adornment: {endContent: <span>Suffix</span>}},
  ])('keeps Clear in place when $name appears', ({adornment}) => {
    const {rerender} = render(<TextInput {...props} />);
    const clear = screen.getByRole('button', {name: 'Clear Search'});
    const initial = clear.getBoundingClientRect();
    expect(initial.width).toBeGreaterThan(0);

    rerender(<TextInput {...props} {...adornment} />);

    expect(clear).toBe(screen.getByRole('button', {name: 'Clear Search'}));
    expect(clear.getBoundingClientRect().left).toBeCloseTo(initial.left);
  });
});
