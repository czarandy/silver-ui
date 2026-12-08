'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import type {
  SearchableItem,
  SearchSource,
} from 'components/AutocompleteInput/types';
import useLatest from 'internal/useLatest';

export interface SearchSourceResultsState<T extends SearchableItem> {
  /**
   * Whether the bootstrap or search request for the query failed.
   */
  hasError: boolean;
  /**
   * Whether the search for the query completed, so an empty list means no
   * matches rather than "not searched yet".
   */
  hasSearched: boolean;
  /**
   * Whether a bootstrap or search request (including the debounce wait) is
   * still pending for the query.
   */
  isLoading: boolean;
  /**
   * Bootstrap results, then search results not already listed, capped at
   * `maxMenuItems`.
   */
  results: T[];
}

export interface SearchSourceResultsCommit<
  T extends SearchableItem,
> extends SearchSourceResultsState<T> {
  /**
   * Whether these results update the ones last committed for the same query,
   * as when search results join the bootstrap results.
   */
  isSameQuery: boolean;
  /**
   * The results committed before these.
   */
  previousResults: T[];
}

export interface UseSearchSourceResultsOptions<T extends SearchableItem> {
  /**
   * Debounce delay in milliseconds before `search` runs.
   */
  debounceMs: number;
  /**
   * Items placed ahead of the merged results once the search completes.
   */
  getLeadingItems?: (query: string, results: T[]) => T[];
  /**
   * Maximum number of results.
   */
  maxMenuItems: number;
  /**
   * Minimum number of trimmed characters before `search` runs.
   */
  minQueryLength: number;
  /**
   * Called whenever results or request status change for the current query.
   */
  onCommit: (commit: SearchSourceResultsCommit<T>) => void;
  /**
   * The source to query.
   */
  searchSource: SearchSource<T>;
}

export interface SearchSourceResults<
  T extends SearchableItem,
> extends SearchSourceResultsState<T> {
  /**
   * Abandon pending requests for the current query, keeping its results.
   */
  cancel: () => void;
  /**
   * Abandon pending requests and empty the results.
   */
  clear: () => void;
  /**
   * Fetch results for a query: `bootstrap` right away and, once the query
   * reaches `minQueryLength`, `search` after the debounce (or right away with
   * `isImmediate`). With `isDeferred` the fetch waits a microtask and is
   * skipped if anything cancels, clears or fetches first.
   */
  fetch: (query: string, options?: FetchOptions) => void;
  /**
   * Whether the search for a query at the threshold was abandoned before it
   * completed, so its results lack search matches.
   */
  isSearchAbandoned: (query: string) => boolean;
}

interface FetchOptions {
  isDeferred?: boolean;
  isImmediate?: boolean;
}

type SearchStatus = 'done' | 'error' | 'idle' | 'pending';

function emptyState<T extends SearchableItem>(): SearchSourceResultsState<T> {
  return {hasError: false, hasSearched: false, isLoading: false, results: []};
}

/**
 * Fetches, merges and invalidates `SearchSource` results for a combobox.
 * Requests for a query that has since changed, or was cancelled, never
 * update the results.
 */
export function useSearchSourceResults<T extends SearchableItem>({
  debounceMs,
  getLeadingItems,
  maxMenuItems,
  minQueryLength,
  onCommit,
  searchSource,
}: UseSearchSourceResultsOptions<T>): SearchSourceResults<T> {
  const [state, setState] = useState(emptyState<T>);
  const onCommitRef = useLatest(onCommit);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped whenever the query changes or requests are cancelled, so
  // completions of abandoned requests are ignored.
  const generationRef = useRef(0);
  const committedGenerationRef = useRef(-1);
  const committedResultsRef = useRef<T[]>([]);
  const bootstrapResultsRef = useRef<T[]>([]);
  const isBootstrapPendingRef = useRef(false);
  const hasBootstrapErrorRef = useRef(false);
  // `null` until the search for the current query completes.
  const searchResultsRef = useRef<T[] | null>(null);
  // `pending` covers both the debounce wait and the request in flight.
  const searchStatusRef = useRef<SearchStatus>('idle');

  const isBelowMinQueryLength = useCallback(
    (query: string): boolean =>
      query !== '' && query.trim().length < minQueryLength,
    [minQueryLength],
  );

  const commit = useCallback(
    (query: string) => {
      const bootstrapItems = bootstrapResultsRef.current;
      const searchItems = searchResultsRef.current;
      const bootstrapIDs = new Set(bootstrapItems.map(item => item.id));
      let mergedItems = [
        ...bootstrapItems,
        ...(searchItems ?? []).filter(item => !bootstrapIDs.has(item.id)),
      ];
      if (searchItems != null && getLeadingItems != null) {
        mergedItems = [...getLeadingItems(query, mergedItems), ...mergedItems];
      }
      const nextState: SearchSourceResultsState<T> = {
        hasError:
          searchStatusRef.current === 'error' || hasBootstrapErrorRef.current,
        hasSearched: searchStatusRef.current === 'done',
        isLoading:
          searchStatusRef.current === 'pending' ||
          isBootstrapPendingRef.current,
        results: mergedItems.slice(0, maxMenuItems),
      };
      const previousResults = committedResultsRef.current;
      const isSameQuery =
        committedGenerationRef.current === generationRef.current;
      committedResultsRef.current = nextState.results;
      committedGenerationRef.current = generationRef.current;
      setState(nextState);
      onCommitRef.current({...nextState, isSameQuery, previousResults});
    },
    [getLeadingItems, maxMenuItems],
  );

  const loadBootstrap = useCallback(
    async (query: string, generation: number) => {
      try {
        let items = searchSource.bootstrap(query);
        // Arrays commit synchronously, so focus can open the menu without a
        // loading render or a microtask delay.
        if (!Array.isArray(items)) {
          isBootstrapPendingRef.current = true;
          commit(query);
          items = await items;
        }
        if (generationRef.current !== generation) {
          return;
        }
        bootstrapResultsRef.current = items;
      } catch {
        if (generationRef.current !== generation) {
          return;
        }
        hasBootstrapErrorRef.current = true;
      }
      isBootstrapPendingRef.current = false;
      commit(query);
    },
    [commit, searchSource],
  );

  const loadSearch = useCallback(
    async (query: string, generation: number) => {
      try {
        const items = (await searchSource.search?.(query)) ?? [];
        if (generationRef.current !== generation) {
          return;
        }
        searchResultsRef.current = items;
        searchStatusRef.current = 'done';
      } catch {
        if (generationRef.current !== generation) {
          return;
        }
        searchStatusRef.current = 'error';
      }
      commit(query);
    },
    [commit, searchSource],
  );

  const invalidate = useCallback((): number => {
    if (timeoutRef.current != null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    searchSource.cancel?.();
    isBootstrapPendingRef.current = false;
    if (searchStatusRef.current === 'pending') {
      searchStatusRef.current = 'idle';
    }
    return ++generationRef.current;
  }, [searchSource]);

  const cancel = useCallback(() => {
    invalidate();
    setState(previous =>
      previous.isLoading ? {...previous, isLoading: false} : previous,
    );
  }, [invalidate]);

  const reset = useCallback(() => {
    bootstrapResultsRef.current = [];
    hasBootstrapErrorRef.current = false;
    searchResultsRef.current = null;
    searchStatusRef.current = 'idle';
  }, []);

  const clear = useCallback(() => {
    invalidate();
    reset();
    committedResultsRef.current = [];
    setState(emptyState<T>());
  }, [invalidate, reset]);

  const fetch = useCallback(
    (
      query: string,
      {isDeferred = false, isImmediate = false}: FetchOptions = {},
    ): void => {
      if (isDeferred) {
        const deferredGeneration = generationRef.current;
        queueMicrotask(() => {
          if (generationRef.current === deferredGeneration) {
            fetch(query, {isImmediate});
          }
        });
        return;
      }
      const generation = invalidate();
      reset();
      const isSearching = query !== '' && !isBelowMinQueryLength(query);
      const hasSearch = searchSource.search != null;
      if (isSearching && !hasSearch) {
        // Bootstrap results are the full matches: nothing more to wait for.
        searchResultsRef.current = [];
        searchStatusRef.current = 'done';
      } else if (isSearching) {
        searchStatusRef.current = 'pending';
      }
      void loadBootstrap(query, generation);
      if (!isSearching || !hasSearch) {
        return;
      }
      if (isImmediate || debounceMs <= 0) {
        void loadSearch(query, generation);
        return;
      }
      timeoutRef.current = setTimeout(() => {
        timeoutRef.current = null;
        void loadSearch(query, generation);
      }, debounceMs);
    },
    [
      debounceMs,
      invalidate,
      isBelowMinQueryLength,
      loadBootstrap,
      loadSearch,
      reset,
      searchSource,
    ],
  );

  const isSearchAbandoned = useCallback(
    (query: string): boolean =>
      query !== '' &&
      !isBelowMinQueryLength(query) &&
      searchStatusRef.current === 'idle',
    [isBelowMinQueryLength],
  );

  // A replaced source, or unmounting, abandons requests to the old source.
  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  return {...state, cancel, clear, fetch, isSearchAbandoned};
}
