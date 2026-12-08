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
 * Supplies combobox results in two tiers:
 *
 * - `bootstrap(query)` returns quick candidates, such as recent, frequent,
 *   cached or in-memory items, that the source filters itself by the query.
 *   It is called on every query change, without debounce or
 *   `minQueryLength`, and with an empty query when an empty input opens its
 *   menu (`hasEntriesOnFocus`). Return an array to show results
 *   synchronously.
 * - `search(query)`, if provided, returns further matches for a non-empty
 *   query, typically from a server. It is debounced and waits for
 *   `minQueryLength`. Omit it when `bootstrap` already returns every match,
 *   as `createStaticSearchSource` does.
 *
 * The menu lists bootstrap results first, then search results whose `id` is
 * not already listed. Bootstrap results show while the search loads.
 */
export interface SearchSource<T extends SearchableItem = SearchableItem> {
  /**
   * Return quick candidates matching the query; for an empty query, the
   * initial entries. Filter by the query here: every item returned is shown.
   */
  bootstrap(query: string): Promise<T[]> | T[];
  /**
   * Optional cancellation for in-flight requests, called when the query
   * changes or the menu closes.
   */
  cancel?(): void;
  /**
   * Return further items matching the query, typically from a server.
   */
  search?(query: string): Promise<T[]> | T[];
}

export interface CreateStaticSearchSourceOptions<
  T extends SearchableItem = SearchableItem,
> {
  /**
   * Extra searchable terms for each item.
   */
  getKeywords?: (item: T) => string[];
}

export function createStaticSearchSource<T extends SearchableItem>(
  items: T[],
  options?: CreateStaticSearchSourceOptions<T>,
): SearchSource<T> {
  // Every item is local, so the quick results are already the full matches
  // and no separate search is needed.
  return {
    bootstrap(query) {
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
    },
  };
}
