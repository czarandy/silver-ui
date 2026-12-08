import type {
  SearchableItem,
  SearchResults,
  SearchSource,
} from 'components/AutocompleteInput/types';

export interface CreateLocalSearchSourceOptions {
  /**
   * Loads the data `search` reads, such as recent selections from a server.
   * Starts when the input gains focus or on the first query, and runs once;
   * after a failure the next focus or query tries again. While it runs,
   * queries deliver what `search` returns so far, then deliver again once it
   * finishes.
   */
  load?: () => Promise<void>;
}

export interface LocalSearchSource<
  T extends SearchableItem = SearchableItem,
> extends SearchSource<T> {
  /**
   * Runs `load` again, for example after the data it reads has changed.
   * Queries made meanwhile deliver again once it finishes.
   */
  reload(): Promise<void>;
}

export interface CreateRemoteSearchSourceOptions {
  /**
   * Delay in milliseconds after the last keystroke before `search` runs.
   * @default 150
   */
  debounceMs?: number;
  /**
   * Minimum number of trimmed characters before `search` runs. Shorter
   * queries deliver no results, marked `isPartial` so the menu does not
   * claim there are no matches.
   * @default 1
   */
  minQueryLength?: number;
}

export interface CreateStaticSearchSourceOptions<
  T extends SearchableItem = SearchableItem,
> {
  /**
   * Extra searchable terms for each item.
   */
  getKeywords?: (item: T) => string[];
}

/**
 * A source of instant, synchronous matches, such as an in-memory list or
 * recent selections. `search` is called on every query, without debounce, and
 * should filter by the query itself. Pass `load` to fetch the data it reads
 * when the input gains focus.
 */
export function createLocalSearchSource<T extends SearchableItem>(
  search: (query: string) => T[],
  {load}: CreateLocalSearchSourceOptions = {},
): LocalSearchSource<T> {
  let isLoaded = load == null;
  let loadPromise: Promise<void> | null = null;

  const startLoad = async (isReload: boolean): Promise<void> => {
    if (load == null) {
      return Promise.resolve();
    }
    if (loadPromise == null || isReload) {
      isLoaded = false;
      const promise = load().then(
        () => {
          if (loadPromise === promise) {
            isLoaded = true;
          }
        },
        (error: unknown) => {
          if (loadPromise === promise) {
            loadPromise = null;
          }
          throw error;
        },
      );
      loadPromise = promise;
    }
    return loadPromise;
  };

  return {
    preload() {
      startLoad(false).catch(() => {});
    },
    query(query, {onResults, signal}) {
      if (isLoaded) {
        onResults({isLoading: false, items: search(query)});
        return;
      }
      onResults({isLoading: true, items: search(query)});
      startLoad(false).then(
        () => {
          if (!signal.aborted) {
            onResults({isLoading: false, items: search(query)});
          }
        },
        (error: unknown) => {
          if (!signal.aborted) {
            onResults({error, isLoading: false, items: search(query)});
          }
        },
      );
    },
    reload: async () => startLoad(true),
  };
}

/**
 * A local source over a fixed list, matching each item's label (and any
 * `getKeywords` terms) against the query, ignoring case. An empty query
 * matches every item.
 */
export function createStaticSearchSource<T extends SearchableItem>(
  items: T[],
  options?: CreateStaticSearchSourceOptions<T>,
): SearchSource<T> {
  return createLocalSearchSource(query => {
    const normalizedQuery = query.trim().toLowerCase();
    if (normalizedQuery === '') {
      return items;
    }

    return items.filter(item => {
      if (item.label.toLowerCase().includes(normalizedQuery)) {
        return true;
      }
      return (
        options
          ?.getKeywords?.(item)
          .some(keyword => keyword.toLowerCase().includes(normalizedQuery)) ??
        false
      );
    });
  });
}

// Resolves after `ms`, or as soon as `signal` aborts.
async function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    const done = (): void => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timeout = setTimeout(done, ms);
    signal.addEventListener('abort', done);
  });
}

/**
 * A source that asks `search` (typically a server) for matches once the query
 * reaches `minQueryLength`, after a `debounceMs` pause in typing. `search`
 * receives an `AbortSignal` that aborts when its results are no longer
 * wanted, which can be passed to `fetch`.
 */
export function createRemoteSearchSource<T extends SearchableItem>(
  search: (query: string, signal: AbortSignal) => Promise<T[]> | T[],
  {debounceMs = 150, minQueryLength = 1}: CreateRemoteSearchSourceOptions = {},
): SearchSource<T> {
  return {
    query(query, {onResults, signal}) {
      if (query.trim().length < minQueryLength) {
        onResults({isLoading: false, isPartial: true, items: []});
        return;
      }
      onResults({isLoading: true, items: []});
      // A function, so TypeScript does not narrow `aborted` across awaits.
      const isAborted = (): boolean => signal.aborted;
      const run = async (): Promise<void> => {
        if (debounceMs > 0) {
          await wait(debounceMs, signal);
        }
        if (isAborted()) {
          return;
        }
        try {
          const items = await search(query, signal);
          if (!isAborted()) {
            onResults({isLoading: false, items});
          }
        } catch (error) {
          if (!isAborted()) {
            onResults({error, isLoading: false, items: []});
          }
        }
      };
      void run();
    },
  };
}

/**
 * A remote source whose results for an empty query, such as common or recent
 * picks, load from `search('')` as soon as the input gains focus, without the
 * debounce, and are kept for later empty queries. Other queries are searched
 * as by `createRemoteSearchSource`. The `search('')` signal never aborts,
 * since its results are kept.
 */
export function createPreloadedSearchSource<T extends SearchableItem>(
  search: (query: string, signal: AbortSignal) => Promise<T[]> | T[],
  options?: CreateRemoteSearchSourceOptions,
): SearchSource<T> {
  let preloadedItems: T[] = [];
  const preloaded = createLocalSearchSource(() => preloadedItems, {
    load: async () => {
      preloadedItems = await search('', new AbortController().signal);
    },
  });
  const remote = createRemoteSearchSource(search, options);
  return {
    preload: () => preloaded.preload?.(),
    query(query, queryOptions) {
      (query.trim() === '' ? preloaded : remote).query(query, queryOptions);
    },
  };
}

/**
 * Merges sources into one: items in source order, each `id` listed once (its
 * first occurrence wins). The result is loading while any source is, partial
 * if any source is, and carries the first error. Faster sources show as soon
 * as they deliver, so a local source listed before a remote one shows instantly
 * while the remote one loads.
 */
export function combineSearchSources<T extends SearchableItem>(
  ...sources: SearchSource<T>[]
): SearchSource<T> {
  return {
    preload() {
      for (const source of sources) {
        source.preload?.();
      }
    },
    query(query, {onResults, signal}) {
      const latestResults: (SearchResults<T> | null)[] = sources.map(
        () => null,
      );
      let isStarting = true;

      const deliver = (): void => {
        const seenIDs = new Set<string>();
        const merged: SearchResults<T> = {isLoading: false, items: []};
        for (const results of latestResults) {
          if (results == null) {
            merged.isLoading = true;
            continue;
          }
          for (const item of results.items) {
            if (!seenIDs.has(item.id)) {
              seenIDs.add(item.id);
              merged.items.push(item);
            }
          }
          merged.isLoading ||= results.isLoading;
          if (results.isPartial === true) {
            merged.isPartial = true;
          }
          if (results.error !== undefined && merged.error === undefined) {
            merged.error = results.error;
          }
        }
        onResults(merged);
      };

      sources.forEach((source, index) => {
        source.query(query, {
          onResults: results => {
            if (signal.aborted) {
              return;
            }
            latestResults[index] = results;
            // Synchronous deliveries while starting are merged into one.
            if (!isStarting) {
              deliver();
            }
          },
          signal,
        });
      });
      isStarting = false;
      deliver();
    },
  };
}
