import type {Meta, StoryObj} from '@storybook/react-vite';
import {Users} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  combineSearchSources,
  createLocalSearchSource,
  createRemoteSearchSource,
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

const DELAY_MS = 700;

function matchesLabel(item: SearchableItem, query: string): boolean {
  return item.label.toLowerCase().includes(query.trim().toLowerCase());
}

async function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timeout);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

// Remote search: matches every item after a server-like delay.
function createRemotePeopleSource<T extends SearchableItem>(
  items: T[],
  {
    delayMs = DELAY_MS,
    minQueryLength,
  }: {delayMs?: number; minQueryLength?: number} = {},
): SearchSource<T> {
  return createRemoteSearchSource(
    async (query, signal) => {
      await delay(delayMs, signal);
      return items.filter(item => matchesLabel(item, query));
    },
    {debounceMs: 200, minQueryLength},
  );
}

// The first few items stand in for recent picks, matched instantly, ahead of
// a slower remote search over every item.
function createRecentAndRemoteSource<T extends SearchableItem>(
  items: T[],
  {
    minQueryLength,
    recentCount = 3,
  }: {minQueryLength?: number; recentCount?: number} = {},
): SearchSource<T> {
  const recentItems = items.slice(0, recentCount);
  return combineSearchSources(
    createLocalSearchSource(query =>
      recentItems.filter(item => matchesLabel(item, query)),
    ),
    createRemotePeopleSource(items, {minQueryLength}),
  );
}

// Suggestions loaded from a server once, when the input first gains focus.
function createLoadedSource<T extends SearchableItem>(
  items: T[],
  delayMs: number,
): SearchSource<T> {
  let loadedItems: T[] = [];
  return createLocalSearchSource(
    query => loadedItems.filter(item => matchesLabel(item, query)),
    {
      load: async () => {
        await delay(delayMs);
        loadedItems = items;
      },
    },
  );
}

function TagsInputStory(
  args: React.ComponentProps<typeof TagsInput>,
): React.JSX.Element {
  const [value, setValue] = useState<SearchableItem[]>([people[0]]);
  const source = useMemo(() => createStaticSearchSource(people), []);
  return (
    <TagsInput
      {...args}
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
  const source = useMemo(() => createRemotePeopleSource(people), []);
  return (
    <TagsInput
      {...args}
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

function CreatableWithMinQueryLengthStory(
  args: React.ComponentProps<typeof TagsInput>,
): React.JSX.Element {
  const [value, setValue] = useState<SearchableItem[]>([]);
  const source = useMemo(
    () => createRecentAndRemoteSource(people, {minQueryLength: 3}),
    [],
  );
  return (
    <TagsInput
      {...args}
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

export const CreatableWithMinQueryLength: Story = {
  args: {
    description:
      'Recent people match as you type; from 3 characters the directory is searched and you can create a tag.',
    hasCreate: true,
  },
  render: (args: TagsInputProps): React.JSX.Element => (
    <CreatableWithMinQueryLengthStory {...args} />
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

function LockedTagStory(
  args: React.ComponentProps<typeof TagsInput>,
): React.JSX.Element {
  const [val, setVal] = useState<SearchableItem[]>(people.slice(0, 3));
  const source = useMemo(() => createStaticSearchSource(people), []);
  return (
    <TagsInput
      {...args}
      getIsItemRemovable={item => item.id !== 'katherine'}
      hasClear
      onChange={setVal}
      searchSource={source}
      value={val}
    />
  );
}

// Katherine can't be removed: there is no remove button, Clear keeps the tag,
// and Backspace does nothing while it is last.
export const LockedTag: Story = {
  render: (args: TagsInputProps) => <LockedTagStory {...args} />,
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
  const asyncSource = useMemo(() => createLoadedSource(people, 1000), []);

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
