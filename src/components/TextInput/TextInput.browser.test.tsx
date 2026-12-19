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

  it('keeps the suffix still when Clear disappears', () => {
    const input = {
      ...props,
      endContent: <span>Suffix</span>,
      status: {type: 'error'} as const,
    };
    const {rerender} = render(<TextInput {...input} />);
    const left = screen.getByText('Suffix').getBoundingClientRect().left;
    rerender(<TextInput {...input} value={''} />);
    expect(screen.getByText('Suffix').getBoundingClientRect().left).toBeCloseTo(
      left,
    );
    expect(
      screen.queryByRole('button', {name: /Clear/}),
    ).not.toBeInTheDocument();
  });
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
