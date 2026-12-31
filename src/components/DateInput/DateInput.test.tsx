import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {
  DateInput,
  type DateEntryError,
  type DateFormat,
  type DateInputProps,
  type PlainDate,
} from 'components/DateInput/DateInput';
import type {InputStatus} from 'components/Field';
import {inputRecipe, inputStyles} from 'components/Field/inputStyles';
import {
  DATE_FORMAT_LONG,
  plainDateCreate,
  plainDateFormat,
  plainDateToday,
} from 'internal/plainDate';
import {getBrowserTimezoneID} from 'internal/time';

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

/**
 * Wraps DateInput with local state so that typed input, Enter, and blur
 * behave the way they do for a real controlled consumer.
 */
function ControlledDateInput({
  format,
  getIsDateDisabled,
  initialValue,
  label = 'Due date',
  max,
  min,
  onChange,
  status,
}: {
  format?: DateFormat;
  getIsDateDisabled?: (date: PlainDate) => boolean;
  initialValue?: PlainDate;
  label?: string;
  max?: PlainDate;
  min?: PlainDate;
  onChange?: (value: PlainDate | null) => void;
  status?: InputStatus;
}): React.JSX.Element {
  const [value, setValue] = useState<PlainDate | null>(initialValue ?? null);
  return (
    <DateInput
      format={format}
      getIsDateDisabled={getIsDateDisabled}
      label={label}
      max={max}
      min={min}
      onChange={next => {
        setValue(next);
        onChange?.(next);
      }}
      status={status}
      value={value}
    />
  );
}

describe('DateInput', () => {
  it('gives up focus when it becomes read-only', async () => {
    const user = userEvent.setup();
    const {rerender} = render(
      <DateInput label="When" onChange={() => {}} value={null} />,
    );
    const field = screen.getByRole('combobox', {name: 'When'});
    await user.click(field);
    expect(field).toHaveFocus();

    rerender(
      <DateInput isReadOnly label="When" onChange={() => {}} value={null} />,
    );
    expect(field).not.toHaveFocus();
  });

  it.each([{isDisabled: true}, {isReadOnly: true}])(
    'closes the calendar when the field changes to %o',
    async props => {
      const user = userEvent.setup();
      const {rerender} = render(
        <DateInput label="When" onChange={() => {}} value={null} />,
      );
      const field = screen.getByRole('combobox', {name: 'When'});
      await user.click(screen.getByRole('button', {name: 'Choose When'}));
      expect(field).toHaveAttribute('aria-expanded', 'true');

      rerender(
        <DateInput label="When" onChange={() => {}} value={null} {...props} />,
      );
      expect(field).toHaveAttribute('aria-expanded', 'false');

      // It stays closed once the field can be edited again.
      rerender(<DateInput label="When" onChange={() => {}} value={null} />);
      expect(field).toHaveAttribute('aria-expanded', 'false');
    },
  );

  it('insets the calendar button to match its block inset', () => {
    render(<DateInput label="Due date" onChange={vi.fn()} value={null} />);

    const input = screen.getByRole('combobox', {name: 'Due date'});
    // eslint-disable-next-line testing-library/no-node-access -- verifying CSS classes on the input wrapper
    const wrapper = input.parentElement;
    expect(wrapper).toHaveClass(
      ...inputRecipe({hasStartButton: true, size: 'md'}).split(' '),
    );
    expect(wrapper).not.toHaveClass('silver-ps_3');
  });

  it('renders a formatted date and clears it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <DateInput
        hasClear
        label="Due date"
        onChange={onChange}
        value={plainDateCreate(2026, 5, 21)}
      />,
    );

    expect(screen.getByRole('combobox', {name: 'Due date'})).toHaveValue(
      'May 21, 2026',
    );
    const clearButton = screen.getByRole('button', {name: 'Clear Due date'});
    expect(clearButton).toHaveClass(inputStyles.clearButton);
    await user.click(clearButton);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('renders the default placeholder when no value is set', () => {
    render(<DateInput label="Due date" onChange={() => {}} value={null} />);

    expect(screen.getByRole('combobox', {name: 'Due date'})).toHaveAttribute(
      'placeholder',
      'e.g. May 21, 2026',
    );
  });

  it('renders a calendar trigger button', () => {
    render(
      <DateInput
        label="Due date"
        onChange={() => {}}
        value={plainDateCreate(2026, 5, 21)}
      />,
    );

    const trigger = screen.getByRole('button', {name: 'Choose Due date'});
    expect(trigger).toBeInTheDocument();
    expect(trigger).toBeEnabled();
  });

  it('disables the calendar trigger when disabled', () => {
    render(
      <DateInput
        isDisabled
        label="Due date"
        onChange={() => {}}
        value={plainDateCreate(2026, 5, 21)}
      />,
    );

    expect(
      screen.getByRole('button', {name: 'Choose Due date'}),
    ).toBeDisabled();
  });

  it('disables the input and hides the clear button when disabled', () => {
    render(
      <DateInput
        hasClear
        isDisabled
        label="Due date"
        onChange={() => {}}
        value={plainDateCreate(2026, 5, 21)}
      />,
    );

    expect(screen.getByRole('combobox', {name: 'Due date'})).toBeDisabled();
    expect(
      screen.queryByRole('button', {name: 'Clear Due date'}),
    ).not.toBeInTheDocument();
  });

  it('hides the clear button when isLoading is true', () => {
    render(
      <DateInput
        hasClear
        isLoading
        label="Due date"
        onChange={() => {}}
        value={plainDateCreate(2026, 5, 21)}
      />,
    );

    expect(
      screen.queryByRole('button', {name: 'Clear Due date'}),
    ).not.toBeInTheDocument();
  });

  it('renders error status with aria-invalid', () => {
    render(
      <DateInput
        label="Due date"
        onChange={() => {}}
        status={{message: 'Date is required', type: 'error'}}
        value={null}
      />,
    );

    expect(screen.getByRole('combobox', {name: 'Due date'})).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByText('Date is required')).toBeInTheDocument();
  });

  it('sets aria-required when isRequired is true', () => {
    render(
      <DateInput
        data-testid="date-field"
        isRequired
        label="Due date"
        onChange={() => {}}
        value={null}
      />,
    );

    expect(screen.getByTestId('date-field')).toBeRequired();
  });

  it('renders optional indicator text', () => {
    render(
      <DateInput
        isOptional
        label="Due date"
        onChange={() => {}}
        value={null}
      />,
    );

    expect(screen.getByText('Optional')).toBeInTheDocument();
  });

  it('visually hides the label when isLabelHidden is true', () => {
    render(
      <DateInput
        isLabelHidden
        label="Due date"
        onChange={() => {}}
        value={null}
      />,
    );

    const label = screen.getByText('Due date');
    expect(label).toBeInTheDocument();
  });

  it('forwards data-testid to the input', () => {
    render(
      <DateInput
        data-testid="date-field"
        label="Due date"
        onChange={() => {}}
        value={null}
      />,
    );

    expect(screen.getByTestId('date-field')).toBeInTheDocument();
  });

  it('forwards ref to the input element', () => {
    let inputEl: HTMLInputElement | null = null;

    render(
      <DateInput
        label="Due date"
        onChange={() => {}}
        ref={node => {
          inputEl = node;
        }}
        value={null}
      />,
    );

    expect(inputEl).toBe(screen.getByRole('combobox', {name: 'Due date'}));
    expect(inputEl).toBeInstanceOf(HTMLInputElement);
  });

  it('forwards className and style to the field root', () => {
    const {container} = render(
      <DateInput
        className="custom-field"
        label="Due date"
        onChange={() => {}}
        style={{marginBottom: '8px'}}
        value={null}
      />,
    );

    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- className/style land on the Field root, which has no role or testid
    const root = container.querySelector('.custom-field');
    expect(root).toBeInTheDocument();
    expect(root).toHaveStyle({marginBottom: '8px'});
    expect(root).toHaveTextContent('Due date');
  });

  describe('format', () => {
    const january = plainDateCreate(2026, 1, 15);

    it.each([
      ['long' as const, 'January 15, 2026'],
      ['short' as const, 'Jan 15, 2026'],
      ['iso' as const, '2026-01-15'],
    ])('renders the %s preset', (format, expected) => {
      render(
        <DateInput
          format={format}
          label="Due date"
          onChange={() => {}}
          value={january}
        />,
      );

      expect(screen.getByRole('combobox', {name: 'Due date'})).toHaveValue(
        expected,
      );
    });

    it('defaults to the long preset', () => {
      render(
        <DateInput label="Due date" onChange={() => {}} value={january} />,
      );

      expect(screen.getByRole('combobox', {name: 'Due date'})).toHaveValue(
        'January 15, 2026',
      );
    });

    it('honors a formatting function', () => {
      render(
        <DateInput
          format={date => `${date.day}/${date.month}/${date.year}`}
          label="Due date"
          onChange={() => {}}
          value={january}
        />,
      );

      expect(screen.getByRole('combobox', {name: 'Due date'})).toHaveValue(
        '15/1/2026',
      );
    });

    it('shows the typed text while editing, then reformats on blur', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <ControlledDateInput
          format="short"
          initialValue={january}
          onChange={onChange}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      expect(input).toHaveValue('Jan 15, 2026');

      await user.clear(input);
      await user.type(input, '2026-02-03');
      expect(input).toHaveValue('2026-02-03');

      fireEvent.blur(input);

      expect(onChange).toHaveBeenLastCalledWith(plainDateCreate(2026, 2, 3));
      expect(input).toHaveValue('Feb 3, 2026');
    });

    it('re-parses a value displayed in the short preset', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <ControlledDateInput
          format="short"
          initialValue={january}
          onChange={onChange}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      const displayed = (input as HTMLInputElement).value;

      await user.clear(input);
      await user.type(input, displayed);
      fireEvent.blur(input);

      expect(input).toHaveValue(displayed);
      expect(onChange).toHaveBeenLastCalledWith(january);
    });
  });

  describe('keyboard interaction', () => {
    it('commits a typed ISO date on Enter', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(<ControlledDateInput onChange={onChange} />);

      const input = screen.getByRole('combobox', {name: 'Due date'});
      await user.click(input);
      await user.type(input, '2026-05-21{Enter}');

      expect(onChange).toHaveBeenLastCalledWith(plainDateCreate(2026, 5, 21));
      expect(input).toHaveValue('May 21, 2026');
    });

    it('commits a typed US-format date on Enter', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(<ControlledDateInput onChange={onChange} />);

      const input = screen.getByRole('combobox', {name: 'Due date'});
      await user.click(input);
      await user.type(input, '05/21/2026{Enter}');

      expect(onChange).toHaveBeenLastCalledWith(plainDateCreate(2026, 5, 21));
      expect(input).toHaveValue('May 21, 2026');
    });

    it('clears the value as soon as the field is emptied', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <ControlledDateInput
          initialValue={plainDateCreate(2026, 5, 21)}
          onChange={onChange}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      await user.clear(input);
      expect(onChange).toHaveBeenLastCalledWith(null);

      await user.keyboard('{Enter}');
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(input).toHaveValue('');
    });

    it('never commits a 3-digit year while a US-format date is typed', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <ControlledDateInput
          max={plainDateCreate(2026, 5, 21)}
          onChange={onChange}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      await user.click(input);
      await user.type(input, '12/31/2026');

      const years = onChange.mock.calls.map(
        call => (call[0] as PlainDate | null)?.year,
      );
      expect(years).not.toContain(202);
    });

    it('does nothing when Enter is pressed without any typed input', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(<ControlledDateInput onChange={onChange} />);

      const input = screen.getByRole('combobox', {name: 'Due date'});
      await user.click(input);
      await user.keyboard('{Enter}');

      expect(onChange).not.toHaveBeenCalled();
    });

    it('commits pending input on blur', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <ControlledDateInput
          initialValue={plainDateCreate(2026, 5, 21)}
          onChange={onChange}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      await user.clear(input);
      await user.tab();

      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(input).toHaveValue('');
    });

    it('commits a typed date allowed by getIsDateDisabled', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const disabledDate = plainDateCreate(2026, 5, 21);
      const getIsDateDisabled = (date: PlainDate): boolean =>
        date.equals(disabledDate);

      render(
        <ControlledDateInput
          getIsDateDisabled={getIsDateDisabled}
          onChange={onChange}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      await user.click(input);
      await user.type(input, 'May 22, 2026{Enter}');

      expect(onChange).toHaveBeenLastCalledWith(plainDateCreate(2026, 5, 22));
      expect(input).toHaveValue('May 22, 2026');
    });
  });

  describe('rejected entries', () => {
    const may10 = plainDateCreate(2026, 5, 10);
    const may21 = plainDateCreate(2026, 5, 21);

    async function type(text: string): Promise<HTMLElement> {
      const user = userEvent.setup();
      const input = screen.getByRole('combobox', {name: 'Due date'});
      await user.clear(input);
      await user.type(input, text);
      return input;
    }

    it.each([
      {props: {}, text: 'not a date', message: 'Enter a valid date'},
      {props: {}, text: 'Feb 30, 2026', message: 'Enter a valid date'},
      {
        props: {max: may21},
        text: 'May 22, 2026',
        message: 'Choose a date on or before May 21, 2026',
      },
      {
        props: {format: 'iso', min: may10},
        text: '2026-05-09',
        message: 'Choose a date on or after 2026-05-10',
      },
      {
        props: {max: may21, min: may10},
        text: 'May 22, 2026',
        message: 'Choose a date between May 10, 2026 and May 21, 2026',
      },
      {
        props: {getIsDateDisabled: date => date.equals(may21)},
        text: 'May 21, 2026',
        message: 'That date isn\u2019t available',
      },
    ] satisfies {
      message: string;
      props: Partial<DateInputProps>;
      text: string;
    }[])(
      'keeps "$text" and shows "$message" once it is finished',
      async ({message, props, text}) => {
        const onChange = vi.fn();
        render(<ControlledDateInput {...props} onChange={onChange} />);

        const input = await type(text);
        expect(input).not.toHaveAttribute('aria-invalid');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();

        await userEvent.keyboard('{Enter}');
        expect(input).toHaveValue(text);
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(input).toHaveAccessibleDescription(message);
        expect(screen.getByRole('alert')).toHaveTextContent(message);
        // Once per entry, not once per keystroke.
        expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
      },
    );

    it('takes back a partial date once the text moves past it', async () => {
      const onChange = vi.fn();
      render(
        <ControlledDateInput
          initialValue={may10}
          max={may21}
          onChange={onChange}
        />,
      );

      // Passes through 12/31/20 (2020), which is allowed.
      const input = await type('12/31/20');
      expect(onChange).toHaveBeenLastCalledWith(plainDateCreate(2020, 12, 31));
      await userEvent.type(input, '2');
      expect(onChange).toHaveBeenLastCalledWith(null);

      await userEvent.type(input, '6');
      await userEvent.tab();
      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(input).toHaveValue('12/31/2026');
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('keeps the error while correcting, until the text is allowed', async () => {
      render(<ControlledDateInput />);
      const input = await type('5/21/202x{Enter}');

      await userEvent.type(input, '{Backspace}');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      await userEvent.type(input, '6');
      expect(input).not.toHaveAttribute('aria-invalid');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      // Later mistakes are not flagged until they are finished either.
      await userEvent.type(input, 'x');
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('clears the error when the text is emptied', async () => {
      render(<ControlledDateInput />);
      const input = await type('nope{Enter}');

      await userEvent.clear(input);
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('can be cleared with the clear button', async () => {
      render(
        <DateInput
          hasClear
          label="Due date"
          onChange={() => {}}
          value={null}
        />,
      );
      const input = await type('nope{Enter}');

      await userEvent.click(
        screen.getByRole('button', {name: 'Clear Due date'}),
      );
      expect(input).toHaveValue('');
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('is replaced by a date picked in the calendar', async () => {
      render(<ControlledDateInput />);
      const input = await type('nope{Enter}');
      const today = plainDateFormat(
        plainDateToday(getBrowserTimezoneID()),
        DATE_FORMAT_LONG,
      );

      await userEvent.keyboard('{ArrowDown}');
      fireEvent.click(
        await screen.findByRole('gridcell', {
          hidden: true,
          name: new RegExp(today),
        }),
      );
      expect(input).toHaveValue(today);
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('is replaced by a new value from the parent', async () => {
      const {rerender} = render(
        <DateInput label="Due date" onChange={() => {}} value={null} />,
      );
      const input = await type('nope{Enter}');

      rerender(
        <DateInput label="Due date" onChange={() => {}} value={may10} />,
      );
      expect(input).toHaveValue('May 10, 2026');
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('takes back a date that new bounds rule out before it is finished', async () => {
      const onChange = vi.fn();
      const {rerender} = render(<ControlledDateInput onChange={onChange} />);
      const input = await type('May 21, 2026');
      expect(onChange).toHaveBeenLastCalledWith(may21);

      rerender(<ControlledDateInput max={may10} onChange={onChange} />);
      await userEvent.tab();
      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('is dropped when the field becomes read-only', async () => {
      const {rerender} = render(
        <DateInput label="Due date" onChange={() => {}} value={null} />,
      );
      const input = await type('nope{Enter}');

      rerender(
        <DateInput
          isReadOnly
          label="Due date"
          onChange={() => {}}
          value={null}
        />,
      );
      expect(input).toHaveValue('');
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('reports the date when new bounds allow it', async () => {
      const onChange = vi.fn();
      const {rerender} = render(
        <ControlledDateInput max={may10} onChange={onChange} />,
      );
      const input = await type('May 21, 2026{Enter}');
      onChange.mockClear();

      rerender(<ControlledDateInput max={may21} onChange={onChange} />);
      expect(onChange).toHaveBeenCalledExactlyOnceWith(may21);
      expect(input).toHaveValue('May 21, 2026');
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it.each([
      {type: 'error', shown: 'From the app', hidden: 'Enter a valid date'},
      {type: 'warning', shown: 'Enter a valid date', hidden: 'From the app'},
    ] as const)(
      'shows "$shown" when the app passes a status of type $type',
      async ({hidden, shown, type: statusType}) => {
        render(
          <ControlledDateInput
            status={{message: 'From the app', type: statusType}}
          />,
        );
        const input = await type('nope{Enter}');

        expect(input).toHaveAccessibleDescription(shown);
        expect(screen.queryByText(hidden)).not.toBeInTheDocument();
      },
    );
  });

  describe('accessibility', () => {
    it('exposes combobox semantics that announce the calendar popover', () => {
      render(
        <DateInput
          htmlId="due"
          label="Due date"
          onChange={() => {}}
          value={null}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      expect(input).toHaveAttribute('aria-haspopup', 'dialog');
      expect(input).toHaveAttribute('aria-expanded', 'false');
      expect(input).toHaveAttribute('aria-controls', 'due-calendar');
    });

    it('reflects the open calendar with aria-expanded', async () => {
      const user = userEvent.setup();

      render(<DateInput label="Due date" onChange={() => {}} value={null} />);

      const input = screen.getByRole('combobox', {name: 'Due date'});
      expect(input).toHaveAttribute('aria-expanded', 'false');

      await user.click(screen.getByRole('button', {name: 'Choose Due date'}));

      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'true');
      });
    });
  });

  describe('calendar popover', () => {
    it('opens the calendar, commits a selected date, and closes', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <DateInput
          label="Due date"
          onChange={onChange}
          value={plainDateCreate(2026, 5, 21)}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      expect(input).toHaveAttribute('aria-expanded', 'false');

      await user.click(screen.getByRole('button', {name: 'Choose Due date'}));
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'true');
      });

      fireEvent.click(
        screen.getByRole('gridcell', {hidden: true, name: /May 22, 2026/}),
      );

      expect(onChange).toHaveBeenCalledWith(plainDateCreate(2026, 5, 22));
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'false');
      });
    });

    it('closes the calendar without changing the value when toggled shut', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <DateInput
          label="Due date"
          onChange={onChange}
          value={plainDateCreate(2026, 5, 21)}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Due date'});
      const trigger = screen.getByRole('button', {name: 'Choose Due date'});

      await user.click(trigger);
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'true');
      });

      await user.click(trigger);
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'false');
      });
      expect(onChange).not.toHaveBeenCalled();
    });

    it('opens the calendar when ArrowDown is pressed in the field', async () => {
      const user = userEvent.setup();

      render(<DateInput label="Due date" onChange={() => {}} value={null} />);

      const input = screen.getByRole('combobox', {name: 'Due date'});
      expect(input).toHaveAttribute('aria-expanded', 'false');

      await user.click(input);
      await user.keyboard('{ArrowDown}');

      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'true');
      });
    });

    it('focuses the selected date when opened', async () => {
      const user = userEvent.setup();

      render(
        <DateInput
          label="Due date"
          onChange={() => {}}
          value={plainDateCreate(2026, 5, 21)}
        />,
      );

      await user.click(screen.getByRole('button', {name: 'Choose Due date'}));

      await waitFor(() => {
        expect(
          screen.getByRole('gridcell', {name: /May 21, 2026/}),
        ).toHaveFocus();
      });
    });

    it('focuses today when opened without a value', async () => {
      const user = userEvent.setup();
      // With no selection, today's cell carries the roving tabindex. Match how
      // Calendar derives today (browser timezone) so the label lines up.
      const today = plainDateToday(getBrowserTimezoneID());
      const todayLabel = plainDateFormat(today, DATE_FORMAT_LONG);

      render(<DateInput label="Due date" onChange={() => {}} value={null} />);

      await user.click(screen.getByRole('button', {name: 'Choose Due date'}));

      await waitFor(() => {
        expect(
          screen.getByRole('gridcell', {name: new RegExp(todayLabel)}),
        ).toHaveFocus();
      });
    });
  });
});

describe('DateInput onEntryErrorChange', () => {
  const props = {label: 'Due', onChange: () => {}, value: null};
  const may21 = plainDateCreate(2026, 5, 21);

  it.each([
    {error: {kind: 'unreadable', text: 'nope'}, rules: {}},
    {error: {kind: 'incomplete', text: 'May 21'}, rules: {}},
    {error: {kind: 'nonexistent', text: 'Feb 30, 2026'}, rules: {}},
    {
      error: {kind: 'outOfRange', text: '2026-05-21', value: may21},
      rules: {max: plainDateCreate(2026, 5, 20)},
    },
    {
      error: {kind: 'unavailable', text: '2026-05-21', value: may21},
      rules: {getIsDateDisabled: () => true},
    },
  ])('reports $error.kind once it is finished', ({error, rules}) => {
    const onEntryErrorChange = vi.fn();
    render(
      <DateInput
        {...props}
        {...rules}
        onEntryErrorChange={onEntryErrorChange}
      />,
    );
    const input = screen.getByLabelText('Due');
    fireEvent.change(input, {target: {value: error.text}});
    expect(onEntryErrorChange).not.toHaveBeenCalled();

    fireEvent.blur(input);
    fireEvent.blur(input);
    expect(onEntryErrorChange).toHaveBeenCalledExactlyOnceWith(error);

    fireEvent.change(input, {target: {value: ''}});
    expect(onEntryErrorChange.mock.calls).toEqual([[error], [null]]);
  });

  it('reports what new bounds change', () => {
    const onEntryErrorChange = vi.fn();
    const rejected = {...props, onEntryErrorChange};
    const {rerender} = render(
      <DateInput {...rejected} max={plainDateCreate(2026, 5, 20)} />,
    );
    const input = screen.getByLabelText('Due');
    fireEvent.change(input, {target: {value: '2026-05-21'}});
    fireEvent.blur(input);

    rerender(<DateInput {...rejected} getIsDateDisabled={() => true} />);
    expect(onEntryErrorChange).toHaveBeenLastCalledWith(
      expect.objectContaining({kind: 'unavailable'}),
    );
    rerender(<DateInput {...rejected} />);
    expect(onEntryErrorChange).toHaveBeenLastCalledWith(null);
    expect(onEntryErrorChange).toHaveBeenCalledTimes(3);
  });

  it('lets the app show its own message', () => {
    function Fixture(): React.JSX.Element {
      const [error, setError] = useState<DateEntryError | null>(null);
      return (
        <DateInput
          {...props}
          onEntryErrorChange={setError}
          status={
            error == null
              ? undefined
              : {message: `Not a date: ${error.text}`, type: 'error'}
          }
        />
      );
    }
    render(<Fixture />);
    const input = screen.getByLabelText('Due');
    fireEvent.change(input, {target: {value: 'nope'}});
    fireEvent.blur(input);
    expect(input).toHaveAccessibleDescription('Not a date: nope');

    fireEvent.change(input, {target: {value: '2026-05-21'}});
    expect(input).not.toHaveAttribute('aria-invalid');
  });
});
