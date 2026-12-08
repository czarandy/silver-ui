import type {ReactNode} from 'react';

/**
 * A search result item with a fully custom pre-rendered element. When
 * `element` is set, `AutocompleteInputItem` renders it directly — props
 * like `icon`, `description`, and `className` do not apply.
 */
export interface CustomSearchableItem<TAuxiliaryData = unknown> {
  /**
   * Custom data associated with the item.
   */
  auxiliaryData?: TAuxiliaryData;
  /**
   * Pre-rendered item content. When set, `AutocompleteInputItem` renders
   * this element directly and ignores layout props like `icon` and
   * `description`.
   */
  element: ReactNode;
  /**
   * Stable unique identifier.
   */
  id: string;
  /**
   * Whether the item remains visible but cannot be selected.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Display text used for the selected-value tag chip.
   */
  label: string;
}

/**
 * A search result item rendered by the default `AutocompleteInputItem`
 * layout with an optional icon and description.
 */
export interface StandardSearchableItem<TAuxiliaryData = unknown> {
  /**
   * Custom data associated with the item.
   */
  auxiliaryData?: TAuxiliaryData;
  /**
   * Must be omitted to use the standard layout. Set `element` on a
   * {@link CustomSearchableItem} for fully custom rendering.
   */
  element?: undefined;
  /**
   * Stable unique identifier.
   */
  id: string;
  /**
   * Whether the item remains visible but cannot be selected.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Display text.
   */
  label: string;
}

/**
 * A search result item. Items without `element` use the default
 * `AutocompleteInputItem` layout; items with `element` render fully
 * custom content.
 */
export type SearchableItem<TAuxiliaryData = unknown> =
  CustomSearchableItem<TAuxiliaryData> | StandardSearchableItem<TAuxiliaryData>;

/**
 * One delivery of results for a query. A source may deliver several for the
 * same query, such as quick local matches followed by remote ones.
 */
export interface SearchResults<T extends SearchableItem = SearchableItem> {
  /**
   * The failure, if a request for the query failed. `items` may still hold
   * results from tiers that succeeded.
   */
  error?: unknown;
  /**
   * Whether more results may still arrive for this query.
   */
  isLoading: boolean;
  /**
   * Whether some results were not searched for this query, for example
   * because it is shorter than a remote source's `minQueryLength`. Empty
   * results are then not a "No results found" answer.
   * @default false
   */
  isPartial?: boolean;
  /**
   * Results so far, in display order.
   */
  items: T[];
}

export interface SearchSourceQueryOptions<
  T extends SearchableItem = SearchableItem,
> {
  /**
   * Receives each delivery of results. Every delivery replaces the previous
   * one for the query.
   */
  onResults: (results: SearchResults<T>) => void;
  /**
   * Aborts when the query changes, the menu closes or the input unmounts.
   * Stop work and deliver nothing more once it aborts.
   */
  signal: AbortSignal;
}

/**
 * Supplies results to AutocompleteInput, TagsInput and SearchFilterInput.
 * Build one with `createStaticSearchSource`, `createLocalSearchSource`,
 * `createRemoteSearchSource`, `createPreloadedSearchSource` and
 * `combineSearchSources` rather than by hand.
 */
export interface SearchSource<T extends SearchableItem = SearchableItem> {
  /**
   * Warms up the source when the input gains focus, such as loading recent
   * selections. Results for queries made meanwhile arrive once it finishes.
   */
  preload?(): void;
  /**
   * Looks up results for `query`, delivering them through `onResults` one or
   * more times until a delivery has `isLoading: false` or `signal` aborts.
   * Deliver synchronously when results are at hand, so they show without a
   * loading state.
   */
  query(query: string, options: SearchSourceQueryOptions<T>): void;
}
