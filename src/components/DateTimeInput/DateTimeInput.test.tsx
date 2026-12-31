import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {
  DateTimeInput,
  type PlainDateTime,
} from 'components/DateTimeInput/DateTimeInput';
import {Temporal} from 'internal/temporal';

beforeAll(() => {
  // jsdom has no native popover support. Toggle display so opened content is
  // rendered (and therefore focusable) the way a real popover would be.
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.style.display = 'block';
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.style.display = 'none';
  });
});

afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
});

describe('DateTimeInput', () => {
  it('opens the calendar when ArrowDown is pressed in the date field', async () => {
    const user = userEvent.setup();

    render(<DateTimeInput label="Meeting" onChange={() => {}} value={null} />);

    const dateInput = screen.getByLabelText('Meeting date');
    expect(dateInput).toHaveAttribute('aria-expanded', 'false');

    await user.click(dateInput);
    await user.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(dateInput).toHaveAttribute('aria-expanded', 'true');
    });
  });

  it('passes the format prop through to the date field', () => {
    const value = Temporal.PlainDateTime.from('2026-01-15T09:00');

    const {rerender} = render(
      <DateTimeInput label="Meeting" onChange={() => {}} value={value} />,
    );

    expect(screen.getByLabelText('Meeting date')).toHaveValue(
      'January 15, 2026',
    );

    rerender(
      <DateTimeInput
        format="iso"
        label="Meeting"
        onChange={() => {}}
        value={value}
      />,
    );

    expect(screen.getByLabelText('Meeting date')).toHaveValue('2026-01-15');
  });

  it('updates the time portion', () => {
    const onChange = vi.fn();

    render(
      <DateTimeInput
        label="Meeting"
        onChange={onChange}
        value={Temporal.PlainDateTime.from('2026-05-21T09:00')}
      />,
    );

    fireEvent.change(screen.getByLabelText('Meeting time'), {
      target: {value: '10:30'},
    });
    expect(onChange).toHaveBeenLastCalledWith(
      Temporal.PlainDateTime.from('2026-05-21T10:30'),
    );
  });

  describe('without a date', () => {
    // `delay` applies changes late, like a parent that saves first.
    function Fixture({
      delay,
      min,
      onChange,
      value: valueFromProps = '2026-05-21T09:00',
    }: {
      delay?: number;
      min?: PlainDateTime;
      onChange?: (value: string | null) => void;
      value?: string | null;
    }): React.JSX.Element {
      const [value, setValue] = useState<PlainDateTime | null>(null);
      const [previous, setPrevious] = useState<string | null>(null);
      if (valueFromProps !== previous) {
        setPrevious(valueFromProps);
        setValue(
          valueFromProps == null
            ? null
            : Temporal.PlainDateTime.from(valueFromProps),
        );
      }
      return (
        <DateTimeInput
          label="Meeting"
          min={min}
          onChange={next => {
            onChange?.(next?.toString() ?? null);
            if (delay == null) {
              setValue(next);
            } else {
              setTimeout(() => setValue(next), delay);
            }
          }}
          value={value}
        />
      );
    }

    it('keeps the time but reports null while the date is not allowed', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Fixture onChange={onChange} />);
      const dateInput = screen.getByLabelText('Meeting date');
      const timeInput = screen.getByLabelText('Meeting time');

      await user.clear(dateInput);
      await user.type(dateInput, 'Feb 30, 2026{Enter}');
      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(timeInput).toHaveValue('09:00');

      // Changing the time doesn't replace the rejected text with today.
      fireEvent.change(timeInput, {target: {value: '10:30'}});
      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(dateInput).toHaveValue('Feb 30, 2026');
      expect(dateInput).toHaveAttribute('aria-invalid', 'true');

      await user.clear(dateInput);
      await user.type(dateInput, '2026-02-28');
      expect(onChange).toHaveBeenLastCalledWith('2026-02-28T10:30:00');
    });

    it('can be emptied', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Fixture onChange={onChange} />);
      const timeInput = screen.getByLabelText('Meeting time');

      await user.clear(screen.getByLabelText('Meeting date'));
      fireEvent.change(timeInput, {target: {value: ''}});
      expect(timeInput).toHaveValue('');
      expect(onChange).toHaveBeenLastCalledWith(null);
    });

    it('keeps the date but reports null while the time is out of bounds', () => {
      const onChange = vi.fn();
      render(
        <Fixture
          min={Temporal.PlainDateTime.from('2026-05-21T08:00')}
          onChange={onChange}
        />,
      );
      const dateInput = screen.getByLabelText('Meeting date');
      const timeInput = screen.getByLabelText('Meeting time');

      fireEvent.change(timeInput, {target: {value: '07:00'}});
      fireEvent.blur(timeInput);
      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(dateInput).toHaveValue('May 21, 2026');
      expect(timeInput).toHaveAttribute('aria-invalid', 'true');

      // The next day has no earliest time.
      fireEvent.change(dateInput, {target: {value: '2026-05-22'}});
      expect(onChange).toHaveBeenLastCalledWith('2026-05-22T07:00:00');
      expect(timeInput).not.toHaveAttribute('aria-invalid');
    });

    it('leaves the date empty when it is emptied after a rejected time', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <Fixture
          min={Temporal.PlainDateTime.from('2026-05-21T08:00')}
          onChange={onChange}
        />,
      );
      const dateInput = screen.getByLabelText('Meeting date');
      const timeInput = screen.getByLabelText('Meeting time');

      fireEvent.change(timeInput, {target: {value: '07:00'}});
      fireEvent.blur(timeInput);
      await user.clear(dateInput);
      await user.tab();

      expect(dateInput).toHaveValue('');
      expect(timeInput).toHaveValue('07:00');
      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(onChange).not.toHaveBeenCalledWith(expect.any(String));
    });

    it('keeps the date when the time is emptied', () => {
      const onChange = vi.fn();
      render(<Fixture onChange={onChange} />);

      fireEvent.change(screen.getByLabelText('Meeting time'), {
        target: {value: ''},
      });
      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(screen.getByLabelText('Meeting date')).toHaveValue('May 21, 2026');
    });

    it('keeps the time when the parent applies the change late', async () => {
      const user = userEvent.setup();
      render(<Fixture delay={20} />);
      const dateInput = screen.getByLabelText('Meeting date');

      await user.clear(dateInput);
      await user.tab();
      await waitFor(() => expect(dateInput).toHaveValue(''));
      expect(screen.getByLabelText('Meeting time')).toHaveValue('09:00');
    });

    it('forgets the time once there is a new value', async () => {
      const user = userEvent.setup();
      const {rerender} = render(<Fixture />);
      await user.clear(screen.getByLabelText('Meeting date'));

      rerender(<Fixture value="2026-06-01T14:00" />);
      rerender(<Fixture value={null} />);
      expect(screen.getByLabelText('Meeting time')).toHaveValue('');
    });
  });

  it('gives its message and the date field\u2019s message different ids', async () => {
    const user = userEvent.setup();
    render(
      <DateTimeInput
        label="Meeting"
        onChange={() => {}}
        status={{message: 'Outside business hours', type: 'warning'}}
        value={null}
      />,
    );
    await user.type(screen.getByLabelText('Meeting date'), 'nope{Enter}');

    expect(screen.getByRole('alert').id).not.toBe(
      screen.getByText('Outside business hours').id,
    );
  });

  it('auto-fills current time when only date is set', () => {
    const onChange = vi.fn();

    render(<DateTimeInput label="Meeting" onChange={onChange} value={null} />);

    fireEvent.change(screen.getByLabelText('Meeting date'), {
      target: {value: '2026-06-15'},
    });

    const result = onChange.mock.calls[0][0] as Temporal.PlainDateTime;
    expect(result).toBeDefined();
    expect(result.year).toBe(2026);
    expect(result.month).toBe(6);
    expect(result.day).toBe(15);
  });

  it('auto-fills today when only time is set', () => {
    const onChange = vi.fn();
    const today = Temporal.Now.plainDateISO();

    render(<DateTimeInput label="Meeting" onChange={onChange} value={null} />);

    fireEvent.change(screen.getByLabelText('Meeting time'), {
      target: {value: '14:30'},
    });

    const result = onChange.mock.calls[0][0] as Temporal.PlainDateTime;
    expect(result).toBeDefined();
    expect(result.year).toBe(today.year);
    expect(result.month).toBe(today.month);
    expect(result.day).toBe(today.day);
    expect(result.hour).toBe(14);
    expect(result.minute).toBe(30);
  });

  it('keeps the auto-filled time within the bounds', () => {
    const onChange = vi.fn();
    const only = Temporal.PlainDateTime.from('2026-05-21T23:59');
    render(
      <DateTimeInput
        label="Meeting"
        max={only}
        min={only}
        onChange={onChange}
        value={null}
      />,
    );
    fireEvent.change(screen.getByLabelText('Meeting date'), {
      target: {value: '2026-05-21'},
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(only);
  });

  it.each([
    {props: {max: Temporal.PlainDateTime.from('2000-01-01T12:00')}},
    {props: {min: Temporal.PlainDateTime.from('2999-01-01T12:00')}},
    {props: {getIsDateDisabled: () => true}},
  ])(
    'waits for a date instead of filling in a disallowed today (%#)',
    ({props}) => {
      const onChange = vi.fn();
      render(
        <DateTimeInput
          label="Meeting"
          {...props}
          onChange={onChange}
          value={null}
        />,
      );
      const timeInput = screen.getByLabelText('Meeting time');
      fireEvent.change(timeInput, {target: {value: '10:00'}});
      expect(onChange).not.toHaveBeenCalled();
      expect(timeInput).toHaveValue('10:00');
      expect(screen.getByLabelText('Meeting date')).toHaveValue('');
    },
  );

  it('passes step through to the time input', () => {
    render(
      <DateTimeInput
        label="Meeting"
        onChange={() => {}}
        step={900}
        value={null}
      />,
    );

    expect(screen.getByLabelText('Meeting time')).toHaveAttribute(
      'step',
      '900',
    );
  });

  it('disables both inputs when isDisabled is true', () => {
    render(
      <DateTimeInput
        isDisabled
        label="Meeting"
        onChange={() => {}}
        value={null}
      />,
    );

    expect(screen.getByLabelText('Meeting date')).toBeDisabled();
    expect(screen.getByLabelText('Meeting time')).toBeDisabled();
  });

  it('shows an app error in place of its own for a rejected date', async () => {
    const user = userEvent.setup();
    render(
      <DateTimeInput
        label="Meeting"
        onChange={() => {}}
        status={{message: 'Invalid date-time', type: 'error'}}
        value={null}
      />,
    );

    const dateInput = screen.getByLabelText('Meeting date');
    await user.type(dateInput, 'nope{Enter}');

    expect(screen.getByRole('alert')).toHaveTextContent('Invalid date-time');
    expect(dateInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Meeting time')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('associates the field label with the date input', () => {
    render(<DateTimeInput label="Meeting" onChange={() => {}} value={null} />);

    const dateInput = screen.getByLabelText('Meeting date');
    const dateInputId = dateInput.getAttribute('id');
    expect(dateInputId).toBeTruthy();
    // eslint-disable-next-line testing-library/no-node-access
    expect(screen.getByText('Meeting').closest('label')).toHaveAttribute(
      'for',
      dateInputId,
    );
  });

  it('forwards ref to the date input', () => {
    const ref = vi.fn<(el: HTMLInputElement | null) => void>();

    render(
      <DateTimeInput
        label="Meeting"
        onChange={() => {}}
        ref={ref}
        value={null}
      />,
    );

    expect(ref).toHaveBeenCalledWith(expect.any(HTMLInputElement));
  });

  it('clamps time to min when date matches the min date', () => {
    const onChange = vi.fn();

    render(
      <DateTimeInput
        label="Meeting"
        min={Temporal.PlainDateTime.from('2026-05-01T08:00')}
        onChange={onChange}
        value={Temporal.PlainDateTime.from('2026-05-01T06:00')}
      />,
    );

    const timeInput = screen.getByLabelText('Meeting time');
    expect(timeInput).toHaveAttribute('min', '08:00');
  });

  it('clamps time to max when date matches the max date', () => {
    const onChange = vi.fn();

    render(
      <DateTimeInput
        label="Meeting"
        max={Temporal.PlainDateTime.from('2026-05-31T18:00')}
        onChange={onChange}
        value={Temporal.PlainDateTime.from('2026-05-31T12:00')}
      />,
    );

    const timeInput = screen.getByLabelText('Meeting time');
    expect(timeInput).toHaveAttribute('max', '18:00');
  });

  it('does not apply time constraints when date differs from min/max date', () => {
    render(
      <DateTimeInput
        label="Meeting"
        max={Temporal.PlainDateTime.from('2026-05-31T18:00')}
        min={Temporal.PlainDateTime.from('2026-05-01T08:00')}
        onChange={() => {}}
        value={Temporal.PlainDateTime.from('2026-05-15T12:00')}
      />,
    );

    const timeInput = screen.getByLabelText('Meeting time');
    expect(timeInput).toHaveAttribute('min', '');
    expect(timeInput).toHaveAttribute('max', '');
  });

  it('clamps the existing time when the date changes to the min boundary', () => {
    const onChange = vi.fn();

    render(
      <DateTimeInput
        label="Meeting"
        min={Temporal.PlainDateTime.from('2026-05-01T08:00')}
        onChange={onChange}
        value={Temporal.PlainDateTime.from('2026-05-15T06:00')}
      />,
    );

    fireEvent.change(screen.getByLabelText('Meeting date'), {
      target: {value: '2026-05-01'},
    });

    const result = onChange.mock.calls[0][0] as Temporal.PlainDateTime;
    expect(result.toPlainDate().toString()).toBe('2026-05-01');
    expect(result.hour).toBe(8);
    expect(result.minute).toBe(0);
  });

  it('clamps to the min rounded up to a whole minute without seconds', () => {
    const onChange = vi.fn();

    render(
      <DateTimeInput
        label="Meeting"
        max={Temporal.PlainDateTime.from('2026-05-31T18:00:30')}
        min={Temporal.PlainDateTime.from('2026-05-01T09:00:30')}
        onChange={onChange}
        value={Temporal.PlainDateTime.from('2026-05-15T06:00')}
      />,
    );

    fireEvent.change(screen.getByLabelText('Meeting date'), {
      target: {value: '2026-05-01'},
    });
    expect(
      (onChange.mock.lastCall?.[0] as Temporal.PlainDateTime).toString(),
    ).toBe('2026-05-01T09:01:00');
  });

  it('clamps to the max rounded down to a whole minute without seconds', () => {
    const onChange = vi.fn();

    render(
      <DateTimeInput
        label="Meeting"
        max={Temporal.PlainDateTime.from('2026-05-31T18:00:30')}
        onChange={onChange}
        value={Temporal.PlainDateTime.from('2026-05-15T20:00')}
      />,
    );

    fireEvent.change(screen.getByLabelText('Meeting date'), {
      target: {value: '2026-05-31'},
    });
    expect(
      (onChange.mock.lastCall?.[0] as Temporal.PlainDateTime).toString(),
    ).toBe('2026-05-31T18:00:00');
  });

  it('keeps seconds in the clamped bound when hasSeconds is set', () => {
    const onChange = vi.fn();

    render(
      <DateTimeInput
        hasSeconds
        label="Meeting"
        min={Temporal.PlainDateTime.from('2026-05-01T09:00:30')}
        onChange={onChange}
        value={Temporal.PlainDateTime.from('2026-05-15T06:00')}
      />,
    );

    fireEvent.change(screen.getByLabelText('Meeting date'), {
      target: {value: '2026-05-01'},
    });
    expect(
      (onChange.mock.lastCall?.[0] as Temporal.PlainDateTime).toString(),
    ).toBe('2026-05-01T09:00:30');
  });

  it('sets the time from a pasted time', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateTimeInput
        label="Meeting"
        onChange={onChange}
        value={Temporal.PlainDateTime.from('2026-05-15T09:00')}
      />,
    );
    await user.click(screen.getByLabelText('Meeting time'));
    await user.paste('2:30 PM');
    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      Temporal.PlainDateTime.from('2026-05-15T14:30'),
    );
  });
});

describe('DateTimeInput onEntryErrorChange', () => {
  it('reports each field\u2019s errors, and null when they end', () => {
    const onEntryErrorChange = vi.fn();
    const initialValue = Temporal.PlainDateTime.from('2026-05-21T09:00');
    function Fixture(): React.JSX.Element {
      const [value, setValue] = useState<PlainDateTime | null>(initialValue);
      return (
        <DateTimeInput
          label="Meeting"
          min={initialValue}
          onChange={setValue}
          onEntryErrorChange={onEntryErrorChange}
          value={value}
        />
      );
    }
    render(<Fixture />);
    const dateInput = screen.getByLabelText('Meeting date');
    const timeInput = screen.getByLabelText('Meeting time');
    fireEvent.change(timeInput, {target: {value: '07:00'}});
    fireEvent.blur(timeInput);
    // Without a date, any time is allowed.
    fireEvent.change(dateInput, {target: {value: 'nope'}});
    fireEvent.blur(dateInput);
    fireEvent.change(dateInput, {target: {value: ''}});

    expect(onEntryErrorChange.mock.calls).toEqual([
      [
        {
          field: 'time',
          kind: 'outOfRange',
          text: '07:00',
          value: Temporal.PlainTime.from('07:00'),
        },
      ],
      [null],
      [{field: 'date', kind: 'unreadable', text: 'nope'}],
      [null],
    ]);
  });

  it('keeps a rejected date when a time is entered', () => {
    const onChange = vi.fn();
    render(<DateTimeInput label="Meeting" onChange={onChange} value={null} />);
    const dateInput = screen.getByLabelText('Meeting date');
    fireEvent.change(dateInput, {target: {value: 'nope'}});
    fireEvent.blur(dateInput);
    onChange.mockClear();

    fireEvent.change(screen.getByLabelText('Meeting time'), {
      target: {value: '09:00'},
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(dateInput).toHaveValue('nope');
  });
});
