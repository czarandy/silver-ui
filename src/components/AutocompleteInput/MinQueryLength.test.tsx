import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {AutocompleteInput} from 'components/AutocompleteInput/AutocompleteInput';
import {
  combineSearchSources,
  createLocalSearchSource,
  createRemoteSearchSource,
} from 'components/AutocompleteInput/searchSources';
import type {
  SearchableItem,
  SearchSource,
} from 'components/AutocompleteInput/types';
import {TagsInput} from 'components/TagsInput/TagsInput';

const items: SearchableItem[] = [
  {id: 'ada', label: 'Ada Lovelace'},
  {id: 'grace', label: 'Grace Hopper'},
  {id: 'katherine', label: 'Katherine Johnson'},
];

function noop(): void {}

function matches(item: SearchableItem, query: string): boolean {
  return item.label.toLowerCase().includes(query.trim().toLowerCase());
}

// Recent items matched locally, ahead of a remote search over every item.
function spySource({
  debounceMs = 0,
  minQueryLength,
  recentIDs = ['ada'],
}: {debounceMs?: number; minQueryLength?: number; recentIDs?: string[]} = {}) {
  const recents = items.filter(item => recentIDs.includes(item.id));
  const searchLocal = vi.fn((query: string) =>
    recents.filter(item => matches(item, query)),
  );
  const searchRemote = vi.fn((query: string, _signal: AbortSignal) =>
    items.filter(item => matches(item, query)),
  );
  const source = combineSearchSources(
    createLocalSearchSource(searchLocal),
    createRemoteSearchSource(searchRemote, {debounceMs, minQueryLength}),
  );
  const remoteQueries = (): string[] =>
    searchRemote.mock.calls.map(([query]) => query);
  return {remoteQueries, searchLocal, searchRemote, source};
}

function deferredResults() {
  let resolve: (items: SearchableItem[]) => void = () => {};
  const promise = new Promise<SearchableItem[]>(resolvePromise => {
    resolve = resolvePromise;
  });
  return {promise, resolve};
}

function getOptionLabels(): (string | null)[] {
  return screen
    .queryAllByRole('option', {hidden: true})
    .map(option => option.textContent);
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

afterEach(() => {
  vi.useRealTimers();
});

describe.each(['AutocompleteInput', 'TagsInput'] as const)(
  '%s with a remote minQueryLength',
  component => {
    function Example({
      hasEntriesOnFocus = false,
      onChange = noop,
      source,
    }: {
      hasEntriesOnFocus?: boolean;
      onChange?: (item: SearchableItem) => void;
      source: SearchSource;
    }) {
      return component === 'AutocompleteInput' ? (
        <AutocompleteInput
          hasEntriesOnFocus={hasEntriesOnFocus}
          label="Person"
          onChange={item => {
            if (item != null) {
              onChange(item);
            }
          }}
          searchSource={source}
          value={null}
        />
      ) : (
        <TagsInput
          hasEntriesOnFocus={hasEntriesOnFocus}
          label="Person"
          onChange={(_items, change) => {
            if (change.type === 'add') {
              onChange(change.item);
            }
          }}
          searchSource={source}
          value={[]}
        />
      );
    }

    function getInput(): HTMLElement {
      return screen.getByRole('combobox', {name: 'Person'});
    }

    it('searches remotely from the first character by default', async () => {
      const user = userEvent.setup();
      const spy = spySource();
      render(<Example source={spy.source} />);

      await user.type(getInput(), 'g');

      expect(spy.remoteQueries()).toEqual(['g']);
      expect(getOptionLabels()).toEqual(['Grace Hopper']);
    });

    it('shows only local matches until the threshold, then searches', async () => {
      const user = userEvent.setup();
      const spy = spySource({minQueryLength: 2});
      render(<Example source={spy.source} />);

      // Every item contains "a", but only the recent one is local.
      await user.type(getInput(), 'a');

      expect(spy.searchLocal).toHaveBeenLastCalledWith('a');
      expect(spy.remoteQueries()).toEqual([]);
      expect(getOptionLabels()).toEqual(['Ada Lovelace']);

      await user.clear(getInput());
      await user.type(getInput(), 'g');

      expect(spy.remoteQueries()).toEqual([]);
      // No local match, and no "No results found" before searching.
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(getOptionLabels()).toEqual([]);

      await user.type(getInput(), 'r');

      expect(spy.remoteQueries()).toEqual(['gr']);
      expect(getInput()).toHaveAttribute('aria-expanded', 'true');
      expect(getOptionLabels()).toEqual(['Grace Hopper']);
    });

    it('measures the trimmed query', async () => {
      const user = userEvent.setup();
      const spy = spySource({minQueryLength: 2});
      render(<Example source={spy.source} />);

      await user.type(getInput(), ' g ');

      expect(spy.remoteQueries()).toEqual([]);
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });

    it('drops remote results when the query falls below the threshold', async () => {
      const user = userEvent.setup();
      const spy = spySource({minQueryLength: 2});
      render(<Example source={spy.source} />);

      await user.type(getInput(), 'gr');
      expect(getOptionLabels()).toEqual(['Grace Hopper']);

      await user.type(getInput(), '{Backspace}');

      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(getOptionLabels()).toEqual([]);

      // Arrow keys query again, still below the threshold.
      await user.keyboard('{ArrowDown}');
      expect(spy.searchLocal).toHaveBeenLastCalledWith('g');
      expect(spy.remoteQueries()).toEqual(['gr']);
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });

    it('keeps the menu closed when the query is cleared', async () => {
      const user = userEvent.setup();
      const spy = spySource({minQueryLength: 2});
      render(<Example source={spy.source} />);

      await user.type(getInput(), 'gr');
      await user.clear(getInput());

      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(spy.searchLocal).not.toHaveBeenCalledWith('');
    });

    it('aborts a pending remote search below the threshold and ignores it', async () => {
      const user = userEvent.setup();
      const pending = deferredResults();
      const signals: AbortSignal[] = [];
      const source = createRemoteSearchSource(
        async (_query, signal) => {
          signals.push(signal);
          return pending.promise;
        },
        {debounceMs: 0, minQueryLength: 2},
      );
      render(<Example source={source} />);

      await user.type(getInput(), 'gr');
      expect(screen.getByRole('status', {name: 'Loading'})).toBeInTheDocument();

      await user.type(getInput(), '{Backspace}');

      expect(signals[0].aborted).toBe(true);
      expect(
        screen.queryByRole('status', {name: 'Loading'}),
      ).not.toBeInTheDocument();
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');

      await act(async () => {
        pending.resolve([items[1]]);
        await pending.promise;
      });

      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(getOptionLabels()).toEqual([]);
    });

    it('matches locally on every keystroke but debounces remote searches', async () => {
      vi.useFakeTimers();
      const spy = spySource({debounceMs: 300, minQueryLength: 3});
      render(<Example source={spy.source} />);

      fireEvent.change(getInput(), {target: {value: 'gr'}});
      expect(spy.searchLocal).toHaveBeenLastCalledWith('gr');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(spy.remoteQueries()).toEqual([]);

      // A search waiting on the debounce is abandoned when the query drops
      // below the threshold.
      fireEvent.change(getInput(), {target: {value: 'gra'}});
      fireEvent.change(getInput(), {target: {value: 'gr'}});
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(spy.remoteQueries()).toEqual([]);

      fireEvent.change(getInput(), {target: {value: 'gra'}});
      expect(spy.searchLocal).toHaveBeenLastCalledWith('gra');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(299);
      });
      expect(spy.remoteQueries()).toEqual([]);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(spy.remoteQueries()).toEqual(['gra']);
    });

    it('narrows the focus entries locally until the threshold', async () => {
      const user = userEvent.setup();
      const spy = spySource({minQueryLength: 2, recentIDs: ['ada', 'grace']});
      render(<Example hasEntriesOnFocus source={spy.source} />);

      await user.click(getInput());
      expect(spy.searchLocal).toHaveBeenLastCalledWith('');
      expect(getOptionLabels()).toEqual(['Ada Lovelace', 'Grace Hopper']);

      await user.type(getInput(), 'g');
      expect(spy.searchLocal).toHaveBeenLastCalledWith('g');
      expect(spy.remoteQueries()).toEqual([]);
      expect(getOptionLabels()).toEqual(['Grace Hopper']);

      await user.type(getInput(), 'r');
      expect(spy.remoteQueries()).toEqual(['gr']);
      // Grace comes from both sources but is listed once.
      expect(getOptionLabels()).toEqual(['Grace Hopper']);

      await user.clear(getInput());
      expect(spy.searchLocal).toHaveBeenLastCalledWith('');
      expect(getOptionLabels()).toEqual(['Ada Lovelace', 'Grace Hopper']);
    });

    it('does not search a below-threshold query on refocus', async () => {
      const user = userEvent.setup();
      const spy = spySource({minQueryLength: 2});
      render(
        <>
          <Example source={spy.source} />
          <button type="button">Elsewhere</button>
        </>,
      );

      await user.type(getInput(), 'g');
      await user.click(screen.getByRole('button', {name: 'Elsewhere'}));
      await user.click(getInput());

      expect(spy.remoteQueries()).toEqual([]);
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });

    it('selects a result found at the threshold', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const spy = spySource({minQueryLength: 2});
      render(<Example onChange={onChange} source={spy.source} />);

      await user.type(getInput(), 'gr');
      await user.keyboard('{Enter}');

      expect(onChange).toHaveBeenCalledWith(items[1]);
      expect(getInput()).toHaveValue('');
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });
  },
);

describe('TagsInput Create with a remote minQueryLength', () => {
  function Example({
    onChange = noop,
    source,
  }: {
    onChange?: (items: SearchableItem[]) => void;
    source: SearchSource;
  }) {
    return (
      <TagsInput
        hasCreate
        label="Tags"
        onChange={onChange}
        searchSource={source}
        value={[]}
      />
    );
  }

  function getInput(): HTMLElement {
    return screen.getByRole('combobox', {name: 'Tags'});
  }

  it('does not offer Create below the threshold', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const spy = spySource({minQueryLength: 3});
    render(<Example onChange={onChange} source={spy.source} />);

    await user.type(getInput(), 'gr');

    expect(spy.remoteQueries()).toEqual([]);
    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    expect(getOptionLabels()).toEqual([]);

    await user.keyboard('{Enter}');

    expect(onChange).not.toHaveBeenCalled();
    expect(getInput()).toHaveValue('gr');
  });

  it('offers Create ahead of the results once the threshold is reached', async () => {
    const user = userEvent.setup();
    const spy = spySource({minQueryLength: 3});
    render(<Example source={spy.source} />);

    await user.type(getInput(), 'gra');

    expect(spy.remoteQueries()).toEqual(['gra']);
    expect(getOptionLabels()).toEqual(['Create "gra"', 'Grace Hopper']);

    await user.type(getInput(), '{Backspace}');

    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    expect(getOptionLabels()).toEqual([]);
  });

  it('creates a tag at the threshold when nothing matches', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Example
        onChange={onChange}
        source={spySource({minQueryLength: 3}).source}
      />,
    );

    await user.type(getInput(), 'xyz');
    expect(getOptionLabels()).toEqual(['Create "xyz"']);

    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith([{id: 'xyz', label: 'xyz'}], {
      item: {id: 'xyz', label: 'xyz'},
      type: 'create',
    });
  });
});
