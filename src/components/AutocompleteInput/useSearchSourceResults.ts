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
  /**
   * The results committed before these.
   */
  previousResults: T[];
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
   * Adjusts each delivery's items before they are capped at `maxMenuItems`.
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

function emptyState<T extends SearchableItem>(): SearchSourceResultsState<T> {
  return {hasError: false, hasSearched: false, isLoading: false, results: []};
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
  const [state, setState] = useState(emptyState<T>);
  const onCommitRef = useLatest(onCommit);
  const controllerRef = useRef<AbortController | null>(null);
  // Bumped by every fetch, cancel and clear, so deferred fetches can tell
  // whether anything happened since they were scheduled.
  const versionRef = useRef(0);
  const isAwaitingRef = useRef(false);
  const queryRef = useRef<string | null>(null);
  const abandonedQueryRef = useRef<string | null>(null);
  const committedControllerRef = useRef<AbortController | null>(null);
  const committedResultsRef = useRef<T[]>([]);

  const commit = useCallback(
    (
      query: string,
      delivery: SearchResults<T>,
      controller: AbortController,
    ) => {
      const context: SearchResultsContext = {
        hasError: delivery.error !== undefined,
        isLoading: delivery.isLoading,
        isPartial: delivery.isPartial === true,
        query,
      };
      const items =
        transformResults == null
          ? delivery.items
          : transformResults(delivery.items, context);
      const nextState: SearchSourceResultsState<T> = {
        hasError: context.hasError,
        hasSearched: !context.isLoading && !context.isPartial && query !== '',
        isLoading: context.isLoading,
        results: items.slice(0, maxMenuItems),
      };
      const previousResults = committedResultsRef.current;
      const isSameQuery = committedControllerRef.current === controller;
      committedControllerRef.current = controller;
      committedResultsRef.current = nextState.results;
      isAwaitingRef.current = delivery.isLoading;
      setState(nextState);
      onCommitRef.current({...nextState, isSameQuery, previousResults});
    },
    [maxMenuItems, transformResults],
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
    setState(previous =>
      previous.isLoading ? {...previous, isLoading: false} : previous,
    );
  }, [abort]);

  const clear = useCallback(() => {
    abort();
    abandonedQueryRef.current = null;
    committedResultsRef.current = [];
    setState(emptyState<T>());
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

  return {...state, cancel, clear, fetch, isQueryAbandoned, preload};
}
