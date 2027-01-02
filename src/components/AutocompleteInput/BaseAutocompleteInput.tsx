'use client';

import {Check, LoaderCircle} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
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
import {
  useSearchSourceResults,
  type SearchResultsContext,
} from 'components/AutocompleteInput/useSearchSourceResults';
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

interface BaseAutocompleteInputProps<T extends SearchableItem> {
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
   * Whether to focus the input on mount.
   * @default false
   */
  hasAutoFocus?: boolean;
  /**
   * Whether focusing an empty input opens the menu with the search source's
   * results for an empty query, such as recent selections.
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
   * Whether typing and the menu are turned off while the input itself can still
   * be focused and receives `onKeyDown`, such as when a TagsInput is full.
   * @default false
   */
  isEntryDisabled?: boolean;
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
   * Called when a result is selected.
   */
  onChange: (item: T | null) => void;
  /**
   * Called when the input or its label is clicked.
   */
  onClick?: () => void;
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
   * Receives a function that empties the query, as if the user had deleted
   * the text, and focuses the input.
   */
  resetRef?: Ref<() => void>;
  /**
   * Provides results for the menu: `createStaticSearchSource` for a fixed
   * list, `createRemoteSearchSource` for server search (with its debounce and
   * minimum query length), `createPreloadedSearchSource` for server search
   * that also lists entries as soon as the input gains focus, and
   * `combineSearchSources` to show quick local results ahead of remote ones.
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
   * Tab order of the input. Use -1 when a selected tag takes its place, which
   * also makes a surrounding Toolbar skip the input.
   */
  tabIndex?: number;
  /**
   * Adjusts the results before they are capped at `maxMenuItems`, such as
   * TagsInput leaving out selected tags and adding its "Create …" suggestion.
   * Runs on every render.
   */
  transformResults?: (items: T[], context: SearchResultsContext) => T[];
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
  resetRef,
  tabIndex,
  ariaDescribedBy,
  ariaLabel,
  className,
  'data-testid': dataTestId,
  emptySearchResultsText = 'No results found',
  errorText = 'Something went wrong',
  hasAutoFocus = false,
  hasEntriesOnFocus = false,
  hasReopenOnSelect = false,
  inputId,
  isDisabled = false,
  isEntryDisabled: isEntryDisabledFromProps = false,
  isReadOnly = false,
  isRequired = false,
  maxMenuItems = 10,
  onChange,
  onClick,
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
  transformResults,
  value,
}: BaseAutocompleteInputProps<T>): React.JSX.Element {
  const isEntryDisabled = isEntryDisabledFromProps || isReadOnly;
  const generatedId = useId();
  const listboxId = useId();
  const resolvedInputId = inputId ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const fallbackAnchorRef = useRef<HTMLInputElement>(null);
  const [highlightedID, setHighlightedID] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const selectingRef = useRef(false);
  const wasFocusedOnPressRef = useRef(false);

  const {
    cancel,
    clear,
    fetch,
    hasError,
    hasSearched,
    isEmptied,
    isLoading,
    isQueryAbandoned,
    preload,
    results,
  } = useSearchSourceResults({
    maxMenuItems,
    onCommit: commit => {
      const firstEnabledID =
        commit.results.find(item => item.isDisabled !== true)?.id ?? null;
      // Keep the highlighted option when later results for the same query
      // arrive, such as remote matches joining local ones.
      setHighlightedID(previousID =>
        commit.isSameQuery ? (previousID ?? firstEnabledID) : firstEnabledID,
      );
      if (commit.results.length > 0 || commit.hasError || commit.hasSearched) {
        setOpen(true);
      } else if (!commit.isLoading) {
        setOpen(false);
      }
    },
    searchSource,
    transformResults,
  });

  // `transformResults` can empty an open list or drop its highlighted option.
  const isOpen =
    isMenuOpen && !(isEmptied && !isLoading && !hasError && !hasSearched);
  const firstEnabledIndex = results.findIndex(item => item.isDisabled !== true);
  const keptIndex = results.findIndex(
    item => item.id === highlightedID && item.isDisabled !== true,
  );
  const highlightedIndex = keptIndex >= 0 ? keptIndex : firstEnabledIndex;

  const setOpen = useCallback(
    (isNextOpen: boolean) => {
      if (isNextOpen && isEntryDisabled) {
        return;
      }
      setIsMenuOpen(isNextOpen);
      onOpenChange?.(isNextOpen);
      if (!isNextOpen) {
        cancel();
        setHighlightedID(null);
      }
    },
    [cancel, isEntryDisabled, onOpenChange],
  );

  const showMenu = useCallback(() => {
    setOpen(true);
  }, [setOpen]);

  const startQuery = useCallback(
    (nextQuery: string) => {
      if (!isEntryDisabled) {
        fetch(nextQuery);
      }
    },
    [fetch, isEntryDisabled],
  );

  const openForQuery = (): void => {
    preload();
    // Refetch when nothing is listed, or when the query was abandoned before it
    // finished loading (e.g. by blurring mid-request).
    if (query !== '' && (results.length === 0 || isQueryAbandoned(query))) {
      startQuery(query);
    } else if (hasEntriesOnFocus && query === '' && results.length === 0) {
      startQuery('');
    } else if (results.length > 0) {
      showMenu();
    }
  };

  const updateQuery = useCallback(
    (nextQuery: string) => {
      if (isEntryDisabled) {
        return;
      }
      onQueryChange(nextQuery);

      if (nextQuery === '' && !hasEntriesOnFocus) {
        clear();
        setOpen(false);
        return;
      }

      startQuery(nextQuery);
    },
    [
      clear,
      hasEntriesOnFocus,
      isEntryDisabled,
      onQueryChange,
      setOpen,
      startQuery,
    ],
  );

  useImperativeHandle(
    resetRef,
    () => () => {
      updateQuery('');
      // The focus handler would otherwise reopen the previous results before
      // the empty controlled query has rendered.
      preload();
      selectingRef.current = true;
      inputRef.current?.focus();
      selectingRef.current = false;
    },
    [preload, updateQuery],
  );

  const selectItem = useCallback(
    (item: T) => {
      if (isEntryDisabled || item.isDisabled === true) {
        return;
      }

      clear();
      onQueryChange('');
      selectingRef.current = true;
      inputRef.current?.focus();
      selectingRef.current = false;
      // After focusing, so `onChange` can move focus on, such as to an editor
      // for the new item. The menu must not reopen over it.
      onChange(item);
      if (
        hasReopenOnSelect &&
        hasEntriesOnFocus &&
        document.activeElement === inputRef.current
      ) {
        fetch('');
      } else {
        setOpen(false);
      }
    },
    [
      clear,
      hasEntriesOnFocus,
      hasReopenOnSelect,
      isEntryDisabled,
      onChange,
      onQueryChange,
      setOpen,
      fetch,
    ],
  );

  useEffect(() => {
    if (!isDisabled && !isEntryDisabled) {
      return;
    }
    cancel();
    if (isReadOnly) {
      inputRef.current?.blur();
    }
    const animationFrame = requestAnimationFrame(() => {
      setIsMenuOpen(false);
      setHighlightedID(null);
    });
    return () => cancelAnimationFrame(animationFrame);
  }, [cancel, isDisabled, isEntryDisabled, isReadOnly]);

  const menuClasses = autocompleteMenuRecipe({size});

  const menu = (
    <div
      aria-label="Search results"
      className={menuClasses.menu}
      id={listboxId}
      role="listbox">
      {results.map((item, index) => {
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
              isItemDisabled ? undefined : () => setHighlightedID(item.id)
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
      })}
      {/* Status follows the results: quick results stay usable while the
          search loads or after it fails. */}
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
      ) : null}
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
        data-silver-toolbar-skip={tabIndex === -1 || undefined}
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
        onClick={() => {
          onClick?.();
          // Focusing opens the menu, so only a press on an input that already
          // had focus needs to. Leave an open or loading menu alone.
          if (wasFocusedOnPressRef.current && !isOpen && !isLoading) {
            openForQuery();
          }
          wasFocusedOnPressRef.current = false;
        }}
        onFocus={() => {
          if (!selectingRef.current) {
            openForQuery();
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
            setHighlightedID(index < 0 ? null : results[index].id);
            if (index >= 0) {
              scrollOptionIntoView(`${listboxId}-option-${index}`);
            }
          };
          const edgeIndex = (edge: 'first' | 'last'): number => {
            if (edge === 'first') {
              return firstEnabledIndex;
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
              // With nothing to open, leave the key to a surrounding Toolbar.
              if (results.length > 0) {
                event.preventDefault();
                showMenu();
                highlightIndex(edgeIndex(action.edge));
              } else if (query !== '' || hasEntriesOnFocus) {
                event.preventDefault();
                startQuery(query);
              }
              return;
            }
            case 'move': {
              event.preventDefault();
              if (results.length === 0) {
                setHighlightedID(null);
                return;
              }
              highlightIndex(nextEnabledIndex(action.step));
              return;
            }
            case 'jump': {
              event.preventDefault();
              if (results.length === 0) {
                setHighlightedID(null);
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
        onPointerDown={event => {
          if (isReadOnly) {
            preventReadOnlyInteraction(event);
          }
          wasFocusedOnPressRef.current =
            document.activeElement === event.currentTarget;
        }}
        placeholder={placeholder}
        readOnly={isEntryDisabled}
        ref={mergedRef}
        role="combobox"
        style={style}
        tabIndex={isReadOnly ? -1 : tabIndex}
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
        // The anchor only positions the list; its buttons are not triggers.
        isEnabled={false}
        isOpen={isOpen}
        label="Search results"
        onOpenChange={setOpen}
      />
    </>
  );
}

BaseAutocompleteInput.displayName = 'BaseAutocompleteInput';
