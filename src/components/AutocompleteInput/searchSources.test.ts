import {afterEach, describe, expect, it, vi} from 'vitest';
import {
  combineSearchSources,
  createLocalSearchSource,
  createPreloadedSearchSource,
  createRemoteSearchSource,
  createStaticSearchSource,
} from 'components/AutocompleteInput/searchSources';
import type {
  SearchableItem,
  SearchResults,
  SearchSource,
} from 'components/AutocompleteInput/types';

const [ada, grace, katherine]: SearchableItem[] = [
  {id: 'ada', label: 'Ada Lovelace'},
  {id: 'grace', label: 'Grace Hopper'},
  {id: 'katherine', label: 'Katherine Johnson'},
];
const items = [ada, grace, katherine];

// Runs a query and records every delivery.
function runQuery(source: SearchSource, query: string) {
  const controller = new AbortController();
  const deliveries: SearchResults[] = [];
  source.query(query, {
    onResults: results => deliveries.push(results),
    signal: controller.signal,
  });
  return {abort: () => controller.abort(), deliveries};
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return {promise, reject, resolve};
}

async function flush(): Promise<void> {
  await new Promise(resolve => {
    setTimeout(resolve, 0);
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createStaticSearchSource', () => {
  it('delivers every item for an empty query, synchronously', () => {
    const {deliveries} = runQuery(createStaticSearchSource(items), '');

    expect(deliveries).toEqual([{isLoading: false, items}]);
  });

  it('matches labels and keywords, ignoring case', () => {
    const source = createStaticSearchSource(items, {
      getKeywords: item => (item.id === 'ada' ? ['Analytical Engine'] : []),
    });

    expect(runQuery(source, 'HOPPER').deliveries[0].items).toEqual([grace]);
    expect(runQuery(source, 'engine').deliveries[0].items).toEqual([ada]);
  });
});

describe('createLocalSearchSource', () => {
  it('delivers once, synchronously, without load', () => {
    const search = vi.fn((query: string) =>
      items.filter(item => item.label.includes(query)),
    );

    const {deliveries} = runQuery(createLocalSearchSource(search), 'Grace');

    expect(search).toHaveBeenCalledWith('Grace');
    expect(deliveries).toEqual([{isLoading: false, items: [grace]}]);
  });

  it('delivers what it has, then again once load finishes', async () => {
    let loadedItems: SearchableItem[] = [];
    const pending = deferred<undefined>();
    const load = vi.fn(async () => {
      await pending.promise;
      loadedItems = items;
    });
    const source = createLocalSearchSource(() => loadedItems, {load});

    const first = runQuery(source, '');
    const second = runQuery(source, '');
    expect(first.deliveries).toEqual([{isLoading: true, items: []}]);

    pending.resolve(undefined);
    await flush();

    expect(load).toHaveBeenCalledOnce();
    expect(first.deliveries.at(-1)).toEqual({isLoading: false, items});
    expect(second.deliveries.at(-1)).toEqual({isLoading: false, items});
    // Later queries need no load.
    expect(runQuery(source, '').deliveries).toEqual([
      {isLoading: false, items},
    ]);
  });

  it('starts loading on preload', () => {
    const load = vi.fn(async () => {});
    const source = createLocalSearchSource(() => [], {load});

    source.preload?.();
    source.preload?.();

    expect(load).toHaveBeenCalledOnce();
  });

  it('delivers nothing more once the query aborts', async () => {
    const source = createLocalSearchSource(() => items, {
      load: async () => {},
    });

    const {abort, deliveries} = runQuery(source, '');
    abort();
    await flush();

    expect(deliveries).toEqual([{isLoading: true, items}]);
  });

  it('reports a failed load and retries it next time', async () => {
    const error = new Error('Unavailable');
    const load = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce();
    const source = createLocalSearchSource(() => items, {load});

    const failed = runQuery(source, '');
    await flush();
    expect(failed.deliveries.at(-1)).toEqual({error, isLoading: false, items});

    const retried = runQuery(source, '');
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    expect(retried.deliveries.at(-1)).toEqual({isLoading: false, items});
  });

  it('loads again on reload', async () => {
    let version = 0;
    const load = vi.fn(async () => {
      await Promise.resolve();
      version++;
    });
    const source = createLocalSearchSource(
      () => [{id: String(version), label: `Version ${version}`}],
      {load},
    );
    runQuery(source, '');
    await flush();

    const reloading = source.reload();
    const {deliveries} = runQuery(source, '');
    await reloading;
    await flush();

    expect(load).toHaveBeenCalledTimes(2);
    expect(deliveries[0].isLoading).toBe(true);
    expect(deliveries.at(-1)).toEqual({
      isLoading: false,
      items: [{id: '2', label: 'Version 2'}],
    });
  });
});

describe('createRemoteSearchSource', () => {
  it('marks a query below minQueryLength partial without searching', () => {
    const search = vi.fn(() => items);
    const source = createRemoteSearchSource(search, {minQueryLength: 3});

    expect(runQuery(source, ' gr ').deliveries).toEqual([
      {isLoading: false, isPartial: true, items: []},
    ]);
    expect(runQuery(source, '').deliveries[0].isPartial).toBe(true);
    expect(search).not.toHaveBeenCalled();
  });

  it('searches an empty query when minQueryLength is 0', async () => {
    const search = vi.fn(() => items);
    const source = createRemoteSearchSource(search, {
      debounceMs: 0,
      minQueryLength: 0,
    });

    const {deliveries} = runQuery(source, '');
    await flush();

    expect(search).toHaveBeenCalledWith('', expect.any(AbortSignal));
    expect(deliveries.at(-1)).toEqual({isLoading: false, items});
  });

  it('reports loading at once and searches after the debounce', async () => {
    vi.useFakeTimers();
    const search = vi.fn((_query: string, _signal: AbortSignal) => [grace]);
    const source = createRemoteSearchSource(search, {debounceMs: 300});

    const {deliveries} = runQuery(source, 'gr');
    expect(deliveries).toEqual([{isLoading: true, items: []}]);

    await vi.advanceTimersByTimeAsync(299);
    expect(search).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(search).toHaveBeenCalledWith('gr', expect.any(AbortSignal));
    expect(deliveries.at(-1)).toEqual({isLoading: false, items: [grace]});
  });

  it('never searches a query aborted during the debounce', async () => {
    vi.useFakeTimers();
    const search = vi.fn(() => items);
    const source = createRemoteSearchSource(search, {debounceMs: 300});

    const {abort, deliveries} = runQuery(source, 'gr');
    abort();
    await vi.advanceTimersByTimeAsync(300);

    expect(search).not.toHaveBeenCalled();
    expect(deliveries).toHaveLength(1);
  });

  it('aborts the signal it passes to search and drops the results', async () => {
    const pending = deferred<SearchableItem[]>();
    const searchSignals: AbortSignal[] = [];
    const source = createRemoteSearchSource(
      async (_query, signal) => {
        searchSignals.push(signal);
        return pending.promise;
      },
      {debounceMs: 0},
    );

    const {abort, deliveries} = runQuery(source, 'gr');
    abort();
    pending.resolve([grace]);
    await flush();

    expect(searchSignals).toHaveLength(1);
    expect(searchSignals[0].aborted).toBe(true);
    expect(deliveries).toEqual([{isLoading: true, items: []}]);
  });

  it('reports a failed search', async () => {
    const error = new Error('Network error');
    const source = createRemoteSearchSource(async () => Promise.reject(error), {
      debounceMs: 0,
    });

    const {deliveries} = runQuery(source, 'gr');
    await flush();

    expect(deliveries.at(-1)).toEqual({error, isLoading: false, items: []});
  });
});

describe('createPreloadedSearchSource', () => {
  it('searches the empty query on preload, without the debounce', async () => {
    vi.useFakeTimers();
    const search = vi.fn((_query: string, _signal: AbortSignal) => items);
    const source = createPreloadedSearchSource(search, {debounceMs: 300});

    source.preload?.();
    expect(search).toHaveBeenCalledExactlyOnceWith('', expect.any(AbortSignal));
    const {deliveries} = runQuery(source, '');
    await vi.advanceTimersByTimeAsync(0);

    expect(deliveries).toEqual([
      {isLoading: true, items: []},
      {isLoading: false, items},
    ]);
  });

  it('keeps the empty-query results for later empty queries', async () => {
    const search = vi.fn(() => items);
    const source = createPreloadedSearchSource(search);

    runQuery(source, '');
    await flush();

    expect(runQuery(source, ' ').deliveries).toEqual([
      {isLoading: false, items},
    ]);
    expect(search).toHaveBeenCalledOnce();
  });

  it('keeps preloading when the empty query that started it aborts', async () => {
    const pending = deferred<SearchableItem[]>();
    const searchSignals: AbortSignal[] = [];
    const source = createPreloadedSearchSource(async (_query, signal) => {
      searchSignals.push(signal);
      return pending.promise;
    });

    runQuery(source, '').abort();
    pending.resolve(items);
    await flush();

    expect(searchSignals[0].aborted).toBe(false);
    expect(runQuery(source, '').deliveries).toEqual([
      {isLoading: false, items},
    ]);
  });

  it('searches other queries remotely, after the debounce', async () => {
    vi.useFakeTimers();
    const search = vi.fn((query: string, _signal: AbortSignal) =>
      query === '' ? items : [grace],
    );
    const source = createPreloadedSearchSource(search, {debounceMs: 300});

    const {deliveries} = runQuery(source, 'gr');
    expect(deliveries).toEqual([{isLoading: true, items: []}]);
    await vi.advanceTimersByTimeAsync(300);

    expect(search).toHaveBeenCalledExactlyOnceWith(
      'gr',
      expect.any(AbortSignal),
    );
    expect(deliveries.at(-1)).toEqual({isLoading: false, items: [grace]});
    expect(
      runQuery(createPreloadedSearchSource(search, {minQueryLength: 3}), 'gr')
        .deliveries,
    ).toEqual([{isLoading: false, isPartial: true, items: []}]);
  });

  it('reports a failed preload and retries it on the next empty query', async () => {
    const error = new Error('Network error');
    const search = vi
      .fn<(query: string) => Promise<SearchableItem[]>>()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(items);
    const source = createPreloadedSearchSource(search);

    const first = runQuery(source, '');
    await flush();
    const second = runQuery(source, '');
    await flush();

    expect(first.deliveries.at(-1)).toEqual({
      error,
      isLoading: false,
      items: [],
    });
    expect(second.deliveries.at(-1)).toEqual({isLoading: false, items});
    expect(search).toHaveBeenCalledTimes(2);
  });
});

describe('combineSearchSources', () => {
  it('merges synchronous deliveries into one, in source order, without duplicates', () => {
    const source = combineSearchSources(
      createStaticSearchSource([katherine, grace]),
      createStaticSearchSource([ada, katherine]),
    );

    expect(runQuery(source, '').deliveries).toEqual([
      {isLoading: false, items: [katherine, grace, ada]},
    ]);
  });

  it('shows fast sources first and re-merges as slow ones deliver', async () => {
    const pending = deferred<SearchableItem[]>();
    const source = combineSearchSources(
      createStaticSearchSource([grace]),
      createRemoteSearchSource(async () => pending.promise, {debounceMs: 0}),
    );

    const {deliveries} = runQuery(source, 'a');
    expect(deliveries).toEqual([{isLoading: true, items: [grace]}]);

    pending.resolve([ada, grace]);
    await flush();

    expect(deliveries.at(-1)).toEqual({isLoading: false, items: [grace, ada]});
  });

  it('is partial when any source is and carries the first error', async () => {
    const error = new Error('Network error');
    const partial = combineSearchSources(
      createStaticSearchSource(items),
      createRemoteSearchSource(() => items, {minQueryLength: 3}),
    );
    expect(runQuery(partial, 'a').deliveries).toEqual([
      {isLoading: false, isPartial: true, items},
    ]);

    const failing = combineSearchSources(
      createStaticSearchSource([grace]),
      createRemoteSearchSource(async () => Promise.reject(error), {
        debounceMs: 0,
      }),
    );
    const {deliveries} = runQuery(failing, 'gr');
    await flush();
    expect(deliveries.at(-1)).toEqual({
      error,
      isLoading: false,
      items: [grace],
    });
  });

  it('forwards preload to every source', () => {
    const first = {preload: vi.fn(), query: vi.fn()};
    const second = {preload: vi.fn(), query: vi.fn()};

    combineSearchSources(first, second).preload?.();

    expect(first.preload).toHaveBeenCalledOnce();
    expect(second.preload).toHaveBeenCalledOnce();
  });

  it('ignores deliveries after the query aborts', () => {
    let deliverLate: () => void = () => {};
    const late: SearchSource = {
      query(_query, {onResults}) {
        onResults({isLoading: true, items: []});
        deliverLate = () => onResults({isLoading: false, items: [ada]});
      },
    };

    const {abort, deliveries} = runQuery(combineSearchSources(late), 'a');
    abort();
    deliverLate();

    expect(deliveries).toEqual([{isLoading: true, items: []}]);
  });
});
