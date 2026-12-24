'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import type {
  SearchableItem,
  SearchResults,
  SearchSource,
} from 'components/AutocompleteInput/types';
import useLatest from 'internal/useLatest';

export interface SearchResultsContext {
  /**
   * Whether the delivery carries an error.
   */
  hasError: boolean;
  /**
   * Whether more results may still arrive for the query.
   */
  isLoading: boolean;
  /**
   * Whether some results were not searched for the query.
   */
  isPartial: boolean;
  /**
   * The query the results are for.
   */
  query: string;
}

export interface SearchSourceResultsState<T extends SearchableItem> {
  /**
   * Whether a request for the query failed.
   */
  hasError: boolean;
  /**
   * Whether the results are a complete answer for a non-empty query, so an
   * empty list means no matches.
   */
  hasSearched: boolean;
  /**
   * Whether `transformResults` left out everything the source delivered.
   */
  isEmptied: boolean;
  /**
   * Whether more results may still arrive for the query.
   */
  isLoading: boolean;
  /**
   * The results to list, after `transformResults` and `maxMenuItems`.
   */
  results: T[];
}

export interface SearchSourceResultsCommit<
  T extends SearchableItem,
> extends SearchSourceResultsState<T> {
  /**
   * Whether these results update the ones last committed for the same query,
   * as when remote results join local ones.
   */
  isSameQuery: boolean;
}

export interface UseSearchSourceResultsOptions<T extends SearchableItem> {
  /**
   * Maximum number of results.
   */
  maxMenuItems: number;
  /**
   * Called whenever a delivery for the current query is committed.
   */
  onCommit: (commit: SearchSourceResultsCommit<T>) => void;
  /**
   * The source to query.
   */
  searchSource: SearchSource<T>;
  /**
   * Adjusts the delivered items before they are capped at `maxMenuItems`. Runs
   * on every render, so the results can follow what else has changed.
   */
  transformResults?: (items: T[], context: SearchResultsContext) => T[];
}

export interface SearchSourceResults<
  T extends SearchableItem,
> extends SearchSourceResultsState<T> {
  /**
   * Abort the current query, keeping its results.
   */
  cancel: () => void;
  /**
   * Abort the current query and empty the results.
   */
  clear: () => void;
  /**
   * Query the source, aborting the previous query. With `isDeferred` the
   * query waits a microtask and is skipped if anything cancels, clears or
   * queries first.
   */
  fetch: (query: string, options?: {isDeferred?: boolean}) => void;
  /**
   * Whether the last query for `query` was aborted before it finished
   * loading, so its results may be incomplete.
   */
  isQueryAbandoned: (query: string) => boolean;
  /**
   * Let the source warm up, such as when the input gains focus.
   */
  preload: () => void;
}

// The latest delivery, before `transformResults` and `maxMenuItems`.
interface Delivery<T extends SearchableItem> {
  context: SearchResultsContext;
  // Unlike the context's, turns false when the query is canceled.
  isLoading: boolean;
  items: T[];
}

function emptyDelivery<T extends SearchableItem>(): Delivery<T> {
  return {
    context: {hasError: false, isLoading: false, isPartial: false, query: ''},
    isLoading: false,
    items: [],
  };
}

/**
 * Runs `SearchSource` queries for a combobox: one query at a time, aborting
 * the previous one, and ignoring deliveries for aborted queries.
 */
export function useSearchSourceResults<T extends SearchableItem>({
  maxMenuItems,
  onCommit,
  searchSource,
  transformResults,
}: UseSearchSourceResultsOptions<T>): SearchSourceResults<T> {
  const [delivery, setDelivery] = useState(emptyDelivery<T>);
  const onCommitRef = useLatest(onCommit);
  const controllerRef = useRef<AbortController | null>(null);
  // Bumped by every fetch, cancel and clear, so deferred fetches can tell
  // whether anything happened since they were scheduled.
  const versionRef = useRef(0);
  const isAwaitingRef = useRef(false);
  const queryRef = useRef<string | null>(null);
  const abandonedQueryRef = useRef<string | null>(null);
  const committedControllerRef = useRef<AbortController | null>(null);

  const getResults = useCallback(
    ({context, isLoading, items}: Delivery<T>): SearchSourceResultsState<T> => {
      const results = (
        transformResults == null ? items : transformResults(items, context)
      ).slice(0, maxMenuItems);
      return {
        hasError: context.hasError,
        hasSearched:
          !context.isLoading && !context.isPartial && context.query !== '',
        isEmptied: items.length > 0 && results.length === 0,
        isLoading,
        results,
      };
    },
    [maxMenuItems, transformResults],
  );

  const commit = useCallback(
    (
      query: string,
      {error, isLoading, isPartial = false, items}: SearchResults<T>,
      controller: AbortController,
    ) => {
      const nextDelivery: Delivery<T> = {
        context: {hasError: error !== undefined, isLoading, isPartial, query},
        isLoading,
        items,
      };
      const isSameQuery = committedControllerRef.current === controller;
      committedControllerRef.current = controller;
      isAwaitingRef.current = isLoading;
      setDelivery(nextDelivery);
      onCommitRef.current({...getResults(nextDelivery), isSameQuery});
    },
    [getResults],
  );

  const abort = useCallback(() => {
    versionRef.current++;
    const controller = controllerRef.current;
    if (controller == null) {
      return;
    }
    if (isAwaitingRef.current) {
      abandonedQueryRef.current = queryRef.current;
    }
    isAwaitingRef.current = false;
    controllerRef.current = null;
    controller.abort();
  }, []);

  const cancel = useCallback(() => {
    abort();
    setDelivery(previous =>
      previous.isLoading ? {...previous, isLoading: false} : previous,
    );
  }, [abort]);

  const clear = useCallback(() => {
    abort();
    abandonedQueryRef.current = null;
    setDelivery(emptyDelivery<T>());
  }, [abort]);

  const fetch = useCallback(
    (query: string, {isDeferred = false}: {isDeferred?: boolean} = {}) => {
      if (isDeferred) {
        const version = versionRef.current;
        queueMicrotask(() => {
          if (versionRef.current === version) {
            fetch(query);
          }
        });
        return;
      }
      abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      queryRef.current = query;
      abandonedQueryRef.current = null;
      isAwaitingRef.current = true;
      try {
        searchSource.query(query, {
          onResults: delivery => {
            if (!controller.signal.aborted) {
              commit(query, delivery, controller);
            }
          },
          signal: controller.signal,
        });
      } catch (error) {
        if (!controller.signal.aborted) {
          commit(query, {error, isLoading: false, items: []}, controller);
        }
      }
    },
    [abort, commit, searchSource],
  );

  const isQueryAbandoned = useCallback(
    (query: string): boolean => abandonedQueryRef.current === query,
    [],
  );

  const preload = useCallback(() => {
    searchSource.preload?.();
  }, [searchSource]);

  // Replacing the source, or unmounting, abandons queries to the old one.
  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel, searchSource]);

  return {
    ...getResults(delivery),
    cancel,
    clear,
    fetch,
    isQueryAbandoned,
    preload,
  };
}
