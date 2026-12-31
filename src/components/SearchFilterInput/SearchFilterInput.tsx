'use client';

import {Search} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {AutocompleteInputItem} from 'components/AutocompleteInput';
import type {InputStatus} from 'components/Field';
import type {IconComponent} from 'components/Icon';
import {Popover} from 'components/Popover';
import {SearchFilterInputEditPopover} from 'components/SearchFilterInput/SearchFilterInputEditPopover';
import {SearchFilterInputTag} from 'components/SearchFilterInput/SearchFilterInputTag';
import {
  formatFilterValue,
  getValueMaxLength,
} from 'components/SearchFilterInput/formatFilterValue';
import {useInternalSearchFilterInputConfig} from 'components/SearchFilterInput/internalConfig';
import type {
  PartialFilter,
  SearchFilterInputChangeType,
  SearchFilterInputComponents,
  SearchFilterInputConfig,
  SearchFilterInputFilter,
  SearchFilterInputHandle,
  SearchFilterInputItem,
} from 'components/SearchFilterInput/types';
import {useSearchFilterInputSource} from 'components/SearchFilterInput/useSearchFilterInputSource';
import {Tag} from 'components/Tag';
import {
  TagsInput,
  type TagsInputChange,
  type TagsInputHandle,
  type TagsInputOverflowBehavior,
} from 'components/TagsInput';
import {Text} from 'components/Text';
import useAnnounce from 'hooks/useAnnounce';
import type {ComponentSize} from 'internal/SizeContext';
import {useResolvedSize} from 'internal/SizeContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {css} from 'styled-system/css';

export type SearchFilterInputSize = ComponentSize;

export interface SearchFilterInputProps {
  /**
   * Custom data attributes applied to the input wrapper.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Additional CSS class names applied to the input wrapper.
   */
  className?: string;
  /**
   * Per-value-type component overrides.
   */
  components?: SearchFilterInputComponents;
  /**
   * SearchFilterInput field/operator configuration.
   */
  config: SearchFilterInputConfig;
  /**
   * Test ID applied to the input wrapper.
   */
  'data-testid'?: string;
  /**
   * Content displayed at the end of the input row.
   */
  endContent?: ReactNode;
  /**
   * Current filters.
   */
  filters: ReadonlyArray<SearchFilterInputFilter>;
  /**
   * Imperative focus/blur handle.
   */
  handleRef?: Ref<SearchFilterInputHandle>;
  /**
   * Whether to focus the input on mount.
   * @default false
   */
  hasAutoFocus?: boolean;
  /**
   * Whether to show a clear button. It keeps read-only filters, and is hidden
   * when there is nothing else to clear.
   * @default true
   */
  hasClear?: boolean;
  /**
   * Whether the input is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether to visually hide the label.
   * @default true
   */
  isLabelHidden?: boolean;
  /**
   * Whether filters are read-only.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Accessible label.
   * @default 'Search'
   */
  label?: string;
  /**
   * Maximum number of items shown in the operator dropdown menu.
   * When set, only the first N operators are displayed.
   */
  maxOperatorMenuItems?: number;
  /**
   * Maximum displayed tag value length.
   * @default 40
   */
  maxTagLength?: number;
  /**
   * Called when focus leaves the control.
   */
  onBlur?: (event: FocusEvent<HTMLDivElement>) => void;
  /**
   * Called when filters change. `index` is the affected filter's position, or
   * -1 for `'clear'`.
   */
  onChange: (
    filters: ReadonlyArray<SearchFilterInputFilter>,
    changeType: SearchFilterInputChangeType,
    index: number,
  ) => void;
  /**
   * Called when focus enters the control.
   */
  onFocus?: (event: FocusEvent<HTMLDivElement>) => void;
  /**
   * Placeholder text.
   * @default 'Search...'
   */
  placeholder?: string;
  /**
   * Save button label in the edit popover.
   * @default 'Apply'
   */
  popoverSaveButtonLabel?: string;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Result count displayed at end of row. Changes to it are announced to
   * screen readers.
   */
  resultCount?: number | string;
  /**
   * Visual size.
   * @default 'md'
   */
  size?: SearchFilterInputSize;
  /**
   * Icon shown before the input.
   */
  startIcon?: IconComponent;
  /**
   * Validation status displayed below the input.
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
   * Timezone ID for date formatting.
   */
  timezoneID?: string;
}

type PopoverState =
  | {type: 'idle'}
  | {partialFilter: PartialFilter; type: 'adding'}
  | {filterIndex: number; partialFilter: PartialFilter; type: 'editing'};

const styles = {
  root: css({
    w: 'full',
  }),
  popover: css({
    minW: '400px',
  }),
  resultCount: css({
    whiteSpace: 'nowrap',
  }),
} as const;

/**
 * Structured search control where each tag represents a field/operator/value filter.
 */
export function SearchFilterInput({
  className,
  components,
  config: configFromProps,
  'data-testid': dataTestId,
  endContent,
  filters,
  handleRef,
  hasAutoFocus = false,
  hasClear = true,
  isDisabled = false,
  isLabelHidden = true,
  isReadOnly = false,
  label = 'Search',
  maxOperatorMenuItems,
  maxTagLength = 40,
  onBlur,
  onChange,
  onFocus,
  placeholder = 'Search...',
  popoverSaveButtonLabel = 'Apply',
  ref,
  resultCount,
  size: sizeProp,
  startIcon,
  status,
  style,
  tagOverflowBehavior,
  timezoneID,
  ...dataAttributes
}: SearchFilterInputProps): React.JSX.Element {
  const size = useResolvedSize(sizeProp);
  const config = useInternalSearchFilterInputConfig(configFromProps);
  const searchSource = useSearchFilterInputSource(config);
  const tagsInputRef = useRef<TagsInputHandle>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const wasInputFocusedRef = useRef(false);
  const [popoverState, setPopoverState] = useState<PopoverState>({
    type: 'idle',
  });

  useImperativeHandle(handleRef, () => ({
    blurInput: () => tagsInputRef.current?.blur(),
    focusInput: () => tagsInputRef.current?.focus(),
  }));

  const tagsInputValue = useMemo<SearchFilterInputItem[]>(
    () =>
      filters.map((filter, index) => {
        const field = config.getField(filter.field);
        const operator = config.getOperator(filter.field, filter.operator);
        const operatorLabel = operator?.label ? ` ${operator.label}` : '';
        const value =
          operator == null
            ? ''
            : formatFilterValue(
                operator.value,
                filter.value,
                getValueMaxLength(
                  maxTagLength,
                  field?.label ?? '',
                  operator.label,
                ),
                timezoneID,
              );
        return {
          auxiliaryData: {
            fieldKey: filter.field,
            filterIndex: index,
            filterValue: filter.value,
            operatorKey: filter.operator,
          },
          id: `filter-${index}-${filter.field}-${filter.operator}`,
          label: value
            ? `${field?.label ?? filter.field}${operatorLabel} ${value}`
            : `${field?.label ?? filter.field}${operatorLabel}`,
        };
      }),
    [config, filters, maxTagLength, timezoneID],
  );

  const openEditor = useCallback(
    (state: Exclude<PopoverState, {type: 'idle'}>) => {
      // Remember whether the text input was the interaction surface before
      // opening the editor, so cancel/escape can restore focus only when it
      // makes sense. Adding always originates from typing in the input; for
      // editing (a tag click) fall back to the actual focus state.
      const active = document.activeElement;
      const isInputFocused =
        active?.tagName === 'INPUT' &&
        rootRef.current?.contains(active) === true;
      wasInputFocusedRef.current = state.type === 'adding' || isInputFocused;
      tagsInputRef.current?.blur();
      setPopoverState(state);
    },
    [],
  );

  const handleCancel = useCallback(() => {
    setPopoverState({type: 'idle'});
    if (wasInputFocusedRef.current) {
      // The input was the interaction surface before opening — return focus to
      // it so the user can keep typing.
      requestAnimationFrame(() => tagsInputRef.current?.focus());
    }
  }, []);

  const handleTagsInputChange = useCallback(
    (
      _items: SearchFilterInputItem[],
      change: TagsInputChange<SearchFilterInputItem>,
    ) => {
      if (change.type === 'remove') {
        const index = change.item.auxiliaryData?.filterIndex;
        if (index != null) {
          // An open editor's filter may be gone or at a new index.
          setPopoverState({type: 'idle'});
          onChange(
            filters.filter((_, i) => i !== index),
            'remove',
            index,
          );
        }
        return;
      }

      if (change.type === 'remove-all') {
        setPopoverState({type: 'idle'});
        onChange(
          filters.filter(filter => filter.isReadOnly === true),
          'clear',
          -1,
        );
        return;
      }

      if (change.type !== 'add') {
        return;
      }

      const auxiliaryData = change.item.auxiliaryData;
      if (auxiliaryData == null) {
        return;
      }
      const operator =
        auxiliaryData.operatorKey == null
          ? config.getDefaultOperator(auxiliaryData.fieldKey)
          : config.getOperator(
              auxiliaryData.fieldKey,
              auxiliaryData.operatorKey,
            );
      if (operator == null) {
        return;
      }
      if (auxiliaryData.filterValue != null) {
        const nextFilter: SearchFilterInputFilter = {
          field: auxiliaryData.fieldKey,
          operator: operator.key,
          value: auxiliaryData.filterValue,
        };
        onChange([...filters, nextFilter], 'add', filters.length);
        return;
      }
      if (operator.value.type === 'empty') {
        const nextFilter: SearchFilterInputFilter = {
          field: auxiliaryData.fieldKey,
          operator: operator.key,
          value: {type: 'empty'},
        };
        onChange([...filters, nextFilter], 'add', filters.length);
        return;
      }
      openEditor({
        partialFilter: {
          field: auxiliaryData.fieldKey,
          operator: operator.key,
          value: undefined,
        },
        type: 'adding',
      });
    },
    [config, filters, onChange, openEditor],
  );

  const handleTagClick = (index: number) => {
    if (isReadOnly || isDisabled) {
      return;
    }
    const filter = filters[index];
    if (filter.isReadOnly === true) {
      return;
    }
    openEditor({
      filterIndex: index,
      partialFilter: {
        field: filter.field,
        operator: filter.operator,
        value: filter.value,
      },
      type: 'editing',
    });
  };

  const getIsItemRemovable = (item: SearchFilterInputItem) => {
    const index = item.auxiliaryData?.filterIndex;
    return index == null || filters[index].isReadOnly !== true;
  };

  const renderTag = (item: SearchFilterInputItem, onRemove: () => void) => {
    const auxiliaryData = item.auxiliaryData;
    const filterIndex = auxiliaryData?.filterIndex ?? -1;
    const filter = filterIndex >= 0 ? filters[filterIndex] : undefined;
    const field =
      auxiliaryData == null
        ? undefined
        : config.getField(auxiliaryData.fieldKey);
    const operator =
      auxiliaryData?.operatorKey == null
        ? undefined
        : config.getOperator(auxiliaryData.fieldKey, auxiliaryData.operatorKey);
    const canInteract =
      !isReadOnly && !isDisabled && filter?.isReadOnly !== true;

    if (filter != null && field != null && operator != null) {
      const TagComponent =
        components?.[operator.value.type]?.Tag ?? SearchFilterInputTag;
      return (
        <TagComponent
          config={configFromProps}
          field={field}
          filter={filter}
          isDisabled={isDisabled}
          maxLength={maxTagLength}
          onClick={canInteract ? () => handleTagClick(filterIndex) : undefined}
          onRemove={canInteract ? onRemove : undefined}
          operator={operator}
          size={size}
          timezoneID={timezoneID}
        />
      );
    }

    return (
      <Tag
        isDisabled={isDisabled}
        label={`${field?.label ?? ''} ${operator?.label ?? ''}`.trim()}
        onClick={
          canInteract
            ? event => {
                event.stopPropagation();
                handleTagClick(filterIndex);
              }
            : undefined
        }
        onRemove={canInteract ? onRemove : undefined}
        size={size}
      />
    );
  };

  const renderItem = (item: SearchFilterInputItem) => {
    const field =
      item.auxiliaryData == null
        ? undefined
        : config.getField(item.auxiliaryData.fieldKey);
    return (
      <AutocompleteInputItem
        description={field?.description}
        icon={field?.icon ?? Search}
        item={item}
      />
    );
  };

  const handleSave = (savedFilter: SearchFilterInputFilter | null) => {
    if (popoverState.type === 'adding') {
      if (savedFilter != null) {
        onChange([...filters, savedFilter], 'add', filters.length);
      }
    } else if (popoverState.type === 'editing') {
      if (savedFilter == null) {
        onChange(
          filters.filter((_, index) => index !== popoverState.filterIndex),
          'remove',
          popoverState.filterIndex,
        );
      } else {
        const nextFilters = [...filters];
        nextFilters[popoverState.filterIndex] = savedFilter;
        onChange(nextFilters, 'edit', popoverState.filterIndex);
      }
    }
    setPopoverState({type: 'idle'});
    requestAnimationFrame(() => tagsInputRef.current?.focus());
  };

  const partialFilter =
    popoverState.type === 'idle' ? null : popoverState.partialFilter;
  const EditorOverride =
    partialFilter?.operator == null
      ? undefined
      : components?.[
          config.getOperator(partialFilter.field, partialFilter.operator)?.value
            .type ?? 'empty'
        ]?.Editor;
  // Pressing another tag swaps the filter under an open editor; without a new
  // key it would keep the previous filter's draft.
  const editorKey =
    popoverState.type === 'editing' ? popoverState.filterIndex : 'adding';
  const editorContent =
    partialFilter == null ? null : EditorOverride != null ? (
      <EditorOverride
        config={configFromProps}
        filter={partialFilter}
        isReadOnly={isReadOnly}
        key={editorKey}
        mode={popoverState.type === 'editing' ? 'edit' : 'create'}
        onCancel={handleCancel}
        onSave={handleSave}
        saveButtonLabel={popoverSaveButtonLabel}
        timezoneID={timezoneID}
      />
    ) : (
      <SearchFilterInputEditPopover
        config={config}
        filter={partialFilter}
        isReadOnly={isReadOnly}
        key={editorKey}
        maxOperatorMenuItems={maxOperatorMenuItems}
        mode={popoverState.type === 'editing' ? 'edit' : 'create'}
        onCancel={handleCancel}
        onSave={handleSave}
        saveButtonLabel={popoverSaveButtonLabel}
      />
    );

  const resultCountText =
    typeof resultCount === 'number'
      ? `${new Intl.NumberFormat().format(resultCount)} ${
          resultCount === 1 ? 'result' : 'results'
        }`
      : resultCount;
  const {announce, announcer} = useAnnounce();
  const previousResultCountTextRef = useRef(resultCountText);
  useEffect(() => {
    if (previousResultCountTextRef.current === resultCountText) {
      return;
    }
    previousResultCountTextRef.current = resultCountText;
    // A removed count empties the live region.
    announce(resultCountText ?? '');
  }, [announce, resultCountText]);

  const resultCountNode = isNonEmptyReactNode(resultCountText) ? (
    <Text
      as="span"
      className={styles.resultCount}
      color="secondary"
      type="supporting">
      {resultCountText}
    </Text>
  ) : null;

  return (
    <>
      {/* eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- observes focus on the inner input; the wrapper is not interactive */}
      <div
        className={styles.root}
        onFocus={event => {
          // Focusing the input opens its suggestions, which would show behind
          // an open editor.
          if (event.target instanceof HTMLInputElement) {
            setPopoverState({type: 'idle'});
          }
        }}
        ref={rootRef}>
        <TagsInput
          {...dataAttributes}
          className={className}
          data-testid={dataTestId}
          endContent={
            resultCountNode == null ? (
              endContent
            ) : (
              <>
                {resultCountNode}
                {endContent}
              </>
            )
          }
          getIsItemRemovable={getIsItemRemovable}
          handleRef={tagsInputRef}
          hasAutoFocus={hasAutoFocus}
          hasClear={hasClear}
          hasEntriesOnFocus
          isDisabled={isDisabled}
          isLabelHidden={isLabelHidden}
          isReadOnly={isReadOnly}
          label={label}
          onBlur={onBlur}
          onChange={handleTagsInputChange}
          onFocus={onFocus}
          placeholder={
            isReadOnly ? '' : filters.length === 0 ? placeholder : ''
          }
          ref={ref}
          renderItem={renderItem}
          renderTag={renderTag}
          searchSource={searchSource}
          size={size}
          startIcon={startIcon}
          status={status}
          style={style}
          tagOverflowBehavior={tagOverflowBehavior}
          value={tagsInputValue}
        />
        {announcer}
      </div>
      <Popover
        anchorRef={rootRef}
        className={styles.popover}
        content={editorContent}
        hasAutoFocus={false}
        hasCloseButton={false}
        isDismissable={false}
        // The anchor only positions the editor; its buttons are not triggers.
        isEnabled={false}
        isOpen={popoverState.type !== 'idle'}
        label="Edit filter"
        onOpenChange={isOpen => {
          // Also called after we close the editor, when the state is already
          // idle. Otherwise Escape was pressed while focus was outside it.
          if (!isOpen && popoverState.type !== 'idle') {
            handleCancel();
          }
        }}
      />
    </>
  );
}

SearchFilterInput.displayName = 'SearchFilterInput';
