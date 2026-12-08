import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {AutocompleteInput} from 'components/AutocompleteInput/AutocompleteInput';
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

// `bootstrap` returns the matching "recent" items; `search` matches them all.
function spySource(recentIDs: string[] = ['ada']) {
  const recents = items.filter(item => recentIDs.includes(item.id));
  return {
    bootstrap: vi.fn((query: string) =>
      recents.filter(item => matches(item, query)),
    ),
    cancel: vi.fn(),
    search: vi.fn((query: string) =>
      items.filter(item => matches(item, query)),
    ),
  };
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
  '%s minQueryLength',
  component => {
    function Example({
      debounceMs = 0,
      hasEntriesOnFocus = false,
      minQueryLength,
      onChange = noop,
      source,
    }: {
      debounceMs?: number;
      hasEntriesOnFocus?: boolean;
      minQueryLength?: number;
      onChange?: (item: SearchableItem) => void;
      source: SearchSource;
    }) {
      return component === 'AutocompleteInput' ? (
        <AutocompleteInput
          debounceMs={debounceMs}
          hasEntriesOnFocus={hasEntriesOnFocus}
          label="Person"
          minQueryLength={minQueryLength}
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
          debounceMs={debounceMs}
          hasEntriesOnFocus={hasEntriesOnFocus}
          label="Person"
          minQueryLength={minQueryLength}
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

    it('searches from the first character when omitted', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example source={source} />);

      await user.type(getInput(), 'g');

      expect(source.search).toHaveBeenCalledWith('g');
      expect(getOptionLabels()).toEqual(['Grace Hopper']);
    });

    it('shows only bootstrap matches until the threshold, then searches', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example minQueryLength={2} source={source} />);

      // Every item contains "a", but only the recent one is offered.
      await user.type(getInput(), 'a');

      expect(source.bootstrap).toHaveBeenLastCalledWith('a');
      expect(source.search).not.toHaveBeenCalled();
      expect(getOptionLabels()).toEqual(['Ada Lovelace']);

      await user.clear(getInput());
      await user.type(getInput(), 'g');

      expect(source.search).not.toHaveBeenCalled();
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(getOptionLabels()).toEqual([]);

      await user.type(getInput(), 'r');

      expect(source.search).toHaveBeenCalledTimes(1);
      expect(source.search).toHaveBeenCalledWith('gr');
      expect(getInput()).toHaveAttribute('aria-expanded', 'true');
      expect(getOptionLabels()).toEqual(['Grace Hopper']);
    });

    it('measures the trimmed query', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example minQueryLength={2} source={source} />);

      await user.type(getInput(), ' g ');

      expect(source.search).not.toHaveBeenCalled();
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });

    it('drops search results when the query falls below the threshold', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example minQueryLength={2} source={source} />);

      await user.type(getInput(), 'gr');
      expect(getOptionLabels()).toEqual(['Grace Hopper']);

      await user.type(getInput(), '{Backspace}');

      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(getOptionLabels()).toEqual([]);

      // Arrow keys refetch bootstrap results only.
      await user.keyboard('{ArrowDown}');
      expect(source.bootstrap).toHaveBeenLastCalledWith('g');
      expect(source.search).toHaveBeenCalledTimes(1);
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });

    it('keeps the menu closed when the query is cleared', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example minQueryLength={2} source={source} />);

      await user.type(getInput(), 'gr');
      await user.clear(getInput());

      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(source.bootstrap).not.toHaveBeenCalledWith('');
    });

    it('drops a stale async search and clears loading below the threshold', async () => {
      const user = userEvent.setup();
      const deferred = deferredResults();
      const cancel = vi.fn();
      const source: SearchSource = {
        bootstrap: () => [],
        cancel,
        search: vi.fn(async () => deferred.promise),
      };
      render(<Example minQueryLength={2} source={source} />);

      await user.type(getInput(), 'gr');
      expect(screen.getByRole('status', {name: 'Loading'})).toBeInTheDocument();
      cancel.mockClear();

      await user.type(getInput(), '{Backspace}');

      expect(cancel).toHaveBeenCalled();
      expect(
        screen.queryByRole('status', {name: 'Loading'}),
      ).not.toBeInTheDocument();
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');

      await act(async () => {
        deferred.resolve([items[1]]);
        await deferred.promise;
      });

      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(getOptionLabels()).toEqual([]);
    });

    it('bootstraps on every keystroke but debounces only searches at the threshold', async () => {
      vi.useFakeTimers();
      const source = spySource();
      render(<Example debounceMs={300} minQueryLength={3} source={source} />);

      fireEvent.change(getInput(), {target: {value: 'gr'}});
      expect(source.bootstrap).toHaveBeenLastCalledWith('gr');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(source.search).not.toHaveBeenCalled();

      // A search scheduled at the threshold is abandoned when the query drops
      // below it before the debounce elapses.
      fireEvent.change(getInput(), {target: {value: 'gra'}});
      fireEvent.change(getInput(), {target: {value: 'gr'}});
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(source.search).not.toHaveBeenCalled();

      fireEvent.change(getInput(), {target: {value: 'gra'}});
      expect(source.bootstrap).toHaveBeenLastCalledWith('gra');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(299);
      });
      expect(source.search).not.toHaveBeenCalled();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(source.search).toHaveBeenCalledTimes(1);
      expect(source.search).toHaveBeenCalledWith('gra');
    });

    it('narrows the focus entries by bootstrap until the threshold', async () => {
      const user = userEvent.setup();
      const source = spySource(['ada', 'grace']);
      render(<Example hasEntriesOnFocus minQueryLength={2} source={source} />);

      await user.click(getInput());
      expect(source.bootstrap).toHaveBeenLastCalledWith('');
      expect(getOptionLabels()).toEqual(['Ada Lovelace', 'Grace Hopper']);

      await user.type(getInput(), 'g');
      expect(source.bootstrap).toHaveBeenLastCalledWith('g');
      expect(source.search).not.toHaveBeenCalled();
      expect(getOptionLabels()).toEqual(['Grace Hopper']);

      await user.type(getInput(), 'r');
      expect(source.search).toHaveBeenCalledWith('gr');
      // Grace comes from both tiers but is listed once.
      expect(getOptionLabels()).toEqual(['Grace Hopper']);

      await user.clear(getInput());
      expect(source.bootstrap).toHaveBeenLastCalledWith('');
      expect(getOptionLabels()).toEqual(['Ada Lovelace', 'Grace Hopper']);
    });

    it('does not search a below-threshold query on refocus', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(
        <>
          <Example minQueryLength={2} source={source} />
          <button type="button">Elsewhere</button>
        </>,
      );

      await user.type(getInput(), 'g');
      await user.click(screen.getByRole('button', {name: 'Elsewhere'}));
      await user.click(getInput());

      expect(source.search).not.toHaveBeenCalled();
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });

    it('selects a result found at the threshold', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const source = spySource();
      render(
        <Example minQueryLength={2} onChange={onChange} source={source} />,
      );

      await user.type(getInput(), 'gr');
      await user.keyboard('{Enter}');

      expect(onChange).toHaveBeenCalledWith(items[1]);
      expect(getInput()).toHaveValue('');
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });
  },
);

describe('TagsInput minQueryLength with hasCreate', () => {
  function Example({
    onChange = noop,
    source,
  }: {
    onChange?: (items: SearchableItem[]) => void;
    source: SearchSource;
  }) {
    return (
      <TagsInput
        debounceMs={0}
        hasCreate
        label="Tags"
        minQueryLength={3}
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
    const source = spySource();
    render(<Example onChange={onChange} source={source} />);

    await user.type(getInput(), 'gr');

    expect(source.search).not.toHaveBeenCalled();
    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    expect(getOptionLabels()).toEqual([]);

    await user.keyboard('{Enter}');

    expect(onChange).not.toHaveBeenCalled();
    expect(getInput()).toHaveValue('gr');
  });

  it('offers Create ahead of the results once the threshold is reached', async () => {
    const user = userEvent.setup();
    const source = spySource();
    render(<Example source={source} />);

    await user.type(getInput(), 'gra');

    expect(source.search).toHaveBeenCalledWith('gra');
    expect(getOptionLabels()).toEqual(['Create "gra"', 'Grace Hopper']);

    await user.type(getInput(), '{Backspace}');

    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    expect(getOptionLabels()).toEqual([]);
  });

  it('creates a tag at the threshold when nothing matches', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Example onChange={onChange} source={spySource()} />);

    await user.type(getInput(), 'xyz');
    expect(getOptionLabels()).toEqual(['Create "xyz"']);

    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith([{id: 'xyz', label: 'xyz'}], {
      item: {id: 'xyz', label: 'xyz'},
      type: 'create',
    });
  });
});
