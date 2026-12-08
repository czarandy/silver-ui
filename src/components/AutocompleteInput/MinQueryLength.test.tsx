import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {AutocompleteInput} from 'components/AutocompleteInput/AutocompleteInput';
import {
  createStaticSearchSource,
  type SearchableItem,
  type SearchSource,
} from 'components/AutocompleteInput/types';
import {TagsInput} from 'components/TagsInput/TagsInput';

const items: SearchableItem[] = [
  {id: 'ada', label: 'Ada Lovelace'},
  {id: 'grace', label: 'Grace Hopper'},
  {id: 'katherine', label: 'Katherine Johnson'},
];

function noop(): void {}

function deferredResults() {
  let resolve: (items: SearchableItem[]) => void = () => {};
  const promise = new Promise<SearchableItem[]>(resolvePromise => {
    resolve = resolvePromise;
  });
  return {promise, resolve};
}

function spySource(): SearchSource & {
  bootstrap: ReturnType<typeof vi.fn<() => SearchableItem[]>>;
  cancel: ReturnType<typeof vi.fn<() => void>>;
  search: ReturnType<typeof vi.fn<(query: string) => SearchableItem[]>>;
} {
  const staticSource = createStaticSearchSource(items);
  return {
    bootstrap: vi.fn(() => items),
    cancel: vi.fn(),
    search: vi.fn((query: string) => staticSource.search(query) as never),
  };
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
      expect(getInput()).toHaveAttribute('aria-expanded', 'true');
    });

    it('waits for the threshold before searching', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example minQueryLength={2} source={source} />);

      await user.type(getInput(), 'g');

      expect(source.search).not.toHaveBeenCalled();
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(
        screen.queryByRole('option', {hidden: true}),
      ).not.toBeInTheDocument();

      await user.type(getInput(), 'r');

      expect(source.search).toHaveBeenCalledTimes(1);
      expect(source.search).toHaveBeenCalledWith('gr');
      expect(getInput()).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('option', {hidden: true})).toHaveTextContent(
        'Grace Hopper',
      );
    });

    it('measures the trimmed query', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example minQueryLength={2} source={source} />);

      await user.type(getInput(), ' g ');

      expect(source.search).not.toHaveBeenCalled();
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    });

    it('hides fetched results when the query drops below the threshold', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example minQueryLength={2} source={source} />);

      await user.type(getInput(), 'gr');
      expect(screen.getByRole('option', {hidden: true})).toBeInTheDocument();

      await user.type(getInput(), '{Backspace}');

      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(
        screen.queryByRole('option', {hidden: true}),
      ).not.toBeInTheDocument();
      expect(source.search).toHaveBeenCalledTimes(1);

      // Arrow keys do not reopen stale results below the threshold.
      await user.keyboard('{ArrowDown}');
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(
        screen.queryByRole('option', {hidden: true}),
      ).not.toBeInTheDocument();
    });

    it('keeps the menu closed when the query is cleared', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example minQueryLength={2} source={source} />);

      await user.type(getInput(), 'gr');
      await user.clear(getInput());

      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(source.bootstrap).not.toHaveBeenCalled();
    });

    it('drops a stale async completion and clears loading below the threshold', async () => {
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
      expect(
        screen.queryByRole('option', {hidden: true}),
      ).not.toBeInTheDocument();
    });

    it('checks the threshold on each keystroke and debounces only searches', async () => {
      vi.useFakeTimers();
      const source = spySource();
      render(<Example debounceMs={300} minQueryLength={3} source={source} />);

      fireEvent.change(getInput(), {target: {value: 'gr'}});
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

    it('bootstraps on focus but hides bootstrap results while below the threshold', async () => {
      const user = userEvent.setup();
      const source = spySource();
      render(<Example hasEntriesOnFocus minQueryLength={2} source={source} />);

      await user.click(getInput());
      expect(source.bootstrap).toHaveBeenCalledTimes(1);
      expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(3);

      await user.type(getInput(), 'g');
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(
        screen.queryByRole('option', {hidden: true}),
      ).not.toBeInTheDocument();

      await user.keyboard('{ArrowDown}');
      expect(source.bootstrap).toHaveBeenCalledTimes(1);
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');

      await user.type(getInput(), 'r');
      expect(source.search).toHaveBeenCalledWith('gr');
      expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(1);

      await user.clear(getInput());
      expect(source.bootstrap).toHaveBeenCalledTimes(2);
      expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(3);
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
  function getInput(): HTMLElement {
    return screen.getByRole('combobox', {name: 'Tags'});
  }

  it('offers Create below the threshold without searching', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const source = spySource();
    render(
      <TagsInput
        debounceMs={0}
        hasCreate
        label="Tags"
        minQueryLength={3}
        onChange={onChange}
        searchSource={source}
        value={[]}
      />,
    );

    await user.type(getInput(), 'gr');

    expect(source.search).not.toHaveBeenCalled();
    expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(1);
    expect(screen.getByRole('option', {hidden: true})).toHaveTextContent(
      'Create "gr"',
    );

    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith([{id: 'gr', label: 'gr'}], {
      item: {id: 'gr', label: 'gr'},
      type: 'create',
    });
  });

  it('adds fetched suggestions once the threshold is reached', async () => {
    const user = userEvent.setup();
    const source = spySource();
    render(
      <TagsInput
        debounceMs={0}
        hasCreate
        label="Tags"
        minQueryLength={3}
        onChange={() => {}}
        searchSource={source}
        value={[]}
      />,
    );

    await user.type(getInput(), 'gra');

    expect(source.search).toHaveBeenCalledWith('gra');
    const options = screen.getAllByRole('option', {hidden: true});
    expect(options.map(option => option.textContent)).toEqual([
      'Create "gra"',
      'Grace Hopper',
    ]);

    await user.type(getInput(), '{Backspace}');

    expect(
      screen
        .getAllByRole('option', {hidden: true})
        .map(option => option.textContent),
    ).toEqual(['Create "gr"']);
  });

  it('keeps the menu closed below the threshold when createItem declines the text', async () => {
    const user = userEvent.setup();
    const source = spySource();
    render(
      <TagsInput
        createItem={rawValue =>
          rawValue.length > 1 ? null : {id: rawValue, label: rawValue}
        }
        debounceMs={0}
        hasCreate
        label="Tags"
        minQueryLength={3}
        onChange={() => {}}
        searchSource={source}
        value={[]}
      />,
    );

    await user.type(getInput(), 'g');
    expect(screen.getByRole('option', {hidden: true})).toHaveTextContent(
      'Create "g"',
    );

    await user.type(getInput(), 'r');

    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('option', {hidden: true}),
    ).not.toBeInTheDocument();
    expect(source.search).not.toHaveBeenCalled();
  });
});
