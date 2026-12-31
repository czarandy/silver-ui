'use client';

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import type {SearchableItem, SearchSource} from 'components/AutocompleteInput';
import {BaseAutocompleteInput} from 'components/AutocompleteInput/BaseAutocompleteInput';
import type {SearchResultsContext} from 'components/AutocompleteInput/useSearchSourceResults';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputSize,
  type InputStatus,
} from 'components/Field';
import {inputRecipe, inputStyles} from 'components/Field/inputStyles';
import {getDescribedBy, getStatusMessageID} from 'components/Field/inputUtils';
import {InputEndContent} from 'components/Field/internal/InputEndContent';
import {useFieldset} from 'components/Fieldset';
import {Icon, type IconComponent} from 'components/Icon';
import {useInputGroup} from 'components/InputGroup';
import {OverflowList} from 'components/OverflowList';
import {Tag} from 'components/Tag';
import {tagsInputRecipe} from 'components/TagsInput/TagsInput.recipe';
import useAnnounce from 'hooks/useAnnounce';
import useMergeRefs from 'hooks/useMergeRefs';
import {useResolvedSize} from 'internal/SizeContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {
  blurReadOnlyInteraction,
  preventReadOnlyInteraction,
} from 'internal/readOnlyInteraction';
import useLatest from 'internal/useLatest';
import {useLayer} from 'internal/useLayer';
import {cx} from 'utils/cx';

const isAlwaysRemovable = () => true;

export type TagsInputChange<T extends SearchableItem> =
  | {item: T; type: 'add'}
  | {item: T; type: 'create'}
  | {item: T; type: 'remove'}
  | {items: T[]; type: 'remove-all'};

export interface TagsInputTagState {
  isDisabled: boolean;
  isReadOnly: boolean;
}

export type TagsInputOverflowBehavior =
  'none' | 'unfocusedInline' | 'unfocusedLayer';

export interface TagsInputHandle {
  /**
   * Blur the input.
   */
  blur(): void;
  /**
   * Focus the input.
   */
  focus(): void;
}

/**
 * Props that gate free-text tag creation.
 *
 * Selecting the "Create …" suggestion mints a new item from the typed text via
 * `createItem`. `createItem` can return `null` to decline the typed text, for
 * example when it is too long: the suggestion is then left out of the menu, so
 * it cannot be selected and the text stays in the input. The default builder
 * produces `{id, label}` (both set to the trimmed text):
 *
 * - When that shape satisfies `T` (e.g. the default `SearchableItem`),
 *   `createItem` is optional and `hasCreate` is a plain boolean toggle.
 * - When `T` has additional required fields the default builder cannot supply,
 *   creation requires an explicit `createItem`, so enabling it is expressed as
 *   `hasCreate` + `createItem` together (and may be omitted entirely).
 */
export type TagsInputCreateProps<T extends SearchableItem> = {
  id: string;
  label: string;
} extends T
  ? {
      /**
       * Whether users can create a tag from free text. "Create …" is not
       * offered for text that would duplicate a listed or selected tag.
       * @default false
       */
      hasCreate?: boolean;
      /**
       * Builds the committed item from the typed text, trimmed. Optional for
       * this item type because the default builder — `rawValue => ({id:
       * rawValue, label: rawValue})` — already produces a valid item. Return
       * `null` to decline the text: no "Create …" suggestion is offered for it
       * and the typed text stays in the input. Called while rendering, so keep
       * it pure.
       */
      createItem?: (rawValue: string) => T | null;
    }
  : | {
        /**
         * Whether users can create a tag from free text.
         * @default false
         */
        hasCreate?: false;
        createItem?: never;
      }
    | {
        /**
         * Whether users can create a tag from free text. "Create …" is not
         * offered for text that would duplicate a listed or selected tag.
         */
        hasCreate: true;
        /**
         * Builds the committed item from the typed text, trimmed. Required for
         * this item type because it has fields the default `{id, label}`
         * builder cannot supply. Return `null` to decline the text: no
         * "Create …" suggestion is offered for it and the typed text stays in
         * the input. Called while rendering, so keep it pure.
         */
        createItem: (rawValue: string) => T | null;
      };

export type TagsInputProps<T extends SearchableItem = SearchableItem> = {
  /**
   * Custom data attributes applied to the input wrapper.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Additional CSS class names applied to the input wrapper.
   */
  className?: string;
  /**
   * Test ID applied to the input wrapper.
   */
  'data-testid'?: string;
  /**
   * Builds a tag from text still typed when focus leaves the tags-input, so
   * an entry the user forgot to commit is not silently dropped. Return `null`
   * to leave the text in place, for example when it is not a valid entry.
   * When an item is returned it is added (unless already selected) and the
   * typed text is cleared. Independent of `hasCreate`.
   */
  createItemOnBlur?: (rawValue: string) => T | null;
  /**
   * Supporting text rendered below the label.
   */
  description?: ReactNode;
  /**
   * Empty state text.
   * @default 'No results found'
   */
  emptySearchResultsText?: string;
  /**
   * Content rendered at the end of the input row.
   */
  endContent?: ReactNode;
  /**
   * Whether the user can remove a tag. By default every tag can be removed. The
   * others have no remove button, Clear keeps them, and Backspace does nothing
   * when one is last. With `renderTag`, leave the button out yourself.
   */
  getIsItemRemovable?: (item: T) => boolean;
  /**
   * HTML name attribute for native form submission. Each selected item ID is
   * submitted as a separate entry.
   */
  htmlName?: string;
  /**
   * Imperative focus/blur handle.
   */
  handleRef?: Ref<TagsInputHandle>;
  /**
   * Whether to focus the input on mount.
   * @default false
   */
  hasAutoFocus?: boolean;
  /**
   * Whether to show a clear button that removes all removable tags.
   * @default false
   */
  hasClear?: boolean;
  /**
   * Whether focusing an empty input opens the menu with the search source's
   * results for an empty query, such as recent selections.
   * @default false
   */
  hasEntriesOnFocus?: boolean;
  /**
   * Whether the input is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Whether the input is read-only. Prevents typing and hides the clear
   * button without applying disabled opacity.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Field label.
   */
  label: string;
  /**
   * Content shown at the end of the label row, such as a link. It renders
   * outside the label, so it does not focus the control or change its
   * accessible name. It stays visible when `isLabelHidden` is true.
   */
  labelEnd?: ReactNode;
  /**
   * Icon shown before the label.
   */
  labelIcon?: IconComponent;
  /**
   * Help shown from an info button after the label (see `InfoTip`).
   */
  labelTooltip?: ReactNode;
  /**
   * Maximum number of selected tags. Once reached, no more can be added, but
   * the input can still be focused and tags can still be removed.
   */
  maxEntries?: number;
  /**
   * Maximum number of menu items.
   * @default 10
   */
  maxMenuItems?: number;
  /**
   * Called when focus leaves the tags-input.
   */
  onBlur?: (event: FocusEvent<HTMLDivElement>) => void;
  /**
   * Called when selected tags change.
   */
  onChange: (items: T[], change: TagsInputChange<T>) => void;
  /**
   * Called when focus enters the tags-input.
   */
  onFocus?: (event: FocusEvent<HTMLDivElement>) => void;
  /**
   * Called when the query changes.
   */
  onQueryChange?: (query: string) => void;
  /**
   * Placeholder text.
   */
  placeholder?: string;
  /**
   * Ref forwarded to the field root.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Custom result renderer.
   */
  renderItem?: (item: T) => ReactNode;
  /**
   * Custom tag renderer.
   */
  renderTag?: (
    item: T,
    onRemove: () => void,
    state: TagsInputTagState,
  ) => ReactNode;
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
   * Icon shown before the input.
   */
  startIcon?: IconComponent;
  /**
   * Validation status displayed below the tags-input.
   */
  status?: InputStatus;
  /**
   * Inline styles applied to the input wrapper.
   */
  style?: CSSProperties;
  /**
   * Controls how tags overflow when the container is too narrow.
   * - `'none'`: Tags wrap to multiple lines (default).
   * - `'unfocusedInline'`: Single line with "+ N more" when unfocused; expands inline on focus.
   * - `'unfocusedLayer'`: Single line with "+ N more" when unfocused; expands as overlay on focus.
   * @default 'none'
   */
  tagOverflowBehavior?: TagsInputOverflowBehavior;
  /**
   * Selected items.
   */
  value: T[];
} & FieldNecessity &
  TagsInputCreateProps<T>;

const CREATABLE_ID_PREFIX = '__silver_create__';

function isCreatableItem<T extends SearchableItem>(item: T): boolean {
  return item.id.startsWith(CREATABLE_ID_PREFIX);
}

/**
 * Multi-select combobox that renders selected values as removable tags.
 */
export function TagsInput<T extends SearchableItem>({
  className,
  'data-testid': dataTestId,
  description,
  emptySearchResultsText,
  endContent,
  createItem,
  createItemOnBlur,
  getIsItemRemovable = isAlwaysRemovable,
  hasAutoFocus = false,
  hasClear = false,
  hasCreate = false,
  hasEntriesOnFocus = false,
  handleRef,
  htmlName,
  isDisabled: isDisabledFromProps = false,
  isLabelHidden = false,
  isReadOnly: isReadOnlyFromProps = false,
  isOptional,
  isRequired,
  label,
  labelEnd,
  labelIcon,
  labelTooltip,
  maxEntries,
  maxMenuItems,
  onBlur,
  onChange,
  onFocus,
  onQueryChange,
  placeholder,
  ref,
  renderItem,
  renderTag,
  searchSource,
  size: sizeProp,
  startIcon,
  status,
  style,
  tagOverflowBehavior = 'none',
  value,
  ...dataAttributes
}: TagsInputProps<T>): React.JSX.Element {
  const inputGroup = useInputGroup();
  const fieldset = useFieldset();
  const isDisabled =
    isDisabledFromProps ||
    inputGroup?.isDisabled === true ||
    fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled &&
    (isReadOnlyFromProps ||
      inputGroup?.isReadOnly === true ||
      fieldset?.isReadOnly === true);
  const size = useResolvedSize(inputGroup?.size, sizeProp);
  const statusType = status?.type ?? inputGroup?.statusType;

  const inputId = useId();
  const descriptionID = isNonEmptyReactNode(description)
    ? `${inputId}-description`
    : undefined;
  const statusMessageID = getStatusMessageID(inputId, status);
  const describedBy = getDescribedBy(descriptionID, statusMessageID);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const placeholderRef = useRef<HTMLDivElement>(null);
  // Whether the click that completes a press on the wrapper focuses the input.
  const isPressFocusPendingRef = useRef(false);
  const [isFocusedWithin, setIsFocusedWithin] = useState(false);
  const {announce, announcer} = useAnnounce();
  const [queryValue, setQueryValue] = useState('');
  const isLayerMode = tagOverflowBehavior === 'unfocusedLayer';
  // Never lazy: in `unfocusedLayer` mode the layer contains the real input —
  // the element outside the layer is only a collapsed placeholder — and
  // `focusInput` focuses it as soon as the layer is shown, so it must already
  // be mounted.
  const layer = useLayer({isLazy: false});
  const layerContentRef = useRef<HTMLDivElement>(null);
  const valueRef = useLatest(value);
  const selectedIDsRef = useLatest(new Set(value.map(item => item.id)));
  const isAtMax = maxEntries != null && value.length >= maxEntries;
  const isAtMaxRef = useLatest(isAtMax);
  const isTruncated =
    !isFocusedWithin && tagOverflowBehavior !== 'none' && value.length > 0;
  const classes = tagsInputRecipe({
    size,
    hasTags: value.length > 0,
    isTruncated,
    hasFixedHeight: isTruncated,
    isInputHidden: isAtMax || isTruncated,
  });
  // Collapsed single-line placeholder shown behind the layer popover: always
  // fixed-height, never hides the input.
  const placeholderClasses = tagsInputRecipe({
    size,
    isTruncated,
    hasFixedHeight: true,
  });

  const isFocusInTagsInput = useCallback(
    (target: EventTarget | null): boolean => {
      if (!(target instanceof Node)) {
        return false;
      }
      if (wrapperRef.current?.contains(target)) {
        return true;
      }
      if (layerContentRef.current?.contains(target)) {
        return true;
      }
      const popoverElement = document.getElementById(layer.id);
      return popoverElement?.contains(target) ?? false;
    },
    [layer.id],
  );

  const createItemRef = useLatest(createItem);
  // `createItem` is guaranteed present for item types that need it (see
  // TagsInputCreateProps); the default builder is only reached when `{id,
  // label}` is a valid `T`, so the assertion is sound.
  const buildCreatedItem = useCallback(
    (rawValue: string): T | null =>
      createItemRef.current == null
        ? // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
          ({id: rawValue, label: rawValue} as T)
        : createItemRef.current(rawValue),
    [],
  );

  const isDuplicate = useCallback(
    (item: T): boolean =>
      valueRef.current.some(
        selected =>
          selected.id === item.id ||
          selected.label.toLowerCase() === item.label.toLowerCase(),
      ),
    [],
  );

  // The "Create …" suggestion for the typed text, unless creation is off, the
  // text is blank or declined, or it would duplicate a listed or selected item.
  const getCreateSuggestions = useCallback(
    (searchQuery: string, results: T[]): T[] => {
      const text = searchQuery.trim();
      if (!hasCreate || text === '' || isAtMaxRef.current) {
        return [];
      }
      const existing = [...valueRef.current, ...results].some(
        item => item.label.toLowerCase() === text.toLowerCase(),
      );
      if (existing) {
        return [];
      }
      const createdItem = buildCreatedItem(text);
      if (createdItem == null || isDuplicate(createdItem)) {
        return [];
      }
      return [
        // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
        {
          id: `${CREATABLE_ID_PREFIX}${text}`,
          label: `Create "${text}"`,
          auxiliaryData: {value: text},
        } as T,
      ];
    },
    [buildCreatedItem, hasCreate, isDuplicate],
  );

  // Runs on every render: leaves selected tags out of the results and, once the
  // query is fully answered, offers to create a tag from it.
  const transformResults = useCallback(
    (items: T[], context: SearchResultsContext): T[] => {
      const remaining = items.filter(
        item => !selectedIDsRef.current.has(item.id),
      );
      if (context.isLoading || context.isPartial || context.hasError) {
        return remaining;
      }
      return [...getCreateSuggestions(context.query, remaining), ...remaining];
    },
    [getCreateSuggestions],
  );

  const focusInput = useCallback(() => {
    if (isDisabled || isReadOnly) {
      return;
    }
    // The input is in the layer, so it can't take focus until shown.
    if (isLayerMode) {
      layer.show();
    }
    inputRef.current?.focus();
  }, [isDisabled, isLayerMode, isReadOnly, layer]);

  useImperativeHandle(
    handleRef,
    () => ({
      blur: () => {
        isPressFocusPendingRef.current = false;
        inputRef.current?.blur();
      },
      focus: focusInput,
    }),
    [focusInput],
  );

  const onChangeRef = useLatest(onChange);

  const removeItem = useCallback(
    (item: T) => {
      if (isDisabled || isReadOnly || !getIsItemRemovable(item)) {
        return;
      }
      onChangeRef.current(
        valueRef.current.filter(selectedItem => selectedItem.id !== item.id),
        {item, type: 'remove'},
      );
      announce(`Removed ${item.label}`);
    },
    [announce, getIsItemRemovable, isDisabled, isReadOnly],
  );

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const comingFromOutside = !isFocusInTagsInput(event.relatedTarget);
      setIsFocusedWithin(true);
      if (comingFromOutside) {
        onFocus?.(event);
      }
    },
    [isFocusInTagsInput, onFocus],
  );

  const addItem = useCallback(
    (item: T, type: 'add' | 'create') => {
      const nextValue = [...valueRef.current, item];
      onChangeRef.current(nextValue, {item, type});
      announce(
        maxEntries != null && nextValue.length >= maxEntries
          ? `Added ${item.label}. Limit of ${maxEntries} reached.`
          : `Added ${item.label}`,
      );
    },
    [announce, maxEntries],
  );

  const queryValueRef = useLatest(queryValue);
  const createItemOnBlurRef = useLatest(createItemOnBlur);
  const onQueryChangeRef = useLatest(onQueryChange);

  const commitTypedText = useCallback(() => {
    const rawValue = queryValueRef.current.trim();
    if (rawValue === '' || isAtMaxRef.current) {
      return;
    }
    const createdItem = createItemOnBlurRef.current?.(rawValue);
    if (createdItem == null) {
      return;
    }
    setQueryValue('');
    onQueryChangeRef.current?.('');
    if (isDuplicate(createdItem)) {
      return;
    }
    addItem(createdItem, 'create');
  }, [addItem, isDuplicate]);

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (!isFocusInTagsInput(event.relatedTarget)) {
        setIsFocusedWithin(false);
        if (isLayerMode) {
          layer.hide();
        }
        commitTypedText();
        onBlur?.(event);
      }
    },
    [commitTypedText, isFocusInTagsInput, isLayerMode, layer, onBlur],
  );

  const handleWrapperPointerDown = useCallback(
    (pointerEvent: PointerEvent<HTMLDivElement>) => {
      if (isDisabled || isReadOnly) {
        return;
      }
      const pressedElement = pointerEvent.currentTarget;
      isPressFocusPendingRef.current = true;
      document.addEventListener(
        'click',
        event => {
          // Focus the input only when the click that completes this press lands
          // inside the TagsInput. A press on a tag may open a popover anchored to
          // it (e.g. SearchFilterInput's edit popover); since the tag's own click
          // can stop propagation, this listener instead fires on the next click
          // — which might be a control in that popover. Focusing the input then
          // would steal focus back and briefly re-open the input's surface.
          if (
            isPressFocusPendingRef.current &&
            event.target instanceof Node &&
            pressedElement.contains(event.target)
          ) {
            requestAnimationFrame(focusInput);
          }
        },
        {once: true},
      );
    },
    [focusInput, isDisabled, isReadOnly],
  );

  useEffect(() => {
    if (!isReadOnly) {
      return;
    }
    layer.hide();
    inputRef.current?.blur();
    const animationFrame = requestAnimationFrame(() => {
      setIsFocusedWithin(false);
      setQueryValue('');
    });
    return () => cancelAnimationFrame(animationFrame);
  }, [isReadOnly, layer]);

  // The input can't take focus while its layer is closed, so focus the
  // placeholder instead. Unlike `focusInput`, this leaves the layer closed when
  // the field is hidden, such as in a dialog that is about to open.
  useEffect(() => {
    if (hasAutoFocus) {
      placeholderRef.current?.focus();
    }
    // eslint-disable-next-line silver-ui/exhaustive-deps -- only on mount
  }, []);

  const necessity = getNecessity(isOptional, isRequired);

  const tokens = value.map(item => (
    <span className={classes.tag} key={item.id}>
      {renderTag == null ? (
        <Tag
          isDisabled={isDisabled}
          label={item.label}
          onRemove={
            isReadOnly || !getIsItemRemovable(item)
              ? undefined
              : () => removeItem(item)
          }
          size={size}
        />
      ) : (
        renderTag(item, () => removeItem(item), {isDisabled, isReadOnly})
      )}
    </span>
  ));

  const truncatedTokens = (
    <OverflowList
      behavior="observeParent"
      // Focusing a collapsed tag expands the field, which replaces the tag, so a
      // toolbar moves focus to the field instead.
      data-silver-toolbar-skip
      gap={1}
      // Focusing a tag expands the field, which replaces the tag.
      onFocus={focusInput}
      // Focusing the pressed tag would expand the field, which replaces the tag
      // before its click. The click expands the field instead.
      onMouseDown={event => event.preventDefault()}
      overflowRenderer={overflowItems => (
        <span className={classes.overflowText}>
          +{overflowItems.length} more
        </span>
      )}>
      {tokens}
    </OverflowList>
  );

  // In layer mode the in-flow element is the collapsed placeholder, so that is
  // the group's item and owns className/style; wrapperContent then lives inside
  // the layer popover. Outside layer mode wrapperContent is itself the item.
  const isWrapperGroupItem = inputGroup != null && !isLayerMode;

  const mergedWrapperRef = useMergeRefs(ref, wrapperRef);
  const wrapperContent = (
    /* eslint-disable-next-line jsx-a11y-x/no-noninteractive-element-interactions -- pointerdown delegates to inner input for focus convenience */
    <div
      {...dataAttributes}
      aria-label={label}
      className={cx(
        inputRecipe({
          size,
          status: statusType,
          isDisabled,
          isReadOnly,
        }),
        classes.wrapper,
        isWrapperGroupItem ? className : undefined,
      )}
      data-testid={dataTestId}
      onBlur={handleBlur}
      onClickCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      onFocus={handleFocus}
      onFocusCapture={isReadOnly ? blurReadOnlyInteraction : undefined}
      onKeyDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      onPointerDown={handleWrapperPointerDown}
      onPointerDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      ref={isWrapperGroupItem ? mergedWrapperRef : wrapperRef}
      role="group"
      style={isWrapperGroupItem ? style : undefined}>
      {startIcon != null ? (
        <span className={inputStyles.iconSlot}>
          <Icon color="secondary" icon={startIcon} size="sm" />
        </span>
      ) : null}
      {isTruncated ? truncatedTokens : tokens}
      <BaseAutocompleteInput
        anchorRef={wrapperRef}
        ariaDescribedBy={describedBy}
        ariaLabel={inputGroup != null ? label : undefined}
        className={classes.input}
        emptySearchResultsText={emptySearchResultsText}
        hasAutoFocus={hasAutoFocus}
        hasEntriesOnFocus={hasEntriesOnFocus}
        hasReopenOnSelect={hasEntriesOnFocus}
        inputId={inputId}
        isDisabled={isDisabled}
        isEntryDisabled={isAtMax}
        isReadOnly={isReadOnly}
        maxMenuItems={maxMenuItems}
        onChange={item => {
          if (item == null) {
            return;
          }
          if (isCreatableItem(item)) {
            const rawValue =
              typeof item.auxiliaryData === 'object' &&
              item.auxiliaryData != null &&
              'value' in item.auxiliaryData
                ? String(item.auxiliaryData.value)
                : item.label;
            const createdItem = buildCreatedItem(rawValue);
            // No suggestion is offered for declined text or a selected item, so
            // this only guards a `createItem` that changed its answer since.
            if (createdItem == null || isDuplicate(createdItem)) {
              return;
            }
            addItem(createdItem, 'create');
            return;
          }
          addItem(item, 'add');
        }}
        // Clicking the label clicks the input too, even in a closed layer.
        onClick={isLayerMode ? focusInput : undefined}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          if (
            event.key === 'Backspace' &&
            (isAtMax || event.currentTarget.value === '') &&
            valueRef.current.length > 0
          ) {
            // At `maxEntries` the input can still hold unsent text. Removing the
            // tag makes it editable before the browser would delete from it.
            event.preventDefault();
            const item = valueRef.current[valueRef.current.length - 1];
            removeItem(item);
          }
        }}
        onQueryChange={nextQuery => {
          setQueryValue(nextQuery);
          onQueryChange?.(nextQuery);
        }}
        placeholder={value.length === 0 ? placeholder : undefined}
        query={queryValue}
        ref={inputRef}
        renderItem={renderItem}
        searchSource={searchSource}
        size={size}
        transformResults={transformResults}
        value={null}
      />
      <span className={classes.endContent}>
        <InputEndContent
          clear={
            hasClear && !isDisabled && !isReadOnly
              ? {
                  label,
                  isVisible: value.some(getIsItemRemovable),
                  onClick: event => {
                    event.stopPropagation();
                    onChangeRef.current(
                      value.filter(item => !getIsItemRemovable(item)),
                      {
                        items: value.filter(getIsItemRemovable),
                        type: 'remove-all',
                      },
                    );
                    announce('Cleared tags');
                    // At `maxEntries` the menu can't open until the cleared value
                    // renders.
                    requestAnimationFrame(() => inputRef.current?.focus());
                  },
                }
              : undefined
          }
          endContent={endContent}
          status={status}
        />
      </span>
      {announcer}
    </div>
  );

  const popoverOverrideStyle: CSSProperties = {
    positionArea: undefined,
    positionTryFallbacks: undefined,
    top: 'anchor(top)',
    left: 'anchor(start)',
  };

  const mergedPlaceholderRef = useMergeRefs(
    inputGroup != null ? ref : undefined,
    placeholderRef,
    layer.ref,
  );
  const inputContent = isLayerMode ? (
    <>
      {/* eslint-disable-next-line jsx-a11y-x/no-noninteractive-element-interactions -- focus and presses are passed on to the input in the layer */}
      <div
        aria-label={label}
        className={cx(
          inputRecipe({
            size,
            status: statusType,
            isDisabled,
            isReadOnly,
          }),
          placeholderClasses.wrapper,
          inputGroup != null ? className : undefined,
        )}
        data-autofocus={(hasAutoFocus && !isReadOnly) || undefined}
        // The expanded field covers the placeholder.
        inert={isFocusedWithin}
        onClickCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
        // Tabbing to the placeholder, or to a tag in it, expands the field.
        onFocus={focusInput}
        onFocusCapture={isReadOnly ? blurReadOnlyInteraction : undefined}
        onKeyDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
        // A press expands the field on click, not already on focus.
        onMouseDown={event => event.preventDefault()}
        onPointerDown={handleWrapperPointerDown}
        onPointerDownCapture={
          isReadOnly ? preventReadOnlyInteraction : undefined
        }
        ref={mergedPlaceholderRef}
        role="group"
        style={inputGroup != null ? style : undefined}
        tabIndex={isDisabled || isReadOnly ? undefined : 0}>
        {isTruncated ? (
          <>
            {startIcon != null ? (
              <span className={inputStyles.iconSlot}>
                <Icon color="secondary" icon={startIcon} size="sm" />
              </span>
            ) : null}
            {truncatedTokens}
          </>
        ) : null}
        <span className={classes.endContent}>
          <InputEndContent status={status} />
        </span>
      </div>
      {layer.render(
        <div
          data-testid={dataTestId == null ? undefined : `${dataTestId}-layer`}
          ref={layerContentRef}>
          {wrapperContent}
        </div>,
        {
          alignment: 'start',
          className: classes.layerPopover,
          placement: 'below',
          style: popoverOverrideStyle,
        },
      )}
    </>
  ) : (
    wrapperContent
  );

  if (inputGroup != null) {
    return inputContent;
  }

  return (
    <Field
      className={className}
      description={description}
      descriptionID={descriptionID}
      inputId={inputId}
      isDisabled={isDisabled}
      isLabelHidden={isLabelHidden}
      isReadOnly={isReadOnly}
      {...necessity}
      label={label}
      labelEnd={labelEnd}
      labelIcon={labelIcon}
      labelTooltip={labelTooltip}
      ref={ref}
      status={
        status == null ? undefined : {...status, messageID: statusMessageID}
      }
      style={style}>
      {htmlName == null
        ? null
        : value.map(item => (
            <input
              disabled={isDisabled}
              key={item.id}
              name={htmlName}
              type="hidden"
              value={item.id}
            />
          ))}
      {inputContent}
    </Field>
  );
}

TagsInput.displayName = 'TagsInput';
