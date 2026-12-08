import type {Meta, StoryObj} from '@storybook/react-vite';
import {Columns3, Filter, User} from 'lucide-react';
import {useState} from 'react';
import {Button} from 'components/Button';
import {
  MultiSelect,
  type MultiSelectProps,
} from 'components/MultiSelect/MultiSelect';
import {SelectOption} from 'components/Select';
import {VStack} from 'components/Stack';
import {Toolbar} from 'components/Toolbar';

const options = [
  {label: 'Name', value: 'name'},
  {label: 'Email', value: 'email'},
  {label: 'Role', value: 'role'},
  {label: 'Status', value: 'status'},
];

const optionsWithDisabled = [
  {label: 'Name', value: 'name'},
  {
    isDisabled: true,
    label: 'Email',
    tooltip: 'Email is required and cannot be hidden.',
    value: 'email',
  },
  {label: 'Role', value: 'role'},
  {isDisabled: true, label: 'Status', value: 'status'},
];

const sectionedOptions: MultiSelectProps['options'] = [
  {
    title: 'Identity',
    type: 'section',
    options: [
      {label: 'Name', value: 'name'},
      {label: 'Email', value: 'email'},
    ],
  },
  {type: 'divider'},
  {
    title: 'Account',
    type: 'section',
    options: [
      {label: 'Role', value: 'role'},
      {label: 'Status', value: 'status'},
    ],
  },
];

const meta = {
  title: 'Components/MultiSelect',
  component: MultiSelect,
  args: {
    htmlName: 'columns',
    label: 'Columns',
    options,
    placeholder: 'Select columns',
  },
  argTypes: {
    variant: {
      control: {type: 'select'},
      options: ['outline', 'ghost', 'button'],
    },
  },
} satisfies Meta<MultiSelectProps>;

export default meta;
type Story = StoryObj<MultiSelectProps>;

function MultiSelectStory(args: React.ComponentProps<typeof MultiSelect>) {
  const [value, setValue] = useState<string[]>(['name', 'email']);
  return (
    <MultiSelect
      {...args}
      hasClear
      onChange={setValue}
      startIcon={Columns3}
      value={value}
    />
  );
}

function OverflowBadgesStory(args: React.ComponentProps<typeof MultiSelect>) {
  const [value, setValue] = useState<string[]>([
    'name',
    'email',
    'role',
    'status',
  ]);
  return (
    <MultiSelect
      {...args}
      hasClear
      maxBadges={2}
      onChange={setValue}
      startIcon={Columns3}
      triggerDisplay="badges"
      value={value}
    />
  );
}

function EmptyMultiSelectStory(args: React.ComponentProps<typeof MultiSelect>) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <MultiSelect
      {...args}
      hasClear
      onChange={setValue}
      startIcon={Columns3}
      value={value}
    />
  );
}

function CustomOptionsStory(args: React.ComponentProps<typeof MultiSelect>) {
  const [value, setValue] = useState<string[]>(['name', 'role']);
  return (
    <MultiSelect {...args} hasSearch onChange={setValue} value={value}>
      {option => (
        <SelectOption
          description={`${option.value}.field`}
          icon={User}
          label={option.label ?? option.value}
        />
      )}
    </MultiSelect>
  );
}

function TriggerVariantsStory(args: React.ComponentProps<typeof MultiSelect>) {
  const [ghostValue, setGhostValue] = useState<string[]>(['name', 'email']);
  const [buttonValue, setButtonValue] = useState<string[]>(['role']);

  return (
    <VStack gap={2} width="full">
      <Toolbar
        dividers={['bottom']}
        label="Ghost trigger example"
        size="sm"
        startContent={
          <>
            <Button icon={Filter} label="Filter" variant="ghost" />
            <MultiSelect
              {...args}
              isLabelHidden
              label="Column filter"
              onChange={setGhostValue}
              value={ghostValue}
              variant="ghost"
            />
          </>
        }
      />
      <Toolbar
        dividers={['bottom']}
        label="Button trigger example"
        size="sm"
        startContent={
          <>
            <Button icon={Filter} label="Filter" variant="secondary" />
            <MultiSelect
              {...args}
              isLabelHidden
              label="Column filter"
              onChange={setButtonValue}
              value={buttonValue}
              variant="button"
            />
          </>
        }
      />
    </VStack>
  );
}

export const Default: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'When the MultiSelect is focused and closed, type the beginning of an option label to toggle it without opening the menu. Typing more characters refines the match, and repeating a character cycles through the options that start with it.',
      },
    },
  },
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};
export const Searchable: Story = {
  args: {hasSearch: true},
  parameters: {
    docs: {
      description: {
        story:
          'The dropdown search uses the standard TextInput styling, with a leading search icon and a clear action after typing.',
      },
    },
  },
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};
export const EntriesOnFocus: Story = {
  args: {hasEntriesOnFocus: true},
  parameters: {
    docs: {
      description: {
        story:
          'With `hasEntriesOnFocus`, tabbing to the trigger opens the option list right away, matching AutocompleteInput. Clicking the trigger still toggles it.',
      },
    },
  },
  render: (args: MultiSelectProps) => <EmptyMultiSelectStory {...args} />,
};
export const TriggerVariants: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Ghost triggers share the same hover and focus treatment as ghost Buttons. Button triggers use the standard secondary Button surface. Both inherit their small size from Toolbar.',
      },
    },
  },
  render: (args: MultiSelectProps) => <TriggerVariantsStory {...args} />,
};
export const IndicatorPosition: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The selection checkbox renders before the option content by default. `indicatorPosition="end"` moves it after the content, including on the select-all row. Both positions are logical, so they flip in right-to-left layouts.',
      },
    },
  },
  render: (args: MultiSelectProps) => (
    <VStack gap={4}>
      <MultiSelectStory
        {...args}
        hasSelectAll
        label="Checkbox at start (default)"
      />
      <MultiSelectStory
        {...args}
        hasSelectAll
        indicatorPosition="end"
        label="Checkbox at end"
      />
    </VStack>
  ),
};

export const EmptySearchResults: Story = {
  args: {hasSearch: true, hasSelectAll: true},
  parameters: {
    docs: {
      description: {
        story:
          'Open the menu and type a query that matches nothing, such as "zzz". The menu shows "No results found" (customizable with `emptySearchResultsText`) and hides the select-all row, since there is nothing to select.',
      },
    },
  },
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const NoOptions: Story = {
  args: {emptyOptionsText: 'No columns available', options: []},
  parameters: {
    docs: {
      description: {
        story:
          'With an empty `options` array, the menu shows `emptyOptionsText` (default "No options").',
      },
    },
  },
  render: (args: MultiSelectProps) => <EmptyMultiSelectStory {...args} />,
};

export const Badges: Story = {
  args: {triggerDisplay: 'badges'},
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const Labels: Story = {
  args: {triggerDisplay: 'labels'},
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const DisabledOptions: Story = {
  args: {options: optionsWithDisabled},
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const SectionsAndDividers: Story = {
  args: {options: sectionedOptions},
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const Disabled: Story = {
  args: {isDisabled: true},
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const DisabledWithReason: Story = {
  args: {
    disabledReason: 'Only workspace admins can change this setting',
    isDisabled: true,
  },
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const Loading: Story = {
  args: {isLoading: true},
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const ValidationStatus: Story = {
  args: {
    status: {message: 'Choose at least one column.', type: 'error'},
  },
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const CustomOptions: Story = {
  render: (args: MultiSelectProps) => <CustomOptionsStory {...args} />,
};

export const WithDescriptionAndTooltip: Story = {
  args: {
    description: 'Choose which columns are visible in the table.',
    labelTooltip: 'These settings only affect your current view.',
  },
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const BadgeOverflow: Story = {
  render: (args: MultiSelectProps) => <OverflowBadgesStory {...args} />,
};

export const SelectAll: Story = {
  args: {hasSelectAll: true},
  render: (args: MultiSelectProps) => <EmptyMultiSelectStory {...args} />,
};

export const ReadOnly: Story = {
  args: {isReadOnly: true},
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const CustomCount: Story = {
  args: {
    formatSelectedValue: items => `${items.length} columns selected`,
    triggerDisplay: 'count',
  },
  parameters: {
    docs: {
      description: {
        story:
          'formatSelectedValue customizes count and labels summaries. Clearing the selection shows the placeholder without calling the formatter. Badge mode ignores the formatter, and the field label remains the accessible name.',
      },
    },
  },
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};

export const CustomLabelSummary: Story = {
  args: {
    formatSelectedValue: items =>
      items.map(item => `${item.label} (${item.value})`).join(' • '),
    triggerDisplay: 'labels',
  },
  render: (args: MultiSelectProps) => <MultiSelectStory {...args} />,
};
