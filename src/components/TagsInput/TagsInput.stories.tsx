import type {Meta, StoryObj} from '@storybook/react-vite';
import {Users} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  createStaticSearchSource,
  type SearchableItem,
  type SearchSource,
} from 'components/AutocompleteInput';
import {VStack} from 'components/Stack';
import {TagsInput, type TagsInputProps} from 'components/TagsInput/TagsInput';

const people: SearchableItem[] = [
  {id: 'ada', label: 'Ada Lovelace'},
  {id: 'grace', label: 'Grace Hopper'},
  {id: 'katherine', label: 'Katherine Johnson'},
  {id: 'margaret', label: 'Margaret Hamilton'},
  {id: 'hedy', label: 'Hedy Lamarr'},
];

function matchesLabel(item: SearchableItem, query: string): boolean {
  return item.label.toLowerCase().includes(query.trim().toLowerCase());
}

// The first five items stand in for recent picks, filtered and returned
// instantly by `bootstrap`; `search` finds every match after a delay.
function createAsyncSource<T extends SearchableItem>(
  items: T[],
  delayMs = 700,
): SearchSource<T> & {search: (query: string) => Promise<T[]>} {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return {
    bootstrap: query =>
      items.slice(0, 5).filter(item => matchesLabel(item, query)),
    cancel: () => {
      if (timeout != null) {
        clearTimeout(timeout);
      }
    },
    search: async query =>
      new Promise(resolve => {
        timeout = setTimeout(() => {
          resolve(items.filter(item => matchesLabel(item, query)));
        }, delayMs);
      }),
  };
}

function TagsInputStory(
  args: React.ComponentProps<typeof TagsInput>,
): React.JSX.Element {
  const [value, setValue] = useState<SearchableItem[]>([people[0]]);
  const source = useMemo(() => createStaticSearchSource(people), []);
  return (
    <TagsInput
      {...args}
      debounceMs={0}
      hasEntriesOnFocus
      onChange={(items, change) => {
        setValue(items);
        args.onChange(items, change);
      }}
      searchSource={source}
      startIcon={Users}
      value={value}
    />
  );
}

function EmptyTagsInputStory(
  args: React.ComponentProps<typeof TagsInput>,
): React.JSX.Element {
  const [value, setValue] = useState<SearchableItem[]>([]);
  const source = useMemo(() => createStaticSearchSource(people), []);
  return (
    <TagsInput
      {...args}
      debounceMs={0}
      hasEntriesOnFocus
      onChange={(items, change) => {
        setValue(items);
        args.onChange(items, change);
      }}
      searchSource={source}
      startIcon={Users}
      value={value}
    />
  );
}

const meta = {
  title: 'Components/TagsInput',
  component: TagsInput,
  args: {
    htmlName: 'team',
    label: 'Team',
    onChange: () => {},
    placeholder: 'Search people',
  },
  render: (args: TagsInputProps): React.JSX.Element => (
    <TagsInputStory {...args} />
  ),
} satisfies Meta<TagsInputProps>;

export default meta;
type Story = StoryObj<TagsInputProps>;

export const Default: Story = {};

export const Empty: Story = {
  render: (args: TagsInputProps): React.JSX.Element => (
    <EmptyTagsInputStory {...args} />
  ),
};

export const Creatable: Story = {
  args: {hasCreate: true},
};

export const CreatableWithLimit: Story = {
  args: {
    createItem: rawValue =>
      rawValue.trim().length > 12
        ? null
        : {id: rawValue.trim(), label: rawValue.trim()},
    description: 'New names can be up to 12 characters.',
    hasCreate: true,
  },
};

export const CreateOnBlur: Story = {
  args: {
    createItemOnBlur: rawValue => ({id: rawValue, label: rawValue}),
    placeholder: 'Type a name, then click away',
  },
};

export const WithClear: Story = {
  args: {hasClear: true},
};

function AsyncSearchStory(
  args: React.ComponentProps<typeof TagsInput>,
): React.JSX.Element {
  const [value, setValue] = useState<SearchableItem[]>([]);
  const source = useMemo(() => createAsyncSource(people), []);
  return (
    <TagsInput
      {...args}
      debounceMs={0}
      onChange={(items, change) => {
        setValue(items);
        args.onChange(items, change);
      }}
      searchSource={source}
      startIcon={Users}
      value={value}
    />
  );
}

export const AsyncSearch: Story = {
  render: (args: TagsInputProps): React.JSX.Element => (
    <AsyncSearchStory {...args} />
  ),
};

export const CreatableWithMinQueryLength: Story = {
  args: {
    description:
      'Recent people match as you type; from 3 characters the directory is searched and you can create a tag.',
    hasCreate: true,
    minQueryLength: 3,
  },
  render: (args: TagsInputProps): React.JSX.Element => (
    <AsyncSearchStory {...args} />
  ),
};

export const MaxEntries: Story = {
  args: {maxEntries: 2},
};

export const Disabled: Story = {
  args: {isDisabled: true},
};

// `hasClear` is set to show that read-only suppresses the clear button (and
// typing) without applying the disabled opacity.
export const ReadOnly: Story = {
  args: {hasClear: true, isReadOnly: true},
};

export const Small: Story = {
  args: {size: 'sm'},
};

export const Large: Story = {
  args: {size: 'lg'},
};

export const Required: Story = {
  args: {isRequired: true},
};

export const Error: Story = {
  args: {
    status: {message: 'At least one team member is required.', type: 'error'},
  },
};

export const Warning: Story = {
  args: {
    status: {message: 'This team has limited capacity.', type: 'warning'},
  },
};

function OverflowInlineStory(
  args: React.ComponentProps<typeof TagsInput>,
): React.JSX.Element {
  const [val, setVal] = useState<SearchableItem[]>(people.slice(0, 4));
  const source = useMemo(() => createStaticSearchSource(people), []);
  return (
    <div style={{maxWidth: 400}}>
      <TagsInput
        {...args}
        debounceMs={0}
        hasEntriesOnFocus
        onChange={(items, change) => {
          setVal(items);
          args.onChange(items, change);
        }}
        searchSource={source}
        tagOverflowBehavior="unfocusedInline"
        value={val}
      />
    </div>
  );
}

export const OverflowInline: Story = {
  render: (args: TagsInputProps): React.JSX.Element => (
    <OverflowInlineStory {...args} />
  ),
};

function OverflowBehaviorsStory(
  args: React.ComponentProps<typeof TagsInput>,
): React.JSX.Element {
  const [inlineValue, setInlineValue] = useState<SearchableItem[]>(
    people.slice(0, 5),
  );
  const [popoverValue, setPopoverValue] = useState<SearchableItem[]>(
    people.slice(0, 5),
  );
  const source = useMemo(() => createStaticSearchSource(people), []);

  return (
    <div
      style={{
        display: 'grid',
        gap: 24,
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        maxWidth: 720,
      }}>
      <TagsInput
        {...args}
        debounceMs={0}
        hasEntriesOnFocus
        label="Inline overflow"
        onChange={(items, change) => {
          setInlineValue(items);
          args.onChange(items, change);
        }}
        searchSource={source}
        startIcon={Users}
        tagOverflowBehavior="unfocusedInline"
        value={inlineValue}
      />
      <TagsInput
        {...args}
        debounceMs={0}
        hasEntriesOnFocus
        label="Popover overflow"
        onChange={(items, change) => {
          setPopoverValue(items);
          args.onChange(items, change);
        }}
        searchSource={source}
        startIcon={Users}
        tagOverflowBehavior="unfocusedLayer"
        value={popoverValue}
      />
    </div>
  );
}

export const OverflowBehaviors: Story = {
  render: (args: TagsInputProps): React.JSX.Element => (
    <OverflowBehaviorsStory {...args} />
  ),
};

function InitialSuggestionsComparisonStory(args: TagsInputProps) {
  const [syncValue, setSyncValue] = useState<SearchableItem[]>([people[0]]);
  const [asyncValue, setAsyncValue] = useState<SearchableItem[]>([people[0]]);
  const syncSource = useMemo(() => createStaticSearchSource(people), []);
  const asyncSource = useMemo(() => {
    const source = createAsyncSource(people, 1000);
    return {
      ...source,
      bootstrap: async (query: string) => source.search(query),
    };
  }, []);

  return (
    <VStack gap={4}>
      <TagsInput
        {...args}
        description="Focus to show in-memory suggestions immediately."
        hasEntriesOnFocus
        label="Synchronous initial suggestions"
        onChange={setSyncValue}
        searchSource={syncSource}
        value={syncValue}
      />
      <TagsInput
        {...args}
        description="Focus to load suggestions after a one-second delay."
        hasEntriesOnFocus
        label="Asynchronous initial suggestions"
        onChange={setAsyncValue}
        searchSource={asyncSource}
        value={asyncValue}
      />
    </VStack>
  );
}

export const InitialSuggestionsComparison: Story = {
  render: (args: TagsInputProps) => (
    <InitialSuggestionsComparisonStory {...args} />
  ),
};
