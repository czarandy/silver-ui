/* eslint-disable @eslint-react/rules-of-hooks -- Storybook render functions support hooks */

import type {Meta, StoryObj} from '@storybook/react-vite';
import {Search, User} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  AutocompleteInput,
  type AutocompleteInputProps,
} from 'components/AutocompleteInput/AutocompleteInput';
import {AutocompleteInputItem} from 'components/AutocompleteInput/AutocompleteInputItem';
import {BaseAutocompleteInput} from 'components/AutocompleteInput/BaseAutocompleteInput';
import {
  combineSearchSources,
  createLocalSearchSource,
  createPreloadedSearchSource,
  createRemoteSearchSource,
  createStaticSearchSource,
} from 'components/AutocompleteInput/searchSources';
import type {
  SearchableItem,
  SearchSource,
} from 'components/AutocompleteInput/types';
import {VStack} from 'components/Stack';

const people: SearchableItem<{role: string}>[] = [
  {id: 'ada', label: 'Ada Lovelace', auxiliaryData: {role: 'Mathematician'}},
  {id: 'grace', label: 'Grace Hopper', auxiliaryData: {role: 'Engineer'}},
  {
    id: 'katherine',
    label: 'Katherine Johnson',
    auxiliaryData: {role: 'Physicist'},
  },
];
const peopleWithDisabledResult: SearchableItem<{role: string}>[] = people.map(
  item => (item.id === 'grace' ? {...item, isDisabled: true} : item),
);

const manyPeople: SearchableItem<{role: string}>[] = [
  ...people,
  {
    id: 'alan',
    label: 'Alan Turing',
    auxiliaryData: {role: 'Computer scientist'},
  },
  {
    id: 'annie',
    label: 'Annie Easley',
    auxiliaryData: {role: 'Computer scientist'},
  },
  {
    id: 'dorothy',
    label: 'Dorothy Vaughan',
    auxiliaryData: {role: 'Mathematician'},
  },
  {id: 'hedy', label: 'Hedy Lamarr', auxiliaryData: {role: 'Inventor'}},
  {id: 'mary', label: 'Mary Jackson', auxiliaryData: {role: 'Engineer'}},
  {
    id: 'radia',
    label: 'Radia Perlman',
    auxiliaryData: {role: 'Computer scientist'},
  },
  {
    id: 'sister-mary',
    label: 'Sister Mary Kenneth Keller',
    auxiliaryData: {role: 'Computer scientist'},
  },
  {id: 'valerie', label: 'Valerie Thomas', auxiliaryData: {role: 'Inventor'}},
  {id: 'wang', label: 'Wang Zhenyi', auxiliaryData: {role: 'Astronomer'}},
];

const DELAY_MS = 500;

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

const meta = {
  title: 'Components/AutocompleteInput',
  component: AutocompleteInput,
  args: {label: 'Assignee', placeholder: 'Search people'},
} satisfies Meta<AutocompleteInputProps>;

export default meta;
type Story = StoryObj<AutocompleteInputProps>;

function AutocompleteInputStory(
  args: React.ComponentProps<typeof AutocompleteInput>,
) {
  const [value, setValue] = useState<SearchableItem | null>(null);
  const source = useMemo(() => createStaticSearchSource(people), []);
  return (
    <AutocompleteInput
      {...args}
      hasEntriesOnFocus
      onChange={setValue}
      searchSource={source}
      value={value}
    />
  );
}

export const Default: Story = {
  render: (args: AutocompleteInputProps) => (
    <AutocompleteInputStory {...args} />
  ),
};

function CustomItemsStory(
  args: React.ComponentProps<typeof AutocompleteInput>,
) {
  const [value, setValue] = useState<SearchableItem<{role: string}> | null>(
    null,
  );
  const source = useMemo(() => createStaticSearchSource(people), []);
  return (
    <AutocompleteInput
      {...args}
      hasEntriesOnFocus
      onChange={setValue}
      renderItem={(item, query) => (
        <AutocompleteInputItem
          description={item.auxiliaryData?.role}
          icon={User}
          item={item}
          query={query}
        />
      )}
      searchSource={source}
      value={value}
    />
  );
}

export const CustomItems: Story = {
  render: (args: AutocompleteInputProps) => <CustomItemsStory {...args} />,
};

function DisabledResultsStory(
  args: React.ComponentProps<typeof AutocompleteInput>,
) {
  const [value, setValue] = useState<SearchableItem<{role: string}> | null>(
    null,
  );
  const source = useMemo(
    () => createStaticSearchSource(peopleWithDisabledResult),
    [],
  );
  return (
    <AutocompleteInput
      {...args}
      hasEntriesOnFocus
      onChange={setValue}
      renderItem={(item, query) => (
        <AutocompleteInputItem
          description={item.auxiliaryData?.role}
          item={item}
          query={query}
        />
      )}
      searchSource={source}
      value={value}
    />
  );
}

export const DisabledResults: Story = {
  render: (args: AutocompleteInputProps) => <DisabledResultsStory {...args} />,
};

export const Disabled: Story = {
  args: {isDisabled: true},
  render: (args: AutocompleteInputProps) => (
    <AutocompleteInputStory {...args} />
  ),
};

export const ValidationStatus: Story = {
  args: {
    status: {message: 'Choose an assignee before continuing.', type: 'error'},
  },
  render: (args: AutocompleteInputProps) => (
    <AutocompleteInputStory {...args} />
  ),
};

export const WithStartIcon: Story = {
  args: {startIcon: Search},
  render: (args: AutocompleteInputProps) => (
    <AutocompleteInputStory {...args} />
  ),
};

export const PreSelectedValue: Story = {
  render: (args: AutocompleteInputProps) => {
    const [value, setValue] = useState<SearchableItem<{role: string}> | null>(
      people[1],
    );
    const source = useMemo(() => createStaticSearchSource(people), []);
    return (
      <AutocompleteInput
        {...args}
        hasEntriesOnFocus
        onChange={setValue}
        searchSource={source}
        value={value}
      />
    );
  },
};

export const WithoutClearButton: Story = {
  args: {hasClear: false},
  render: (args: AutocompleteInputProps) => {
    const [value, setValue] = useState<SearchableItem<{role: string}> | null>(
      people[0],
    );
    const source = useMemo(() => createStaticSearchSource(people), []);
    return (
      <AutocompleteInput
        {...args}
        onChange={setValue}
        searchSource={source}
        value={value}
      />
    );
  },
};

export const Sizes: Story = {
  render: (args: AutocompleteInputProps) => {
    const source = useMemo(() => createStaticSearchSource(people), []);
    const [small, setSmall] = useState<SearchableItem | null>(null);
    const [medium, setMedium] = useState<SearchableItem | null>(null);
    const [large, setLarge] = useState<SearchableItem | null>(null);
    return (
      <div style={{display: 'grid', gap: 16}}>
        <AutocompleteInput
          {...args}
          label="Small"
          onChange={setSmall}
          searchSource={source}
          size="sm"
          value={small}
        />
        <AutocompleteInput
          {...args}
          label="Medium"
          onChange={setMedium}
          searchSource={source}
          value={medium}
        />
        <AutocompleteInput
          {...args}
          label="Large"
          onChange={setLarge}
          searchSource={source}
          size="lg"
          value={large}
        />
      </div>
    );
  },
};

export const AsyncSearchSource: Story = {
  render: (args: AutocompleteInputProps) => {
    const [value, setValue] = useState<SearchableItem | null>(null);
    const source = useMemo(() => createRemotePeopleSource(manyPeople), []);
    return (
      <AutocompleteInput
        {...args}
        onChange={setValue}
        searchSource={source}
        value={value}
      />
    );
  },
};

export const MinQueryLength: Story = {
  args: {
    description:
      'Recent people match as you type; the directory is searched from 3 characters.',
  },
  render: (args: AutocompleteInputProps) => {
    const [value, setValue] = useState<SearchableItem | null>(null);
    const source = useMemo(
      () => createRecentAndRemoteSource(manyPeople, {minQueryLength: 3}),
      [],
    );
    return (
      <AutocompleteInput
        {...args}
        onChange={setValue}
        searchSource={source}
        value={value}
      />
    );
  },
};

export const PreloadedSearchSource: Story = {
  args: {
    description:
      'Suggested people load as soon as the input gains focus; typing searches the directory.',
  },
  render: (args: AutocompleteInputProps) => {
    const [value, setValue] = useState<SearchableItem | null>(null);
    const source = useMemo(
      () =>
        createPreloadedSearchSource(
          async (query, signal) => {
            await delay(DELAY_MS, signal);
            return query === ''
              ? manyPeople.slice(0, 5)
              : manyPeople.filter(item => matchesLabel(item, query));
          },
          {debounceMs: 200},
        ),
      [],
    );
    return (
      <AutocompleteInput
        {...args}
        hasEntriesOnFocus
        onChange={setValue}
        searchSource={source}
        value={value}
      />
    );
  },
};

export const SearchError: Story = {
  render: (args: AutocompleteInputProps) => {
    const [value, setValue] = useState<SearchableItem | null>(null);
    const source = useMemo(
      () =>
        createRemoteSearchSource<SearchableItem>(async () =>
          Promise.reject(new Error('Network error')),
        ),
      [],
    );
    return (
      <AutocompleteInput
        {...args}
        onChange={setValue}
        searchSource={source}
        value={value}
      />
    );
  },
};

export const EmptySearchResults: Story = {
  args: {emptySearchResultsText: 'No people match your search.'},
  render: (args: AutocompleteInputProps) => (
    <AutocompleteInputStory {...args} />
  ),
};

export const WithDescriptionAndTooltip: Story = {
  args: {
    description: 'Search by name or role.',
    labelTooltip: 'Only active project members are shown.',
  },
  render: (args: AutocompleteInputProps) => (
    <AutocompleteInputStory {...args} />
  ),
};

export const BaseAutocompleteInputStandalone: Story = {
  render: () => {
    const [value, setValue] = useState<SearchableItem | null>(null);
    const [query, setQuery] = useState('');
    const source = useMemo(() => createStaticSearchSource(people), []);
    return (
      <BaseAutocompleteInput
        hasEntriesOnFocus
        onChange={setValue}
        onQueryChange={setQuery}
        placeholder="Search people"
        query={query}
        searchSource={source}
        value={value}
      />
    );
  },
};

export const LargeItemList: Story = {
  render: (args: AutocompleteInputProps) => {
    const [value, setValue] = useState<SearchableItem | null>(null);
    const source = useMemo(() => createStaticSearchSource(manyPeople), []);
    return (
      <AutocompleteInput
        {...args}
        hasEntriesOnFocus
        maxMenuItems={12}
        onChange={setValue}
        searchSource={source}
        value={value}
      />
    );
  },
};

export const RequiredAndOptional: Story = {
  render: ({
    isOptional: _io,
    isRequired: _ir,
    ...args
  }: AutocompleteInputProps) => {
    const source = useMemo(() => createStaticSearchSource(people), []);
    const [required, setRequired] = useState<SearchableItem | null>(null);
    const [optional, setOptional] = useState<SearchableItem | null>(null);
    return (
      <div style={{display: 'grid', gap: 16}}>
        <AutocompleteInput
          {...args}
          isRequired
          label="Required assignee"
          onChange={setRequired}
          searchSource={source}
          value={required}
        />
        <AutocompleteInput
          {...args}
          isOptional
          label="Optional reviewer"
          onChange={setOptional}
          searchSource={source}
          value={optional}
        />
      </div>
    );
  },
};

export const ReadOnly: Story = {
  args: {hasClear: true, isReadOnly: true},
  render: (args: AutocompleteInputProps) => (
    <AutocompleteInput
      {...args}
      onChange={() => {}}
      searchSource={createStaticSearchSource(people)}
      value={people[0]}
    />
  ),
};

function InitialSuggestionsComparisonStory(args: AutocompleteInputProps) {
  const [syncValue, setSyncValue] = useState<SearchableItem | null>(null);
  const [asyncValue, setAsyncValue] = useState<SearchableItem | null>(null);
  const syncSource = useMemo(() => createStaticSearchSource(people), []);
  const asyncSource = useMemo(() => createLoadedSource(people, 1000), []);

  return (
    <VStack gap={4}>
      <AutocompleteInput
        {...args}
        description="Focus to show in-memory suggestions immediately."
        hasEntriesOnFocus
        label="Synchronous initial suggestions"
        onChange={setSyncValue}
        searchSource={syncSource}
        value={syncValue}
      />
      <AutocompleteInput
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
  render: (args: AutocompleteInputProps) => (
    <InitialSuggestionsComparisonStory {...args} />
  ),
};
