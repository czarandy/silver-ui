import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {AutocompleteInput} from 'components/AutocompleteInput/AutocompleteInput';
import {
  combineSearchSources,
  createLocalSearchSource,
  createRemoteSearchSource,
  createStaticSearchSource,
} from 'components/AutocompleteInput/searchSources';
import type {
  SearchableItem,
  SearchSource,
} from 'components/AutocompleteInput/types';
import {TagsInput} from 'components/TagsInput/TagsInput';

const [ada, grace, katherine]: SearchableItem[] = [
  {id: 'ada', label: 'Ada Lovelace'},
  {id: 'grace', label: 'Grace Hopper'},
  {id: 'katherine', label: 'Katherine Johnson'},
];
const items = [ada, grace, katherine];

function matches(item: SearchableItem, query: string): boolean {
  return item.label.toLowerCase().includes(query.trim().toLowerCase());
}

function deferredResults() {
  let resolve: (items: SearchableItem[]) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<SearchableItem[]>(
    (resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    },
  );
  return {promise, reject, resolve};
}

// Local matches from `localItems`, then a remote search answered by
// `searchRemote`.
function localAndRemote(
  localItems: SearchableItem[],
  searchRemote: (query: string) => Promise<SearchableItem[]> | SearchableItem[],
): SearchSource {
  return combineSearchSources(
    createLocalSearchSource(query =>
      localItems.filter(item => matches(item, query)),
    ),
    createRemoteSearchSource(searchRemote, {debounceMs: 0}),
  );
}

function getOptionLabels(): (string | null)[] {
  return screen
    .queryAllByRole('option', {hidden: true})
    .map(option => option.textContent);
}

function getListbox(): HTMLElement {
  return screen.getByRole('listbox', {hidden: true});
}

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value(this: HTMLElement) {
      this.setAttribute('popover-open', '');
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
    configurable: true,
    value(this: HTMLElement) {
      this.removeAttribute('popover-open');
    },
  });
});

describe.each(['AutocompleteInput', 'TagsInput'] as const)(
  '%s with combined local and remote sources',
  component => {
    function Example({source}: {source: SearchSource}) {
      return component === 'AutocompleteInput' ? (
        <AutocompleteInput
          label="Person"
          onChange={() => {}}
          searchSource={source}
          value={null}
        />
      ) : (
        <TagsInput
          label="Person"
          onChange={() => {}}
          searchSource={source}
          value={[]}
        />
      );
    }

    function getInput(): HTMLElement {
      return screen.getByRole('combobox', {name: 'Person'});
    }

    it('lists local results first, then new remote results', async () => {
      const user = userEvent.setup();
      render(
        <Example
          source={localAndRemote([katherine], query =>
            items.filter(item => matches(item, query)),
          )}
        />,
      );

      await user.type(getInput(), 'a');

      // Katherine is in both sources but listed once, in local order.
      expect(getOptionLabels()).toEqual([
        'Katherine Johnson',
        'Ada Lovelace',
        'Grace Hopper',
      ]);
    });

    it('matches locally on every change', async () => {
      const user = userEvent.setup();
      const searchLocal = vi.fn((_query: string) => []);
      render(<Example source={createLocalSearchSource(searchLocal)} />);

      await user.type(getInput(), 'ad');

      expect(searchLocal.mock.calls).toEqual([['a'], ['ad']]);
    });

    it('shows local results while the remote search loads and keeps the highlight', async () => {
      const user = userEvent.setup();
      const pending = deferredResults();
      render(
        <Example
          source={localAndRemote(
            [grace, katherine],
            async () => pending.promise,
          )}
        />,
      );

      await user.type(getInput(), 'a');

      expect(getOptionLabels()).toEqual(['Grace Hopper', 'Katherine Johnson']);
      expect(
        within(getListbox()).getByRole('status', {hidden: true}),
      ).toHaveTextContent('Loading');

      await user.keyboard('{ArrowDown}');
      const katherineOption = screen.getByRole('option', {
        hidden: true,
        name: 'Katherine Johnson',
      });
      expect(getInput()).toHaveAttribute(
        'aria-activedescendant',
        katherineOption.id,
      );

      await act(async () => {
        pending.resolve(items);
        await pending.promise;
      });

      expect(getOptionLabels()).toEqual([
        'Grace Hopper',
        'Katherine Johnson',
        'Ada Lovelace',
      ]);
      expect(
        within(getListbox()).queryByRole('status', {hidden: true}),
      ).not.toBeInTheDocument();
      expect(getInput()).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('option', {hidden: true, name: 'Katherine Johnson'})
          .id,
      );
    });

    it('keeps local results when the remote search fails', async () => {
      const user = userEvent.setup();
      const pending = deferredResults();
      render(
        <Example
          source={localAndRemote([grace], async () => pending.promise)}
        />,
      );

      await user.type(getInput(), 'gr');
      await act(async () => {
        pending.reject(new Error('Network error'));
        await pending.promise.catch(() => {});
      });

      expect(getOptionLabels()).toEqual(['Grace Hopper']);
      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });

    it('ignores remote results for an earlier query', async () => {
      const user = userEvent.setup();
      const pendingByQuery = new Map<
        string,
        ReturnType<typeof deferredResults>
      >();
      render(
        <Example
          source={createRemoteSearchSource(
            async query => {
              const pending = deferredResults();
              pendingByQuery.set(query, pending);
              return pending.promise;
            },
            {debounceMs: 0},
          )}
        />,
      );

      await user.type(getInput(), 'ad');
      await act(async () => {
        pendingByQuery.get('ad')?.resolve([ada]);
        pendingByQuery.get('a')?.resolve([grace]);
        await pendingByQuery.get('a')?.promise;
      });

      expect(getOptionLabels()).toEqual(['Ada Lovelace']);
    });

    it('shows a local source without loading, with an empty state', async () => {
      const user = userEvent.setup();
      render(<Example source={createStaticSearchSource(items)} />);

      await user.type(getInput(), 'gr');

      expect(getOptionLabels()).toEqual(['Grace Hopper']);
      expect(
        within(getListbox()).queryByRole('status', {hidden: true}),
      ).not.toBeInTheDocument();

      await user.type(getInput(), 'x');

      expect(getOptionLabels()).toEqual([]);
      expect(screen.getByText('No results found')).toBeInTheDocument();
    });
  },
);

describe('TagsInput with combined sources', () => {
  function getInput(): HTMLElement {
    return screen.getByRole('combobox', {name: 'Tags'});
  }

  it('leaves selected tags out of local and remote results', async () => {
    const user = userEvent.setup();
    render(
      <TagsInput
        label="Tags"
        onChange={() => {}}
        searchSource={localAndRemote([grace, katherine], query =>
          items.filter(item => matches(item, query)),
        )}
        value={[grace]}
      />,
    );

    await user.type(getInput(), 'a');

    expect(getOptionLabels()).toEqual(['Katherine Johnson', 'Ada Lovelace']);
  });

  it('offers Create once the remote search completes, unless a result has that label', async () => {
    const user = userEvent.setup();
    let pending = deferredResults();
    render(
      <TagsInput
        hasCreate
        label="Tags"
        onChange={() => {}}
        searchSource={localAndRemote([ada], async () => {
          pending = deferredResults();
          return pending.promise;
        })}
        value={[]}
      />,
    );

    await user.type(getInput(), 'xyz');
    expect(getOptionLabels()).toEqual([]);

    await act(async () => {
      pending.resolve([grace]);
      await pending.promise;
    });
    expect(getOptionLabels()).toEqual(['Create "xyz"', 'Grace Hopper']);

    await user.clear(getInput());
    await user.type(getInput(), 'ada lovelace');
    await act(async () => {
      pending.resolve([]);
      await pending.promise;
    });
    // The local result already has the typed label.
    expect(getOptionLabels()).toEqual(['Ada Lovelace']);
  });
});

it('does not treat a canceled search as finished', async () => {
  const user = userEvent.setup();
  const remote = deferredResults();
  render(
    <TagsInput
      hasCreate
      label="People"
      onChange={() => {}}
      searchSource={localAndRemote(items, async () => remote.promise)}
      value={[]}
    />,
  );
  await user.type(screen.getByRole('combobox'), 'ada');
  expect(getOptionLabels()).toEqual(['Ada Lovelace']);

  await user.keyboard('{Escape}');

  // Only a full answer says whether "ada" is new.
  expect(getOptionLabels()).toEqual(['Ada Lovelace']);
  expect(screen.getByRole('combobox')).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});
