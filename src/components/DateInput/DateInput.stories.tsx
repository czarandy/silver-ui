/* eslint-disable @eslint-react/rules-of-hooks -- Storybook render functions support hooks */

import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState} from 'react';
import {
  DateInput,
  type DateEntryError,
  type DateInputProps,
} from 'components/DateInput/DateInput';
import {plainDateCreate, type PlainDate} from 'internal/plainDate';

const meta = {
  title: 'Components/DateInput',
  component: DateInput,
  argTypes: {
    getIsDateDisabled: {control: false},
    max: {control: false},
    min: {control: false},
    value: {control: false},
  },
  args: {label: 'Due date'},
} satisfies Meta<DateInputProps>;

export default meta;
type Story = StoryObj<DateInputProps>;

export const Default: Story = {
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const Placeholder: Story = {
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(null);
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const WithConstraints: Story = {
  args: {hasClear: true},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return (
      <DateInput
        {...args}
        max={plainDateCreate(2026, 5, 28)}
        min={plainDateCreate(2026, 5, 10)}
        onChange={setValue}
        value={value}
      />
    );
  },
};

export const RejectedEntry: Story = {
  args: {
    description: 'Type a date after May 28, 2026 and press Enter.',
    max: plainDateCreate(2026, 5, 28),
  },
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(null);
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

/**
 * Replace the built-in message using `onEntryErrorChange` and `status`.
 */
export const CustomEntryError: Story = {
  args: {
    description: 'Type a weekend date and press Enter.',
    getIsDateDisabled: date => date.dayOfWeek > 5,
  },
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(null);
    const [error, setError] = useState<DateEntryError | null>(null);
    return (
      <DateInput
        {...args}
        onChange={setValue}
        onEntryErrorChange={setError}
        status={
          error?.kind === 'unavailable'
            ? {message: 'Pick a weekday', type: 'error'}
            : undefined
        }
        value={value}
      />
    );
  },
};

export const Disabled: Story = {
  args: {isDisabled: true},
  render: (args: DateInputProps) => (
    <DateInput
      {...args}
      onChange={() => {}}
      value={plainDateCreate(2026, 5, 21)}
    />
  ),
};

export const Loading: Story = {
  args: {isLoading: true},
  render: (args: DateInputProps) => (
    <DateInput
      {...args}
      onChange={() => {}}
      value={plainDateCreate(2026, 5, 21)}
    />
  ),
};

export const WithDescription: Story = {
  args: {description: 'Choose the date this task is due.'},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const Required: Story = {
  args: {isRequired: true},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const Optional: Story = {
  args: {isOptional: true},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const HiddenLabel: Story = {
  args: {isLabelHidden: true},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const ErrorStatus: Story = {
  args: {status: {message: 'Date is required', type: 'error'}},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(null);
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const WarningStatus: Story = {
  args: {status: {message: 'Date is in the past', type: 'warning'}},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2024, 1, 15),
    );
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const SuccessStatus: Story = {
  args: {status: {message: 'Date is available', type: 'success'}},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const Sizes: Story = {
  render: () => {
    const [sm, setSm] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    const [md, setMd] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    const [lg, setLg] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
        <DateInput label="Small" onChange={setSm} size="sm" value={sm} />
        <DateInput label="Medium" onChange={setMd} size="md" value={md} />
        <DateInput label="Large" onChange={setLg} size="lg" value={lg} />
      </div>
    );
  },
};

export const Formats: Story = {
  render: () => {
    const [long, setLong] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 1, 15),
    );
    const [short, setShort] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 1, 15),
    );
    const [iso, setIso] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 1, 15),
    );
    const [custom, setCustom] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 1, 15),
    );
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
        <DateInput
          description="January 15, 2026"
          format="long"
          label="Long (default)"
          onChange={setLong}
          value={long}
        />
        <DateInput
          description="Jan 15, 2026"
          format="short"
          label="Short"
          onChange={setShort}
          value={short}
        />
        <DateInput
          description="2026-01-15"
          format="iso"
          label="ISO"
          onChange={setIso}
          value={iso}
        />
        <DateInput
          description="Any function of the selected date"
          format={date => `${date.month}/${date.day}/${date.year}`}
          label="Custom function"
          onChange={setCustom}
          value={custom}
        />
      </div>
    );
  },
};

export const WithLabelTooltip: Story = {
  args: {labelTooltip: 'The date by which this task should be completed.'},
  render: (args: DateInputProps) => {
    const [value, setValue] = useState<PlainDate | null>(() =>
      plainDateCreate(2026, 5, 21),
    );
    return <DateInput {...args} onChange={setValue} value={value} />;
  },
};

export const ReadOnly: Story = {
  args: {hasClear: true, isReadOnly: true},
  render: (args: DateInputProps) => (
    <DateInput
      {...args}
      onChange={() => {}}
      value={plainDateCreate(2026, 5, 21)}
    />
  ),
};
