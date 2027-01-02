import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {AutocompleteInput} from 'components/AutocompleteInput/AutocompleteInput';
import {
  createLocalSearchSource,
  createPreloadedSearchSource,
  createStaticSearchSource,
} from 'components/AutocompleteInput/searchSources';
import type {
  SearchableItem,
  SearchSource,
} from 'components/AutocompleteInput/types';
import {TagsInput} from 'components/TagsInput/TagsInput';

const items: SearchableItem[] = [
  {id: 'ada', label: 'Ada Lovelace'},
  {id: 'grace', label: 'Grace Hopper'},
];

function deferred() {
  let resolve: () => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return {promise, reject, resolve};
}

// A local source whose items arrive when `resolve` is called.
function createDeferredSource() {
  let loadedItems: SearchableItem[] = [];
  const pending = deferred();
  const source = createLocalSearchSource(() => loadedItems, {
    load: async () => {
      await pending.promise;
      loadedItems = items;
    },
  });
  return {...pending, source};
}

// A hand-written source that keeps delivering after its signal aborts, to
// check that the component itself ignores abandoned queries.
function createUnrulySource() {
  const pending = deferred();
  const signals: AbortSignal[] = [];
  const source: SearchSource = {
    query(_query, {onResults, signal}) {
      signals.push(signal);
      onResults({isLoading: true, items: []});
      pending.promise.then(
        () =>
          onResults({
            isLoading: false,
            items: [{id: 'stale', label: 'Stale result'}],
          }),
        (error: unknown) => onResults({error, isLoading: false, items: []}),
      );
    },
  };
  return {...pending, signals, source};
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
  '%s entries on focus',
  component => {
    function Example({
      hasAutoFocus,
      source,
    }: {
      hasAutoFocus?: boolean;
      source: SearchSource;
    }) {
      return component === 'AutocompleteInput' ? (
        <AutocompleteInput
          hasAutoFocus={hasAutoFocus}
          hasEntriesOnFocus
          label="Person"
          onChange={() => {}}
          searchSource={source}
          value={null}
        />
      ) : (
        <TagsInput
          hasAutoFocus={hasAutoFocus}
          hasEntriesOnFocus
          label="Person"
          onChange={() => {}}
          searchSource={source}
          value={[items[0]]}
        />
      );
    }

    it('commits synchronous suggestions before yielding without loading', () => {
      render(<Example source={createStaticSearchSource(items)} />);

      fireEvent.focus(screen.getByRole('combobox'));

      expect(
        screen.queryByRole('status', {name: 'Loading'}),
      ).not.toBeInTheDocument();
      expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(
        component === 'TagsInput' ? 1 : 2,
      );
      expect(
        screen.getByRole('option', {name: 'Grace Hopper', hidden: true}),
      ).toBeInTheDocument();
    });

    it('opens synchronous suggestions when the input is autofocused', () => {
      render(<Example hasAutoFocus source={createStaticSearchSource(items)} />);

      expect(screen.getByRole('combobox')).toHaveFocus();
      expect(screen.getByRole('combobox')).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      expect(
        screen.getByRole('option', {name: 'Grace Hopper', hidden: true}),
      ).toBeInTheDocument();
    });

    it('reopens when clicked again after Escape', async () => {
      const user = userEvent.setup();
      render(<Example source={createStaticSearchSource(items)} />);
      const input = screen.getByRole('combobox');
      await user.click(input);
      await user.keyboard('{Escape}');
      expect(input).toHaveFocus();
      expect(input).toHaveAttribute('aria-expanded', 'false');

      await user.pointer({keys: '[MouseRight]', target: input});
      expect(input).toHaveAttribute('aria-expanded', 'false');

      await user.click(input);

      expect(input).toHaveAttribute('aria-expanded', 'true');
      expect(
        screen.getByRole('option', {name: 'Grace Hopper', hidden: true}),
      ).toBeInTheDocument();
    });

    it('opens when clicked after selecting an item', async () => {
      const user = userEvent.setup();
      render(<Example source={createStaticSearchSource(items)} />);
      const input = screen.getByRole('combobox');
      await user.click(input);
      await user.click(
        screen.getByRole('option', {name: 'Grace Hopper', hidden: true}),
      );
      // TagsInput lists the remaining entries right away.
      if (component === 'TagsInput') {
        await user.keyboard('{Escape}');
      }
      expect(input).toHaveFocus();
      expect(input).toHaveAttribute('aria-expanded', 'false');

      await user.click(input);

      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    it('queries once when clicks focus the input and repeat while loading', async () => {
      const user = userEvent.setup();
      const query = vi.fn<SearchSource['query']>((_query, {onResults}) => {
        onResults({isLoading: true, items: []});
      });
      render(<Example source={{query}} />);

      await user.click(screen.getByRole('combobox'));
      await user.click(screen.getByRole('combobox'));

      expect(query).toHaveBeenCalledOnce();
    });

    it('queries once when the click that focuses the input finds no entries', async () => {
      const user = userEvent.setup();
      const query = vi.fn<SearchSource['query']>((_query, {onResults}) => {
        onResults({isLoading: false, items: []});
      });
      render(<Example source={{query}} />);

      await user.click(screen.getByRole('combobox'));

      expect(query).toHaveBeenCalledOnce();
    });

    it('keeps empty synchronous suggestions closed without loading', () => {
      render(<Example source={createStaticSearchSource([])} />);

      fireEvent.focus(screen.getByRole('combobox'));

      expect(
        screen.queryByRole('status', {name: 'Loading'}),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('combobox')).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });

    it('preloads on focus and shows loaded suggestions', async () => {
      const load = vi.fn(async () => {});
      render(<Example source={createLocalSearchSource(() => items, {load})} />);

      fireEvent.focus(screen.getByRole('combobox'));

      expect(load).toHaveBeenCalledOnce();
      expect(screen.getByRole('status', {name: 'Loading'})).toBeInTheDocument();
      expect(
        await screen.findByRole('option', {name: 'Grace Hopper', hidden: true}),
      ).toBeInTheDocument();
      // The suggestions are already listed while loading, so finding one does not
      // mean the load has finished.
      await waitFor(() => {
        expect(
          screen.queryByRole('status', {name: 'Loading'}),
        ).not.toBeInTheDocument();
      });
    });

    it('shows preloaded suggestions without waiting for the debounce', async () => {
      const search = vi.fn(async () => Promise.resolve(items));
      render(
        <Example
          source={createPreloadedSearchSource(search, {debounceMs: 60_000})}
        />,
      );

      fireEvent.focus(screen.getByRole('combobox'));

      expect(search).toHaveBeenCalledExactlyOnceWith(
        '',
        expect.any(AbortSignal),
      );
      expect(
        await screen.findByRole('option', {name: 'Grace Hopper', hidden: true}),
      ).toBeInTheDocument();
    });

    it.each(['resolve', 'reject'] as const)(
      'handles a load that will %s',
      async outcome => {
        const pending = createDeferredSource();
        render(<Example source={pending.source} />);
        fireEvent.focus(screen.getByRole('combobox'));
        expect(
          screen.getByRole('status', {name: 'Loading'}),
        ).toBeInTheDocument();

        await act(async () => {
          if (outcome === 'resolve') {
            pending.resolve();
          } else {
            pending.reject(new Error('Unavailable'));
          }
          await pending.promise.catch(() => {});
        });

        expect(
          screen.queryByRole('status', {name: 'Loading'}),
        ).not.toBeInTheDocument();
        expect(screen.queryAllByRole('option', {hidden: true})).toHaveLength(
          outcome === 'resolve' ? (component === 'TagsInput' ? 1 : 2) : 0,
        );
        expect(screen.queryByText('Something went wrong') != null).toBe(
          outcome === 'reject',
        );
      },
    );

    it('handles synchronous errors without loading', () => {
      render(
        <Example
          source={createLocalSearchSource(() => {
            throw new Error('Unavailable');
          })}
        />,
      );
      fireEvent.focus(screen.getByRole('combobox'));

      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
      expect(
        screen.queryByRole('status', {name: 'Loading'}),
      ).not.toBeInTheDocument();
    });

    it.each(['resolve', 'reject'] as const)(
      'ignores a replaced source that will %s',
      async outcome => {
        const unruly = createUnrulySource();
        const {rerender} = render(<Example source={unruly.source} />);
        fireEvent.focus(screen.getByRole('combobox'));

        rerender(<Example source={createStaticSearchSource(items)} />);
        expect(unruly.signals[0].aborted).toBe(true);
        expect(
          screen.queryByRole('status', {name: 'Loading'}),
        ).not.toBeInTheDocument();
        fireEvent.focus(screen.getByRole('combobox'));

        await act(async () => {
          if (outcome === 'resolve') {
            unruly.resolve();
          } else {
            unruly.reject(new Error('Stale error'));
          }
          await unruly.promise.catch(() => {});
        });

        expect(
          screen.getByRole('option', {name: 'Grace Hopper', hidden: true}),
        ).toBeInTheDocument();
        expect(
          screen.queryByRole('option', {name: 'Stale result', hidden: true}),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByText('Something went wrong'),
        ).not.toBeInTheDocument();
      },
    );

    it('aborts a pending query on blur and ignores its results', async () => {
      const unruly = createUnrulySource();
      const user = userEvent.setup();
      render(<Example source={unruly.source} />);
      await user.click(screen.getByRole('combobox'));

      vi.useFakeTimers();
      fireEvent.blur(screen.getByRole('combobox'));
      // The native focus check runs on the next animation frame.
      act(() => {
        screen.getByRole('combobox').blur();
        vi.runOnlyPendingTimers();
      });
      vi.useRealTimers();
      expect(unruly.signals.at(-1)?.aborted).toBe(true);
      await act(async () => {
        unruly.resolve();
        await unruly.promise;
      });

      expect(screen.getByRole('combobox')).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      expect(
        screen.queryByRole('status', {name: 'Loading'}),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('option', {hidden: true}),
      ).not.toBeInTheDocument();
    });
  },
);

it('filters newly selected tags when reopening synchronous suggestions', async () => {
  const source = createStaticSearchSource(items);
  function Example() {
    const [value, setValue] = useState<SearchableItem[]>([]);
    return (
      <TagsInput
        hasEntriesOnFocus
        label="People"
        onChange={setValue}
        searchSource={source}
        value={value}
      />
    );
  }
  const user = userEvent.setup();
  render(<Example />);
  await user.click(screen.getByRole('combobox'));
  await user.click(
    screen.getByRole('option', {name: 'Ada Lovelace', hidden: true}),
  );

  expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(1);
  expect(
    screen.getByRole('option', {name: 'Grace Hopper', hidden: true}),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('status', {name: 'Loading'}),
  ).not.toBeInTheDocument();
});

it('filters the latest controlled tags when a pending load resolves', async () => {
  const pending = createDeferredSource();
  const {rerender} = render(
    <TagsInput
      hasEntriesOnFocus
      label="People"
      onChange={() => {}}
      searchSource={pending.source}
      value={[]}
    />,
  );
  fireEvent.focus(screen.getByRole('combobox'));
  rerender(
    <TagsInput
      hasEntriesOnFocus
      label="People"
      onChange={() => {}}
      searchSource={pending.source}
      value={[items[0]]}
    />,
  );

  await act(async () => {
    pending.resolve();
    await pending.promise;
  });

  expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(1);
  expect(
    screen.getByRole('option', {name: 'Grace Hopper', hidden: true}),
  ).toBeInTheDocument();
});
