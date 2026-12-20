'use client';

import {X} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {AutocompleteInputItem} from 'components/AutocompleteInput/AutocompleteInputItem';
import {BaseAutocompleteInput} from 'components/AutocompleteInput/BaseAutocompleteInput';
import type {
  SearchableItem,
  SearchSource,
} from 'components/AutocompleteInput/types';
import {Button} from 'components/Button';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputSize,
  type InputStatus,
} from 'components/Field';
import {inputRecipe, inputStyles} from 'components/Field/inputStyles';
import {getDescribedBy, getStatusMessageID} from 'components/Field/inputUtils';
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
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export type AutocompleteInputProps<T extends SearchableItem = SearchableItem> =
  {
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
  const [removal, setRemoval] = useState<{item: T; isAccepted: boolean} | null>(
    null,
  );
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
      setRemoval(null);
      setIsEditing(true);
      setQueryValue(seedQuery);
    },
    [isDisabled, isReadOnly],
  );

  useIsomorphicLayoutEffect(() => {
    if (isEditing) {
      const input = inputRef.current;
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    }
  }, [isEditing]);

  const clearSelection = (): void => {
    setIsEditing(false);
    setRemoval(value == null ? null : {item: value, isAccepted: false});
    onChange(null);
  };

  // Accept a delayed clear only while the user is still in this field.
  // Restoring the same item (Undo) also ends the previous removal.
  if (removal != null) {
    if (value == null && !removal.isAccepted) {
      setRemoval({...removal, isAccepted: true});
    } else if (
      value != null &&
      (removal.isAccepted || value.id !== removal.item.id)
    ) {
      setRemoval(null);
    }
  }
  useIsomorphicLayoutEffect(() => {
    if (removal?.isAccepted) {
      resetRef.current?.();
    }
  }, [removal]);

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
      onBlurCapture={event => {
        if (
          removal != null &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setRemoval(null);
        }
      }}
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
        <span className={styles.tagSlot}>
          <Tag
            className={styles.tag}
            isDisabled={isDisabled}
            label={value.label}
            onClick={() => startEditing(value.label)}
            onKeyDown={event => {
              if (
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
            }}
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
        onOpenChange={onOpenChange}
        onQueryChange={nextQuery => {
          if (nextQuery !== '') {
            setRemoval(null);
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
      {hasClear && value != null && !isDisabled && !isReadOnly ? (
        <Button
          className={inputStyles.clearButton}
          icon={X}
          isIconOnly
          label={`Clear ${label}`}
          onClick={event => {
            event.stopPropagation();
            clearSelection();
          }}
          size="sm"
          variant="ghost"
        />
      ) : null}
      {hasClear ? (
        <VisuallyHidden aria-atomic="true" aria-live="polite">
          {removal?.isAccepted ? 'Removed ' + removal.item.label : null}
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
