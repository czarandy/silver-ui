import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {inputRecipe, inputStyles} from 'components/Field/inputStyles';
import {
  TimeInput,
  type PlainTime,
  type TimeInputProps,
} from 'components/TimeInput/TimeInput';
import {Temporal} from 'internal/temporal';
import {assertNonNull} from 'internal/testHelpers';

const T = (s: string) => Temporal.PlainTime.from(s);

describe('TimeInput', () => {
  it('insets the clock button to match its block inset', () => {
    render(<TimeInput label="Start time" onChange={vi.fn()} value={null} />);

    const input = screen.getByLabelText('Start time');
    // eslint-disable-next-line testing-library/no-node-access -- verifying CSS classes on the input wrapper
    const wrapper = input.parentElement;
    expect(wrapper).toHaveClass(
      ...inputRecipe({hasStartButton: true, size: 'md'}).split(' '),
    );
    expect(wrapper).not.toHaveClass('silver-ps_3');
  });

  it('calls onChange with PlainTime values', () => {
    const onChange = vi.fn();

    render(
      <TimeInput label="Start time" onChange={onChange} value={T('09:00')} />,
    );

    fireEvent.change(screen.getByLabelText('Start time'), {
      target: {value: '10:30'},
    });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({hour: 10, minute: 30}),
    );
  });

  it('calls onChange with undefined when input is cleared', () => {
    const onChange = vi.fn();

    render(
      <TimeInput label="Start time" onChange={onChange} value={T('09:00')} />,
    );

    fireEvent.change(screen.getByLabelText('Start time'), {
      target: {value: ''},
    });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('renders with hasSeconds and includes seconds in value', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        hasSeconds
        label="Time"
        onChange={onChange}
        value={T('14:30:45')}
      />,
    );

    const input = screen.getByLabelText('Time');
    expect(input).toHaveValue('14:30:45');
    expect(input).toHaveAttribute('step', '1');
  });

  it('uses step=60 when hasSeconds is false', () => {
    const onChange = vi.fn();

    render(<TimeInput label="Time" onChange={onChange} value={T('14:30')} />);

    expect(screen.getByLabelText('Time')).toHaveAttribute('step', '60');
  });

  it('uses custom step when provided', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        label="Time"
        onChange={onChange}
        step={900}
        value={T('12:00')}
      />,
    );

    expect(screen.getByLabelText('Time')).toHaveAttribute('step', '900');
  });

  it('renders a clear button when hasClear is true and value is set', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TimeInput
        hasClear
        label="Time"
        onChange={onChange}
        value={T('09:00')}
      />,
    );

    const clearButton = screen.getByRole('button', {name: 'Clear Time'});
    expect(clearButton).toBeInTheDocument();
    expect(clearButton).toHaveClass(inputStyles.clearButton);

    await user.click(clearButton);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('does not render a clear button when value is undefined', () => {
    const onChange = vi.fn();

    render(
      <TimeInput hasClear label="Time" onChange={onChange} value={null} />,
    );

    expect(
      screen.queryByRole('button', {name: 'Clear Time'}),
    ).not.toBeInTheDocument();
  });

  it('does not render a clear button when disabled', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        hasClear
        isDisabled
        label="Time"
        onChange={onChange}
        value={T('09:00')}
      />,
    );

    expect(
      screen.queryByRole('button', {name: 'Clear Time'}),
    ).not.toBeInTheDocument();
  });

  it('sets min and max attributes on the input', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        label="Time"
        max={T('17:00')}
        min={T('08:00')}
        onChange={onChange}
        value={T('12:00')}
      />,
    );

    const input = screen.getByLabelText('Time');
    expect(input).toHaveAttribute('min', '08:00');
    expect(input).toHaveAttribute('max', '17:00');
  });

  it('rounds min and max between whole minutes inward without seconds', () => {
    const {rerender} = render(
      <TimeInput
        label="Time"
        max={T('17:00:30')}
        min={T('09:00:30')}
        onChange={vi.fn()}
        value={null}
      />,
    );

    const input = screen.getByLabelText('Time');
    expect(input).toHaveAttribute('min', '09:01');
    expect(input).toHaveAttribute('max', '17:00');

    rerender(
      <TimeInput
        hasSeconds
        label="Time"
        max={T('17:00:30')}
        min={T('09:00:30')}
        onChange={vi.fn()}
        value={null}
      />,
    );
    expect(input).toHaveAttribute('min', '09:00:30');
    expect(input).toHaveAttribute('max', '17:00:30');
  });

  describe('times outside the bounds', () => {
    function Fixture({
      initialValue = null,
      onChange,
      ...props
    }: Partial<TimeInputProps> & {
      initialValue?: PlainTime | null;
    }): React.JSX.Element {
      const [value, setValue] = useState(initialValue);
      return (
        <TimeInput
          label="Start"
          {...props}
          onChange={next => {
            setValue(next);
            onChange?.(next);
          }}
          value={value}
        />
      );
    }

    function type(text: string): HTMLElement {
      const input = screen.getByLabelText('Start');
      fireEvent.change(input, {target: {value: text}});
      return input;
    }

    it.each([
      {
        message: /^Choose a time at or after 8:00\sAM$/,
        props: {min: T('08:00')},
        text: '07:00',
      },
      {
        message: /^Choose a time at or before 6:00\sPM$/,
        props: {max: T('18:00')},
        text: '18:01',
      },
      {
        message: /^Choose a time between 8:00\sAM and 6:00\sPM$/,
        props: {max: T('18:00'), min: T('08:00')},
        text: '07:59',
      },
      {
        message: /^Choose a time at or after 8:00:30\sAM$/,
        props: {hasSeconds: true, min: T('08:00:30')},
        text: '08:00:29',
      },
      {
        // An overnight range.
        message: /^Choose a time between 10:00\sPM and 2:00\sAM$/,
        props: {max: T('02:00'), min: T('22:00')},
        text: '12:00',
      },
    ])(
      'keeps $text and explains the bounds once it is finished',
      ({message, props, text}) => {
        const onChange = vi.fn();
        render(<Fixture {...props} onChange={onChange} />);

        const input = type(text);
        expect(input).not.toHaveAttribute('aria-invalid');

        fireEvent.blur(input);
        expect(input).toHaveValue(text);
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(input).toHaveAccessibleDescription(message);
        expect(screen.getByRole('alert')).toHaveTextContent(message);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
      },
    );

    it.each(['22:00', '23:30', '02:00'])(
      'allows %s in an overnight range',
      text => {
        const onChange = vi.fn();
        render(
          <Fixture max={T('02:00')} min={T('22:00')} onChange={onChange} />,
        );
        fireEvent.blur(type(text));
        expect(onChange).toHaveBeenCalledExactlyOnceWith(T(text));
      },
    );

    it('keeps the error while correcting, until the time is in range', () => {
      const onChange = vi.fn();
      render(<Fixture min={T('08:00')} onChange={onChange} />);
      const input = type('07:00');

      fireEvent.keyDown(input, {key: 'Enter'});
      type('07:30');
      expect(input).toHaveAttribute('aria-invalid', 'true');

      type('08:30');
      expect(input).not.toHaveAttribute('aria-invalid');
      expect(onChange).toHaveBeenLastCalledWith(T('08:30'));
    });

    it('can be cleared with the clear button', async () => {
      const user = userEvent.setup();
      render(<Fixture hasClear min={T('08:00')} />);
      const input = type('07:00');
      fireEvent.blur(input);

      await user.click(screen.getByRole('button', {name: 'Clear Start'}));
      expect(input).toHaveValue('');
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('is reported when new bounds allow it', () => {
      const onChange = vi.fn();
      const {rerender} = render(
        <Fixture min={T('08:00')} onChange={onChange} />,
      );
      const input = type('07:00');
      fireEvent.blur(input);

      rerender(<Fixture min={T('06:00')} onChange={onChange} />);
      expect(onChange).toHaveBeenLastCalledWith(T('07:00'));
      expect(input).toHaveValue('07:00');
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('is replaced by a new value and dropped when read-only', () => {
      const props = {label: 'Start', min: T('08:00'), onChange: () => {}};
      const {rerender} = render(<TimeInput {...props} value={null} />);
      const input = type('07:00');
      fireEvent.blur(input);
      rerender(<TimeInput {...props} value={T('09:00')} />);
      expect(input).toHaveValue('09:00');

      type('07:00');
      rerender(<TimeInput {...props} isReadOnly value={null} />);
      expect(input).toHaveValue('');
    });

    it('checks a pasted time', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Fixture min={T('08:00')} onChange={onChange} />);
      const input = screen.getByLabelText('Start');

      await user.click(input);
      await user.paste('7:00 AM');
      expect(input).toHaveValue('07:00');
      expect(onChange).toHaveBeenCalledExactlyOnceWith(null);

      await user.tab();
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('keeps the entry when the parent applies an earlier time late', () => {
      const props = {label: 'Start', min: T('08:00'), onChange: () => {}};
      const {rerender} = render(<TimeInput {...props} value={null} />);
      const input = type('07:00');
      rerender(<TimeInput {...props} value={T('09:00')} />);
      expect(input).toHaveValue('07:00');
    });

    it.each([true, false])(
      'accepts what the picker offers for a min with a fraction of a second (hasSeconds: %s)',
      async hasSeconds => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <Fixture
            hasSeconds={hasSeconds}
            initialValue={T('09:00')}
            min={T('08:00:00.5')}
            onChange={onChange}
          />,
        );
        await user.click(screen.getByRole('button', {name: 'Choose Start'}));
        const hours = within(
          screen.getByRole('listbox', {hidden: true, name: 'Hours'}),
        );
        await user.click(hours.getByRole('option', {hidden: true, name: '08'}));
        expect(onChange).toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalledWith(null);
      },
    );

    it('shows an app error in place of its own', () => {
      render(
        <Fixture
          min={T('08:00')}
          status={{message: 'From the app', type: 'error'}}
        />,
      );
      const input = type('07:00');
      fireEvent.blur(input);
      expect(input).toHaveAccessibleDescription('From the app');
    });
  });

  it('disables the input when isDisabled is true', () => {
    const onChange = vi.fn();

    render(
      <TimeInput isDisabled label="Time" onChange={onChange} value={null} />,
    );

    expect(screen.getByLabelText('Time')).toBeDisabled();
  });

  it('sets aria-busy when isLoading is true', () => {
    const onChange = vi.fn();

    render(
      <TimeInput isLoading label="Time" onChange={onChange} value={null} />,
    );

    expect(screen.getByLabelText('Time')).toHaveAttribute('aria-busy', 'true');
  });

  it('renders a spinner when isLoading is true', () => {
    const onChange = vi.fn();

    render(
      <TimeInput isLoading label="Time" onChange={onChange} value={null} />,
    );

    expect(screen.getByRole('status', {name: 'Loading'})).toBeInTheDocument();
  });

  it('sets aria-invalid when status is error', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        label="Time"
        onChange={onChange}
        status={{type: 'error', message: 'Invalid time'}}
        value={T('23:00')}
      />,
    );

    expect(screen.getByLabelText('Time')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid time');
  });

  it('does not set aria-invalid for warning status', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        label="Time"
        onChange={onChange}
        status={{type: 'warning', message: 'Outside office hours'}}
        value={T('22:00')}
      />,
    );

    expect(screen.getByLabelText('Time')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('Outside office hours')).toHaveTextContent(
      'Outside office hours',
    );
  });

  it('renders description with aria-describedby', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        description="Use 24-hour format"
        label="Time"
        onChange={onChange}
        value={null}
      />,
    );

    const input = screen.getByLabelText('Time');
    const describedById = assertNonNull(input.getAttribute('aria-describedby'));
    // eslint-disable-next-line testing-library/no-node-access -- verifying aria-describedby target content
    expect(document.getElementById(describedById)).toHaveTextContent(
      'Use 24-hour format',
    );
  });

  it('hides the label visually when isLabelHidden is true', () => {
    const onChange = vi.fn();

    render(
      <TimeInput isLabelHidden label="Time" onChange={onChange} value={null} />,
    );

    // The label should still be accessible (the input is labelable)
    expect(screen.getByLabelText('Time')).toBeInTheDocument();
  });

  it('forwards ref to the input element', () => {
    const onChange = vi.fn();
    const ref = vi.fn<(el: HTMLInputElement | null) => void>();

    render(
      <TimeInput label="Time" onChange={onChange} ref={ref} value={null} />,
    );

    expect(ref).toHaveBeenCalledWith(expect.any(HTMLInputElement));
  });

  it('renders the "Optional" indicator when isOptional is true', () => {
    const onChange = vi.fn();

    render(
      <TimeInput isOptional label="Time" onChange={onChange} value={null} />,
    );

    expect(screen.getByText('Optional')).toBeInTheDocument();
  });

  it('renders the "Required" indicator and aria-required', () => {
    const onChange = vi.fn();

    render(
      <TimeInput isRequired label="Time" onChange={onChange} value={null} />,
    );

    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(screen.getByLabelText(/Time/, {selector: 'input'})).toBeRequired();
  });

  it('applies placeholder text', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        label="Time"
        onChange={onChange}
        placeholder="HH:MM"
        value={null}
      />,
    );

    expect(screen.getByLabelText('Time')).toHaveAttribute(
      'placeholder',
      'HH:MM',
    );
  });

  it('applies the default placeholder', () => {
    const onChange = vi.fn();

    render(<TimeInput label="Time" onChange={onChange} value={null} />);

    expect(screen.getByLabelText('Time')).toHaveAttribute(
      'placeholder',
      'Select a time',
    );
  });

  it('applies data-testid to the input', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        data-testid="my-time"
        label="Time"
        onChange={onChange}
        value={null}
      />,
    );

    expect(screen.getByTestId('my-time')).toBeInTheDocument();
    expect(screen.getByTestId('my-time').tagName).toBe('INPUT');
  });

  it('applies htmlName to the input', () => {
    const onChange = vi.fn();

    render(
      <TimeInput
        htmlName="start_time"
        label="Time"
        onChange={onChange}
        value={null}
      />,
    );

    expect(screen.getByLabelText('Time')).toHaveAttribute('name', 'start_time');
  });

  it('renders input type="time"', () => {
    const onChange = vi.fn();

    render(<TimeInput label="Time" onChange={onChange} value={null} />);

    expect(screen.getByLabelText('Time')).toHaveAttribute('type', 'time');
  });

  it('calls onBlur when the input loses focus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onBlur = vi.fn();

    render(
      <TimeInput
        label="Time"
        onBlur={onBlur}
        onChange={onChange}
        value={null}
      />,
    );

    const input = screen.getByLabelText('Time');
    await user.click(input);
    await user.tab();
    expect(onBlur).toHaveBeenCalledOnce();
  });

  it('calls onFocus when the input gains focus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onFocus = vi.fn();

    render(
      <TimeInput
        label="Time"
        onChange={onChange}
        onFocus={onFocus}
        value={null}
      />,
    );

    await user.click(screen.getByLabelText('Time'));
    expect(onFocus).toHaveBeenCalledOnce();
  });
});

function Controlled({
  onChange,
}: {
  onChange: (value: Temporal.PlainTime | null) => void;
}): React.JSX.Element {
  const [value, setValue] = useState<Temporal.PlainTime | null>(() =>
    T('09:00'),
  );
  return (
    <TimeInput
      label="Start"
      onChange={next => {
        setValue(next);
        onChange(next);
      }}
      step={900}
      value={value}
    />
  );
}

describe('TimeInput picker', () => {
  it('opens from the clock, applies selections immediately, and closes on Done', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const trigger = screen.getByRole('button', {name: 'Choose Start'});
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('option', {hidden: true, name: '15'}));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({hour: 9, minute: 15}),
    );
    expect(screen.getByLabelText('Start')).toHaveValue('09:15');
    await user.click(screen.getByRole('button', {hidden: true, name: 'Done'}));
    expect(onChange).toHaveBeenCalledOnce();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps a selection when dismissed without Done', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const trigger = screen.getByRole('button', {name: 'Choose Start'});
    await user.click(trigger);
    await user.click(screen.getByRole('option', {hidden: true, name: '15'}));
    await user.keyboard('{Escape}');
    await act(async () => {
      await new Promise(resolve => requestAnimationFrame(resolve));
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({hour: 9, minute: 15}),
    );
    expect(screen.getByLabelText('Start')).toHaveValue('09:15');
    await user.click(trigger);
    expect(
      screen.getByRole('option', {hidden: true, name: '15', selected: true}),
    ).toBeInTheDocument();
  });

  it.each([{isDisabled: true}, {isReadOnly: true}])(
    'prevents opening when %j',
    async props => {
      const user = userEvent.setup();
      render(
        <TimeInput
          {...props}
          label="Start"
          onChange={vi.fn()}
          value={T('09:00')}
        />,
      );
      const trigger = screen.getByRole('button', {name: 'Choose Start'});
      expect(trigger).toBeDisabled();
      await user.click(trigger);
      expect(
        screen.queryByRole('listbox', {hidden: true, name: 'Hours'}),
      ).not.toBeInTheDocument();
    },
  );
});

describe('TimeInput paste', () => {
  it('sets the value from a pasted time', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await user.click(screen.getByLabelText('Start'));
    await user.paste('2:30 PM');
    expect(onChange).toHaveBeenCalledExactlyOnceWith(T('14:30'));
    expect(screen.getByLabelText('Start')).toHaveValue('14:30');
  });

  it.each(['2:30 PM EST', '9:00 AM - 5:00 PM', '2:30 PM,'])(
    'ignores %j instead of saving a different time',
    async text => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Controlled onChange={onChange} />);
      const input = screen.getByLabelText('Start');
      await user.click(input);
      // Unlike browsers, user.paste() types the digits into a time input.
      fireEvent.paste(input, {clipboardData: {getData: () => text}});
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Start')).toHaveValue('09:00');
    },
  );

  it.each([
    {expected: '14:30:15', hasSeconds: true},
    {expected: '14:30:00', hasSeconds: false},
  ])(
    'reports $expected for 14:30:15 when hasSeconds is $hasSeconds',
    async ({expected, hasSeconds}) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <TimeInput
          hasSeconds={hasSeconds}
          label="Start"
          onChange={onChange}
          value={null}
        />,
      );
      await user.click(screen.getByLabelText('Start'));
      await user.paste('14:30:15');
      expect(onChange).toHaveBeenCalledExactlyOnceWith(T(expected));
    },
  );

  // Firefox fires paste on the body while a time input is focused.
  it('handles a paste event fired on the body', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await user.click(screen.getByLabelText('Start'));
    fireEvent.paste(document.body, {clipboardData: {getData: () => '14:30'}});
    expect(onChange).toHaveBeenCalledExactlyOnceWith(T('14:30'));
  });

  it('only pastes into the focused field', async () => {
    const user = userEvent.setup();
    const onStartChange = vi.fn();
    const onEndChange = vi.fn();
    render(
      <>
        <TimeInput label="Start" onChange={onStartChange} value={null} />
        <TimeInput label="End" onChange={onEndChange} value={null} />
        <input aria-label="Notes" />
      </>,
    );
    await user.click(screen.getByLabelText('End'));
    await user.paste('14:30');
    await user.click(screen.getByLabelText('Notes'));
    await user.paste('15:30');
    expect(onStartChange).not.toHaveBeenCalled();
    expect(onEndChange).toHaveBeenCalledExactlyOnceWith(T('14:30'));
    expect(screen.getByLabelText('Notes')).toHaveValue('15:30');
  });

  it('ignores a paste when read-only', () => {
    const onChange = vi.fn();
    render(
      <TimeInput isReadOnly label="Start" onChange={onChange} value={null} />,
    );
    const input = screen.getByLabelText('Start');
    input.focus();
    fireEvent.paste(input, {clipboardData: {getData: () => '14:30'}});
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('TimeInput onEntryErrorChange', () => {
  it.each([
    {hasSeconds: false, text: '07:00'},
    {hasSeconds: true, text: '07:00:30'},
  ])('reports $text as out of range, then null', ({hasSeconds, text}) => {
    const onEntryErrorChange = vi.fn();
    render(
      <TimeInput
        hasSeconds={hasSeconds}
        label="Start"
        min={T('08:00')}
        onChange={() => {}}
        onEntryErrorChange={onEntryErrorChange}
        value={null}
      />,
    );
    const input = screen.getByLabelText('Start');
    fireEvent.change(input, {target: {value: text}});
    fireEvent.blur(input);
    fireEvent.change(input, {target: {value: '09:00'}});
    expect(onEntryErrorChange.mock.calls).toEqual([
      [{kind: 'outOfRange', text, value: T(text)}],
      [null],
    ]);
  });
});
