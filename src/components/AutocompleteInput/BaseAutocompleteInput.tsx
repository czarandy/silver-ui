'use client';

import {Check, LoaderCircle} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import {
  autocompleteMenuRecipe,
  optionHighlightedStyle,
  optionSelectedStyle,
} from 'components/AutocompleteInput/AutocompleteInput.recipe';
import {AutocompleteInputItem} from 'components/AutocompleteInput/AutocompleteInputItem';
import type {
  SearchableItem,
  SearchSource,
} from 'components/AutocompleteInput/types';
import type {InputSize} from 'components/Field';
import {Icon} from 'components/Icon';
import {Popover} from 'components/Popover';
import {Spinner} from 'components/Spinner';
import {Text} from 'components/Text';
import useMergeRefs from 'hooks/useMergeRefs';
import {resolveListboxKeyAction} from 'internal/listboxKeyboard';
import {
  blurReadOnlyInteraction,
  preventReadOnlyInteraction,
} from 'internal/readOnlyInteraction';
import {scrollOptionIntoView} from 'internal/scrollOptionIntoView';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export interface BaseAutocompleteInputProps<T extends SearchableItem> {
  /**
   * Ref to the element the result popover should align to.
   */
  anchorRef?: RefObject<HTMLElement | null>;
  /**
   * IDs describing the input.
   */
  ariaDescribedBy?: string;
  /**
   * Accessible name for the input. Use when no visible `<label>` is tied to
   * it, such as inside an `InputGroup` where the group owns the label.
   */
  ariaLabel?: string;
  /**
   * Additional CSS class names applied to the input.
   */
  className?: string;
  /**
   * Test ID applied to the input element.
   */
  'data-testid'?: string;
  /**
   * Debounce delay in milliseconds before search runs.
   * @default 150
   */
  debounceMs?: number;
  /**
   * Empty state text.
   * @default 'No results found'
   */
  emptySearchResultsText?: string;
  /**
   * Text shown in the menu when a search fails.
   * @default 'Something went wrong'
   */
  errorText?: string;
  /**
   * Local items offered for a non-empty query below `minQueryLength`, such as
   * TagsInput's "Create …" suggestion. They need no search source.
   */
  getItemsBelowMinQueryLength?: (query: string) => T[];
  /**
   * Whether to focus the input on mount.
   * @default false
   */
  hasAutoFocus?: boolean;
  /**
   * Whether to show bootstrap results on focus before typing.
   * @default false
   */
  hasEntriesOnFocus?: boolean;
  /**
   * Whether to re-bootstrap results after selecting an item. Useful for
   * multi-select comboboxes where the user picks several items in a row.
   * @default false
   */
  hasReopenOnSelect?: boolean;
  /**
   * Optional ID for the input.
   */
  inputId?: string;
  /**
   * Whether the input is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the value is displayed without allowing focus or interaction.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether the input is required.
   * @default false
   */
  isRequired?: boolean;
  /**
   * Maximum number of menu items.
   * @default 10
   */
  maxMenuItems?: number;
  /**
   * Fewer trimmed characters than this, other than an empty query, do not
   * query `searchSource`: abandoned searches are invalidated and only
   * `getItemsBelowMinQueryLength` items are offered. An empty query still
   * bootstraps when `hasEntriesOnFocus` is set. The threshold is checked on
   * every keystroke; `debounceMs` only delays searches at or above it.
   * @default 0
   */
  minQueryLength?: number;
  /**
   * Called when a result is selected.
   */
  onChange: (item: T | null) => void;
  /**
   * Keyboard handler invoked before internal navigation.
   */
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  /**
   * Called when the result popover opens or closes.
   */
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * Called when the query changes.
   */
  onQueryChange: (query: string) => void;
  /**
   * Placeholder text.
   * @default 'Search...'
   */
  placeholder?: string;
  /**
   * Current query string.
   */
  query: string;
  /**
   * Ref forwarded to the input.
   */
  ref?: Ref<HTMLInputElement>;
  /**
   * Custom result renderer.
   */
  renderItem?: (item: T) => ReactNode;
  /**
   * Provides results for the menu. Use `createStaticSearchSource` for
   * in-memory data, or implement {@link SearchSource} for async/remote
   * search.
   */
  searchSource: SearchSource<T>;
  /**
   * Visual size.
   * @default 'md'
   */
  size?: InputSize;
  /**
   * Inline styles applied to the input.
   */
  style?: CSSProperties;
  /**
   * Selected item.
   */
  value: T | null;
}

const styles = {
  input: css({
    display: 'block',
    flex: 1,
    minW: '15',
    borderWidth: 0,
    p: 0,
    fontFamily: 'body',
    fontSize: 'md',
    lineHeight: 'normal',
    color: 'fg',
    bg: 'transparent',
    outline: 'none',
    _placeholder: {color: 'fg.muted'},
    _disabled: {cursor: 'not-allowed'},
    '&:read-only:not(:disabled)': {cursor: 'default'},
  }),
} as const;

/**
 * Internal combobox engine used by AutocompleteInput and TagsInput.
 */
export function BaseAutocompleteInput<T extends SearchableItem>({
  anchorRef,
  ariaDescribedBy,
  ariaLabel,
  className,
  'data-testid': dataTestId,
  debounceMs = 150,
  emptySearchResultsText = 'No results found',
  errorText = 'Something went wrong',
  getItemsBelowMinQueryLength,
  hasAutoFocus = false,
  hasEntriesOnFocus = false,
  hasReopenOnSelect = false,
  inputId,
  isDisabled = false,
  isReadOnly = false,
  isRequired = false,
  maxMenuItems = 10,
  minQueryLength = 0,
  onChange,
  onKeyDown,
  onOpenChange,
  onQueryChange,
  placeholder = 'Search...',
  query,
  ref,
  renderItem,
  searchSource,
  size = 'md',
  style,
  value,
}: BaseAutocompleteInputProps<T>): React.JSX.Element {
  const generatedId = useId();
  const listboxId = useId();
  const resolvedInputId = inputId ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const fallbackAnchorRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generationRef = useRef(0);
  const [results, setResults] = useState<T[]>([]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const selectingRef = useRef(false);

  const setOpen = useCallback(
    (isNextOpen: boolean) => {
      if (isNextOpen && isReadOnly) {
        return;
      }
      setIsOpen(isNextOpen);
      onOpenChange?.(isNextOpen);
      if (!isNextOpen) {
        generationRef.current++;
        setIsLoading(false);
        searchSource.cancel?.();
        setHighlightedIndex(-1);
      }
    },
    [isReadOnly, onOpenChange, searchSource],
  );

  const showMenu = useCallback(() => {
    setOpen(true);
  }, [setOpen]);

  const runSearch = useCallback(
    async (nextQuery: string, kind: 'bootstrap' | 'search') => {
      if (isReadOnly) {
        return;
      }
      const generation = ++generationRef.current;
      searchSource.cancel?.();
      setHasSearched(true);
      setHasError(false);

      try {
        const result =
          kind === 'bootstrap'
            ? searchSource.bootstrap()
            : searchSource.search(nextQuery);
        // Bootstrap arrays can be committed in the focus event without a
        // loading render or a microtask delay. Searches keep their semantics.
        const isSynchronousBootstrap =
          kind === 'bootstrap' && Array.isArray(result);
        setIsLoading(!isSynchronousBootstrap);
        const nextResults = isSynchronousBootstrap ? result : await result;
        if (generationRef.current !== generation) {
          return;
        }
        const limitedResults = nextResults.slice(0, maxMenuItems);
        setResults(limitedResults);
        setHighlightedIndex(
          limitedResults.findIndex(item => item.isDisabled !== true),
        );
        if (limitedResults.length > 0 || nextQuery !== '') {
          showMenu();
        } else {
          setOpen(false);
        }
      } catch {
        if (generationRef.current === generation) {
          setResults([]);
          setHighlightedIndex(-1);
          setHasError(true);
          showMenu();
        }
      } finally {
        if (generationRef.current === generation) {
          setIsLoading(false);
        }
      }
    },
    [isReadOnly, maxMenuItems, searchSource, setOpen, showMenu],
  );

  const isBelowMinQueryLength = useCallback(
    (nextQuery: string): boolean =>
      nextQuery !== '' && nextQuery.trim().length < minQueryLength,
    [minQueryLength],
  );

  // Below the threshold no search runs: drop any pending or in-flight search
  // and offer only the local items.
  const showBelowMinQueryItems = useCallback(
    (nextQuery: string) => {
      generationRef.current++;
      if (timeoutRef.current != null) {
        clearTimeout(timeoutRef.current);
      }
      searchSource.cancel?.();
      setHasSearched(false);
      setHasError(false);
      setIsLoading(false);
      const localItems = (getItemsBelowMinQueryLength?.(nextQuery) ?? []).slice(
        0,
        maxMenuItems,
      );
      setResults(localItems);
      setHighlightedIndex(
        localItems.findIndex(item => item.isDisabled !== true),
      );
      if (localItems.length > 0) {
        showMenu();
      } else {
        setOpen(false);
      }
    },
    [
      getItemsBelowMinQueryLength,
      maxMenuItems,
      searchSource,
      setOpen,
      showMenu,
    ],
  );

  const updateQuery = useCallback(
    (nextQuery: string) => {
      if (isReadOnly) {
        return;
      }
      onQueryChange(nextQuery);

      if (timeoutRef.current != null) {
        clearTimeout(timeoutRef.current);
      }

      if (nextQuery === '' && !hasEntriesOnFocus) {
        generationRef.current++;
        searchSource.cancel?.();
        setResults([]);
        setHasSearched(false);
        setHasError(false);
        setIsLoading(false);
        setOpen(false);
        return;
      }

      if (isBelowMinQueryLength(nextQuery)) {
        showBelowMinQueryItems(nextQuery);
        return;
      }

      const searchKind = nextQuery === '' ? 'bootstrap' : 'search';
      if (debounceMs <= 0) {
        void runSearch(nextQuery, searchKind);
        return;
      }

      timeoutRef.current = setTimeout(() => {
        void runSearch(nextQuery, searchKind);
      }, debounceMs);
    },
    [
      debounceMs,
      hasEntriesOnFocus,
      isBelowMinQueryLength,
      isReadOnly,
      onQueryChange,
      runSearch,
      searchSource,
      setOpen,
      showBelowMinQueryItems,
    ],
  );

  const selectItem = useCallback(
    (item: T) => {
      if (isReadOnly || item.isDisabled === true) {
        return;
      }

      generationRef.current++;
      if (timeoutRef.current != null) {
        clearTimeout(timeoutRef.current);
      }
      searchSource.cancel?.();
      onQueryChange('');
      setResults([]);
      setHasSearched(false);
      setHasError(false);
      setIsLoading(false);
      onChange(item);
      selectingRef.current = true;
      inputRef.current?.focus();
      selectingRef.current = false;
      if (hasReopenOnSelect && hasEntriesOnFocus) {
        const generation = generationRef.current;
        // Let the controlled selection commit before filtering bootstrap items.
        queueMicrotask(() => {
          if (generationRef.current === generation) {
            void runSearch('', 'bootstrap');
          }
        });
      } else {
        setOpen(false);
      }
    },
    [
      hasEntriesOnFocus,
      hasReopenOnSelect,
      isReadOnly,
      onChange,
      onQueryChange,
      runSearch,
      searchSource,
      setOpen,
    ],
  );

  useEffect(() => {
    return () => {
      // eslint-disable-next-line silver-ui/exhaustive-deps -- invalidate the current request, not the generation captured at setup
      generationRef.current++;
      setIsLoading(false);
      if (timeoutRef.current != null) {
        clearTimeout(timeoutRef.current);
      }
      searchSource.cancel?.();
    };
  }, [searchSource]);

  useEffect(() => {
    if (!isReadOnly) {
      return;
    }
    generationRef.current++;
    if (timeoutRef.current != null) {
      clearTimeout(timeoutRef.current);
    }
    searchSource.cancel?.();
    inputRef.current?.blur();
    const animationFrame = requestAnimationFrame(() => {
      setIsOpen(false);
      setHighlightedIndex(-1);
      setIsLoading(false);
    });
    return () => cancelAnimationFrame(animationFrame);
  }, [isReadOnly, searchSource]);

  const menuClasses = autocompleteMenuRecipe({size});

  const menu = (
    <div
      aria-label="Search results"
      className={menuClasses.menu}
      id={listboxId}
      role="listbox">
      {isLoading ? (
        <div className={menuClasses.loading} role="status">
          <Icon icon={LoaderCircle} size="sm" />
          <Text as="span" color="secondary" type="supporting">
            Loading
          </Text>
        </div>
      ) : hasError ? (
        <div className={menuClasses.empty} role="alert">
          <Text as="span" color="secondary" type="supporting">
            {errorText}
          </Text>
        </div>
      ) : results.length === 0 && hasSearched ? (
        <div className={menuClasses.empty}>
          <Text as="span" color="secondary" type="supporting">
            {emptySearchResultsText}
          </Text>
        </div>
      ) : (
        results.map((item, index) => {
          const isItemDisabled = item.isDisabled === true;
          const isSelected = value?.id === item.id;
          return (
            // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events -- keyboard navigation is handled by the combobox input, not individual options
            <div
              aria-disabled={isItemDisabled || undefined}
              aria-selected={isSelected}
              className={cx(
                menuClasses.option,
                index === highlightedIndex ? optionHighlightedStyle : undefined,
                isSelected ? optionSelectedStyle : undefined,
              )}
              id={`${listboxId}-option-${index}`}
              key={item.id}
              onClick={isItemDisabled ? undefined : () => selectItem(item)}
              onMouseEnter={
                isItemDisabled ? undefined : () => setHighlightedIndex(index)
              }
              role="option"
              tabIndex={-1}>
              {renderItem == null ? (
                <AutocompleteInputItem item={item} />
              ) : (
                renderItem(item)
              )}
              {isSelected ? (
                <span className={menuClasses.check}>
                  <Icon color="accent" icon={Check} size="sm" />
                </span>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );

  const mergedRef = useMergeRefs(ref, inputRef, fallbackAnchorRef);
  return (
    <>
      <input
        aria-activedescendant={
          isOpen && highlightedIndex >= 0
            ? `${listboxId}-option-${highlightedIndex}`
            : undefined
        }
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-describedby={ariaDescribedBy}
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        aria-readonly={isReadOnly || undefined}
        aria-required={isRequired || undefined}
        autoComplete="off"
        autoFocus={hasAutoFocus && !isReadOnly}
        className={cx(styles.input, className)}
        data-autofocus={(hasAutoFocus && !isReadOnly) || undefined}
        data-testid={dataTestId}
        disabled={isDisabled}
        id={resolvedInputId}
        onBlur={() => {
          // Defer so we can check whether focus moved to an option inside
          // the popover (e.g. the user clicked a result). If focus left
          // both the input and the popover, close the menu.
          requestAnimationFrame(() => {
            if (
              !inputRef.current?.contains(document.activeElement) &&
              !document.activeElement?.closest('[role="listbox"]')
            ) {
              setOpen(false);
            }
          });
        }}
        onChange={event => updateQuery(event.target.value)}
        onFocus={() => {
          if (selectingRef.current) {
            return;
          }
          if (isBelowMinQueryLength(query)) {
            showBelowMinQueryItems(query);
          } else if (query !== '' && results.length === 0) {
            void runSearch(query, 'search');
          } else if (
            hasEntriesOnFocus &&
            query === '' &&
            results.length === 0
          ) {
            void runSearch('', 'bootstrap');
          } else if (results.length > 0) {
            showMenu();
          }
        }}
        onFocusCapture={isReadOnly ? blurReadOnlyInteraction : undefined}
        onKeyDown={event => {
          onKeyDown?.(event);
          if (event.defaultPrevented) {
            return;
          }

          const action = resolveListboxKeyAction(event, {isOpen});
          if (action == null) {
            return;
          }

          // Keep the highlighted result visible as the user moves through an
          // overflowing list.
          const highlightIndex = (index: number): void => {
            setHighlightedIndex(index);
            if (index >= 0) {
              scrollOptionIntoView(`${listboxId}-option-${index}`);
            }
          };
          const edgeIndex = (edge: 'first' | 'last'): number => {
            if (edge === 'first') {
              return results.findIndex(item => item.isDisabled !== true);
            }

            for (let index = results.length - 1; index >= 0; index--) {
              if (results[index].isDisabled !== true) {
                return index;
              }
            }
            return -1;
          };
          const nextEnabledIndex = (step: -1 | 1): number => {
            for (let offset = 1; offset <= results.length; offset++) {
              const candidate =
                highlightedIndex < 0
                  ? edgeIndex(step === 1 ? 'first' : 'last')
                  : (highlightedIndex + step * offset + results.length) %
                    results.length;
              if (candidate >= 0 && results[candidate].isDisabled !== true) {
                return candidate;
              }
            }
            return -1;
          };

          switch (action.type) {
            case 'open': {
              event.preventDefault();
              if (results.length > 0) {
                showMenu();
                highlightIndex(edgeIndex(action.edge));
              } else if (hasEntriesOnFocus && !isBelowMinQueryLength(query)) {
                void runSearch('', 'bootstrap');
              }
              return;
            }
            case 'move': {
              event.preventDefault();
              if (results.length === 0) {
                setHighlightedIndex(-1);
                return;
              }
              highlightIndex(nextEnabledIndex(action.step));
              return;
            }
            case 'jump': {
              event.preventDefault();
              if (results.length === 0) {
                setHighlightedIndex(-1);
                return;
              }
              highlightIndex(edgeIndex(action.edge));
              return;
            }
            case 'commit': {
              if (highlightedIndex < 0 || highlightedIndex >= results.length) {
                return;
              }
              event.preventDefault();
              selectItem(results[highlightedIndex]);
              return;
            }
          }
        }}
        onPointerDown={isReadOnly ? preventReadOnlyInteraction : undefined}
        placeholder={placeholder}
        readOnly={isReadOnly}
        ref={mergedRef}
        role="combobox"
        style={style}
        tabIndex={isReadOnly ? -1 : undefined}
        type="text"
        value={query}
      />
      {isLoading ? <Spinner size="sm" /> : null}
      <Popover
        anchorRef={anchorRef ?? fallbackAnchorRef}
        content={menu}
        hasAutoFocus={false}
        hasCloseButton={false}
        isDismissable={false}
        isOpen={isOpen}
        onOpenChange={setOpen}
      />
    </>
  );
}

BaseAutocompleteInput.displayName = 'BaseAutocompleteInput';
