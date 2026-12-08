import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {AutocompleteInput} from 'components/AutocompleteInput/AutocompleteInput';
import {
  createStaticSearchSource,
  type SearchableItem,
  type SearchSource,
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
  '%s merged bootstrap and search results',
  component => {
    function Example({source}: {source: SearchSource}) {
      return component === 'AutocompleteInput' ? (
        <AutocompleteInput
          debounceMs={0}
          label="Person"
          onChange={() => {}}
          searchSource={source}
          value={null}
        />
      ) : (
        <TagsInput
          debounceMs={0}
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

    it('lists bootstrap results first, then new search results', async () => {
      const user = userEvent.setup();
      render(
        <Example
          source={{
            bootstrap: query =>
              [katherine].filter(item => matches(item, query)),
            search: query => items.filter(item => matches(item, query)),
          }}
        />,
      );

      await user.type(getInput(), 'a');

      // Katherine is in both tiers but listed once, in bootstrap order.
      expect(getOptionLabels()).toEqual([
        'Katherine Johnson',
        'Ada Lovelace',
        'Grace Hopper',
      ]);
    });

    it('calls bootstrap with the query on every change', async () => {
      const user = userEvent.setup();
      const bootstrap = vi.fn((_query: string) => []);
      render(<Example source={{bootstrap, search: () => []}} />);

      await user.type(getInput(), 'ad');

      expect(bootstrap.mock.calls).toEqual([['a'], ['ad']]);
    });

    it('shows bootstrap results while the search loads and keeps the highlight', async () => {
      const user = userEvent.setup();
      const pending = deferredResults();
      render(
        <Example
          source={{
            bootstrap: query =>
              [grace, katherine].filter(item => matches(item, query)),
            search: async () => pending.promise,
          }}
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

    it('keeps bootstrap results when the search fails', async () => {
      const user = userEvent.setup();
      const pending = deferredResults();
      render(
        <Example
          source={{
            bootstrap: query => [grace].filter(item => matches(item, query)),
            search: async () => pending.promise,
          }}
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

    it('ignores a bootstrap for an earlier query', async () => {
      const user = userEvent.setup();
      const pendingByQuery = new Map<
        string,
        ReturnType<typeof deferredResults>
      >();
      render(
        <Example
          source={{
            bootstrap: async query => {
              const pending = deferredResults();
              pendingByQuery.set(query, pending);
              return pending.promise;
            },
          }}
        />,
      );

      await user.type(getInput(), 'ad');
      await act(async () => {
        pendingByQuery.get('a')?.resolve([grace]);
        pendingByQuery.get('ad')?.resolve([ada]);
        await pendingByQuery.get('ad')?.promise;
      });

      expect(getOptionLabels()).toEqual(['Ada Lovelace']);
    });

    it('needs no search when bootstrap returns every match', async () => {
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

describe('TagsInput merged results', () => {
  function getInput(): HTMLElement {
    return screen.getByRole('combobox', {name: 'Tags'});
  }

  it('leaves selected tags out of both tiers', async () => {
    const user = userEvent.setup();
    render(
      <TagsInput
        debounceMs={0}
        label="Tags"
        onChange={() => {}}
        searchSource={{
          bootstrap: query =>
            [grace, katherine].filter(item => matches(item, query)),
          search: query => items.filter(item => matches(item, query)),
        }}
        value={[grace]}
      />,
    );

    await user.type(getInput(), 'a');

    expect(getOptionLabels()).toEqual(['Katherine Johnson', 'Ada Lovelace']);
  });

  it('offers Create once the search completes, unless a result has that label', async () => {
    const user = userEvent.setup();
    let pending = deferredResults();
    render(
      <TagsInput
        debounceMs={0}
        hasCreate
        label="Tags"
        onChange={() => {}}
        searchSource={{
          bootstrap: query => [ada].filter(item => matches(item, query)),
          search: async () => {
            pending = deferredResults();
            return pending.promise;
          },
        }}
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
    // The bootstrap result already has the typed label.
    expect(getOptionLabels()).toEqual(['Ada Lovelace']);
  });
});
