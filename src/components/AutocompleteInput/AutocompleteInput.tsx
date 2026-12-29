'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {flushSync} from 'react-dom';
import {AutocompleteInputItem} from 'components/AutocompleteInput/AutocompleteInputItem';
import {BaseAutocompleteInput} from 'components/AutocompleteInput/BaseAutocompleteInput';
import type {
  SearchableItem,
  SearchSource,
} from 'components/AutocompleteInput/types';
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
import {Tag} from 'components/Tag';
import {VisuallyHidden} from 'components/VisuallyHidden';
import useMergeRefs from 'hooks/useMergeRefs';
import {useResolvedSize} from 'internal/SizeContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {
  blurReadOnlyInteraction,
  preventReadOnlyInteraction,
} from 'internal/readOnlyInteraction';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export type AutocompleteInputProps<T extends SearchableItem = SearchableItem> =
  {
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
     * Supporting text rendered below the label.
     */
    description?: ReactNode;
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
     * Whether to show a clear button when a value is selected.
     * @default true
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
     * Whether the value is displayed without allowing focus or interaction.
     * @default false
     */
    isReadOnly?: boolean;
    /**
     * Whether to visually hide the label.
     * @default false
     */
    isLabelHidden?: boolean;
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
     * Maximum number of menu items.
     * @default 10
     */
    maxMenuItems?: number;
    /**
     * Called when selection changes.
     */
    onChange: (item: T | null) => void;
    /**
     * Called when the result popover opens or closes.
     */
    onOpenChange?: (isOpen: boolean) => void;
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
     * Custom result renderer. Receives the item and active query.
     */
    renderItem?: (item: T, query: string) => ReactNode;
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
     * Validation status displayed below the selector.
     */
    status?: InputStatus;
    /**
     * Inline styles applied to the input wrapper.
     */
    style?: CSSProperties;
    /**
     * Selected item.
     */
    value: T | null;
  } & FieldNecessity;

const styles = {
  wrapper: css({
    cursor: 'text',
    flexWrap: 'wrap',
  }),
  // While the tag is shown the query input is taken out of flow, so nothing
  // absorbs the free space before the clear button. This slot grows in its
  // place, keeping the clear button flush right like TextInput's. Growth is
  // used rather than an auto margin because a consumer reset (`* {margin: 0}`)
  // in a CSS layer ordered after Panda's `utilities` would zero the margin.
  tagSlot: css({
    display: 'flex',
    alignItems: 'center',
    flex: 1,
    minW: 0,
  }),
  tag: css({
    my: '-1',
    ms: '-1',
  }),
  inputHidden: css({
    position: 'absolute',
    opacity: 0,
    w: 0,
    minW: 0,
    flexBasis: 0,
  }),
} as const;

/**
 * Search-as-you-type field for selecting a single item from a search source.
 */
export function AutocompleteInput<T extends SearchableItem>({
  className,
  'data-testid': dataTestId,
  description,
  emptySearchResultsText,
  errorText,
  hasAutoFocus = false,
  hasClear = true,
  hasEntriesOnFocus = false,
  isDisabled: isDisabledFromProps = false,
  isReadOnly: isReadOnlyFromProps = false,
  isLabelHidden = false,
  isOptional,
  isRequired,
  label,
  labelEnd,
  labelIcon,
  labelTooltip,
  maxMenuItems,
  onChange,
  onOpenChange,
  onQueryChange,
  placeholder,
  ref,
  renderItem,
  searchSource,
  size: sizeProp,
  startIcon,
  status,
  style,
  value,
  ...dataAttributes
}: AutocompleteInputProps<T>): React.JSX.Element {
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
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [queryValue, setQueryValue] = useState('');
  const resetRef = useRef<() => void>(null);
  const [removedItem, setRemovedItem] = useState<T | null>(null);
  const showTag = value != null && !isEditing;
  const fieldStatus = useMemo(
    () =>
      status == null ? undefined : {...status, messageID: statusMessageID},
    [status, statusMessageID],
  );

  const necessity = getNecessity(isOptional, isRequired);
  const renderSearchItem = useCallback(
    (item: T): ReactNode =>
      renderItem == null ? (
        <AutocompleteInputItem item={item} query={queryValue} />
      ) : (
        renderItem(item, queryValue)
      ),
    [queryValue, renderItem],
  );

  const startEditing = useCallback(
    (seedQuery: string) => {
      if (isDisabled || isReadOnly) {
        return;
      }
      // Render the label before moving focus: the input's focus handler reads
      // the query, and the cursor goes at the end of the text.
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- a later focus would leave a moment with focus on <body>
      flushSync(() => {
        setIsEditing(true);
        setQueryValue(seedQuery);
      });
      const input = inputRef.current;
      input?.focus();
      input?.setSelectionRange(seedQuery.length, seedQuery.length);
    },
    [isDisabled, isReadOnly],
  );

  const clearSelection = (): void => {
    setIsEditing(false);
    setRemovedItem(value);
    onChange(null);
    resetRef.current?.();
  };

  // Used by the tag, and by the hidden input, which keeps focus after an option
  // is picked.
  const handleRemovalKey = (event: KeyboardEvent<HTMLElement>): void => {
    if (
      !showTag ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.metaKey ||
      (event.key !== 'Backspace' && event.key !== 'Delete')
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (hasClear) {
      clearSelection();
    } else {
      startEditing(value.label);
    }
  };

  // Without a value there is no tag to edit. Otherwise the next value the
  // parent sets would not show as a tag.
  if (value == null && isEditing) {
    setIsEditing(false);
  }

  // Announce the removal only if the parent clears the value in this update.
  // Otherwise a later form reset would announce an unrelated removal.
  if (removedItem != null && value != null) {
    setRemovedItem(null);
  }

  useEffect(() => {
    if (!isReadOnly) {
      return;
    }
    inputRef.current?.blur();
    const animationFrame = requestAnimationFrame(() => {
      setIsEditing(false);
      setQueryValue('');
    });
    return () => cancelAnimationFrame(animationFrame);
  }, [isReadOnly]);

  const mergedRef = useMergeRefs(ref, wrapperRef);
  const wrapper = (
    // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events, jsx-a11y-x/no-static-element-interactions -- wrapper delegates focus to the inner input; keyboard users interact with the input directly
    <div
      {...dataAttributes}
      className={cx(
        inputRecipe({
          size,
          status: statusType,
          isDisabled,
          isReadOnly,
        }),
        styles.wrapper,
        inputGroup != null ? className : undefined,
      )}
      data-testid={dataTestId}
      onClick={() => {
        if (showTag) {
          startEditing(value.label);
        }
      }}
      onClickCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      onFocusCapture={isReadOnly ? blurReadOnlyInteraction : undefined}
      onKeyDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      onPointerDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      // Outside a group the ref targets the Field root; in a group there is no
      // Field, so it targets the wrapper -- the component's outermost element
      // either way.
      ref={inputGroup != null ? mergedRef : wrapperRef}
      style={inputGroup != null ? style : undefined}>
      {startIcon != null ? (
        <span className={inputStyles.iconSlot}>
          <Icon color="secondary" icon={startIcon} size="sm" />
        </span>
      ) : null}
      {showTag ? (
        // The input carries the field's label, description and status, but it
        // is out of the tab order while the tag is shown. The name includes
        // "Required" because a group can't be aria-required.
        <span
          aria-describedby={describedBy}
          aria-label={isRequired === true ? `${label} Required` : label}
          className={styles.tagSlot}
          role="group">
          <Tag
            className={styles.tag}
            isDisabled={isDisabled}
            label={value.label}
            onClick={() => startEditing(value.label)}
            onKeyDown={handleRemovalKey}
            size={size}
          />
        </span>
      ) : null}
      <BaseAutocompleteInput
        anchorRef={wrapperRef}
        ariaDescribedBy={describedBy}
        ariaLabel={inputGroup != null ? label : undefined}
        className={showTag ? styles.inputHidden : undefined}
        emptySearchResultsText={emptySearchResultsText}
        errorText={errorText}
        hasAutoFocus={hasAutoFocus}
        hasEntriesOnFocus={hasEntriesOnFocus}
        inputId={inputId}
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        isRequired={isRequired}
        maxMenuItems={maxMenuItems}
        onChange={item => {
          setIsEditing(false);
          setQueryValue('');
          onChange(item);
        }}
        onKeyDown={handleRemovalKey}
        onOpenChange={onOpenChange}
        onQueryChange={nextQuery => {
          // The hidden input can have focus, such as after a rejected clear.
          // Show what the user types there.
          if (showTag && nextQuery !== '') {
            setIsEditing(true);
          }
          setQueryValue(nextQuery);
          onQueryChange?.(nextQuery);
        }}
        placeholder={showTag ? undefined : placeholder}
        query={queryValue}
        ref={inputRef}
        renderItem={renderSearchItem}
        resetRef={resetRef}
        searchSource={searchSource}
        size={size}
        tabIndex={showTag ? -1 : undefined}
        value={value}
      />
      <InputEndContent
        clear={
          hasClear && !isDisabled && !isReadOnly
            ? {
                label,
                isVisible: value != null,
                onClick: event => {
                  event.stopPropagation();
                  clearSelection();
                },
              }
            : undefined
        }
        status={status}
      />
      {hasClear ? (
        <VisuallyHidden aria-atomic="true" aria-live="polite" as="div">
          {removedItem != null ? 'Removed ' + removedItem.label : null}
        </VisuallyHidden>
      ) : null}
    </div>
  );

  if (inputGroup != null) {
    return wrapper;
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
      status={fieldStatus}
      style={style}>
      {wrapper}
    </Field>
  );
}

AutocompleteInput.displayName = 'AutocompleteInput';
