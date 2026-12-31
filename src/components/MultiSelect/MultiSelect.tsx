'use client';

import {Check, ChevronDown, Search} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {Badge} from 'components/Badge';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputSize,
  type InputStatus,
} from 'components/Field';
import {inputRecipe} from 'components/Field/inputStyles';
import {getDescribedBy} from 'components/Field/inputUtils';
import {InputEndContent} from 'components/Field/internal/InputEndContent';
import {useFieldset} from 'components/Fieldset';
import {Icon, type IconComponent} from 'components/Icon';
import {useInputGroup} from 'components/InputGroup';
import {
  multiSelectMenuRecipe,
  multiSelectTriggerRecipe,
} from 'components/MultiSelect/MultiSelect.recipe';
import {usePopover} from 'components/Popover';
import {Text} from 'components/Text';
import {TextInput} from 'components/TextInput';
import {Tooltip} from 'components/Tooltip';
import useMergeRefs from 'hooks/useMergeRefs';
import {useResolvedSize} from 'internal/SizeContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {layerPlacementGapRecipe} from 'internal/layerPlacementGap.recipe';
import {
  blurReadOnlyInteraction,
  preventReadOnlyInteraction,
} from 'internal/readOnlyInteraction';
import {useDisabledReasonTooltip} from 'internal/useDisabledReasonTooltip';
import {
  renderSelectListboxOptions,
  useSelectListbox,
  type SelectListboxOptionData,
} from 'internal/useSelectListbox';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

const menuClasses = multiSelectMenuRecipe();

export interface MultiSelectOptionData extends SelectListboxOptionData {
  /**
   * Icon displayed before the label.
   */
  icon?: IconComponent;
  /**
   * Whether the option is disabled.
   */
  isDisabled?: boolean;
  /**
   * Option label. Defaults to `value`.
   */
  label?: string;
  /**
   * Tooltip content shown when the option is hovered. Disabled options stay
   * hoverable, so this can explain why an option is unavailable.
   */
  tooltip?: ReactNode;
  /**
   * Option value.
   */
  value: string;
}

export interface MultiSelectDivider {
  /**
   * Discriminator identifying a divider entry.
   */
  type: 'divider';
}

export interface MultiSelectSection {
  /**
   * Options within this section.
   */
  options: ReadonlyArray<MultiSelectOptionData>;
  /**
   * Optional heading text for the section.
   */
  title?: string;
  /**
   * Discriminator identifying a section entry.
   */
  type: 'section';
}

export type MultiSelectOption =
  MultiSelectDivider | MultiSelectOptionData | MultiSelectSection | string;

export type MultiSelectTriggerDisplay = 'count' | 'labels' | 'badges';

export type MultiSelectVariant = 'button' | 'ghost' | 'outline';

export type MultiSelectIndicatorPosition = 'end' | 'start';

export type MultiSelectProps = {
  /**
   * Custom data attributes applied to the combobox button.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Custom render function for selectable options.
   */
  children?: (option: MultiSelectOptionData) => ReactNode;
  /**
   * Additional CSS class names applied to the field root.
   */
  className?: string;
  /**
   * Test ID applied to the combobox button.
   */
  'data-testid'?: string;
  /**
   * Supporting text displayed below the label.
   */
  description?: ReactNode;
  /**
   * Explanation shown in a tooltip on hover and keyboard focus while the
   * selector is disabled, and exposed as the trigger's accessible description.
   * The trigger then stays in the Tab order, using `aria-disabled` instead of
   * the native `disabled` attribute.
   */
  disabledReason?: string;
  /**
   * Text shown in the menu when there are no options at all.
   * @default 'No options'
   */
  emptyOptionsText?: string;
  /**
   * Text shown in the menu when the search query matches no options.
   * @default 'No results found'
   */
  emptySearchResultsText?: string;
  /**
   * Formats selected items in count and labels trigger modes. Items follow
   * option order, with missing labels defaulting to their values; selected
   * values absent from options are excluded. Not called for badges or when
   * no items match the selection (the placeholder is shown instead).
   * The field label remains the trigger's accessible name.
   */
  formatSelectedValue?: (items: ReadonlyArray<MultiSelectOptionData>) => string;
  /**
   * Whether to show a clear button when values are selected.
   * @default false
   */
  hasClear?: boolean;
  /**
   * HTML name attribute for native form submission. Each selected value is
   * submitted as a separate entry.
   */
  htmlName?: string;
  /**
   * Whether focusing the trigger opens the option list. Pointer presses keep
   * their ordinary click-to-toggle behaviour.
   * @default false
   */
  hasEntriesOnFocus?: boolean;
  /**
   * Whether to show search input in the dropdown.
   * @default false
   */
  hasSearch?: boolean;
  /**
   * Which logical edge of each option shows the selection checkbox.
   * @default 'start'
   */
  indicatorPosition?: MultiSelectIndicatorPosition;
  /**
   * Whether to show a select-all option.
   * @default false
   */
  hasSelectAll?: boolean;
  /**
   * Whether the selector starts open. Ignored while the selector is disabled,
   * read-only, or loading.
   * @default false
   */
  isDefaultOpen?: boolean;
  /**
   * Whether the selector is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the values are displayed without allowing focus or interaction.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Whether the selector is loading. The options close and the value can't be
   * changed until loading ends.
   * @default false
   */
  isLoading?: boolean;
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
   * Maximum number of badges before showing an overflow count.
   * @default 3
   */
  maxBadges?: number;
  /**
   * Called when selection changes.
   */
  onChange: (value: string[]) => void;
  /**
   * Options to display.
   */
  options: ReadonlyArray<MultiSelectOption>;
  /**
   * Placeholder shown when no values are selected.
   * @default 'Select...'
   */
  placeholder?: string;
  /**
   * Ref forwarded to the combobox button.
   */
  ref?: Ref<HTMLButtonElement>;
  /**
   * Search input placeholder.
   * @default 'Search...'
   */
  searchPlaceholder?: string;
  /**
   * Select-all option label.
   * @default 'Select all'
   */
  selectAllLabel?: string;
  /**
   * Select size.
   * @default 'md'
   */
  size?: InputSize;
  /**
   * Start icon rendered in the trigger.
   */
  startIcon?: IconComponent;
  /**
   * Validation status displayed below the selector.
   */
  status?: InputStatus;
  /**
   * Inline styles applied to the field root.
   */
  style?: CSSProperties;
  /**
   * How selected items are summarized in the trigger.
   * @default 'count'
   */
  triggerDisplay?: MultiSelectTriggerDisplay;
  /**
   * Selected option values.
   */
  value: string[];
  /**
   * Visual style of the selector trigger.
   * @default 'outline'
   */
  variant?: MultiSelectVariant;
} & FieldNecessity;

/**
 * Multi-select dropdown field with checkbox-style options.
 */
export function MultiSelect({
  children,
  className,
  'data-testid': dataTestId,
  description,
  disabledReason,
  emptyOptionsText = 'No options',
  emptySearchResultsText = 'No results found',
  formatSelectedValue,
  hasClear = false,
  hasEntriesOnFocus = false,
  hasSearch = false,
  hasSelectAll = false,
  indicatorPosition = 'start',
  htmlName,
  isDefaultOpen = false,
  isDisabled: isDisabledFromProps = false,
  isReadOnly: isReadOnlyFromProps = false,
  isLabelHidden = false,
  isLoading = false,
  isOptional,
  isRequired,
  label,
  labelEnd,
  labelIcon,
  labelTooltip,
  maxBadges = 3,
  onChange,
  options,
  placeholder = 'Select...',
  ref,
  searchPlaceholder = 'Search...',
  selectAllLabel = 'Select all',
  size: sizeProp,
  startIcon,
  status,
  style,
  triggerDisplay = 'count',
  value,
  variant = 'outline',
  ...dataAttributes
}: MultiSelectProps): React.JSX.Element {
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

  const selectedValues = useMemo(() => new Set(value), [value]);

  const toggleValue = useCallback(
    (option: MultiSelectOptionData): boolean => {
      if (isReadOnly || option.isDisabled === true) {
        return false;
      }

      const nextValues = new Set(value);
      if (nextValues.has(option.value)) {
        nextValues.delete(option.value);
      } else {
        nextValues.add(option.value);
      }
      onChange(Array.from(nextValues));
      return true;
    },
    [isReadOnly, onChange, value],
  );

  // Value the in-progress typeahead search last toggled. Typing refines or
  // cycles a single match, so each new match within one search undoes the
  // previous match's toggle instead of accumulating selections.
  const typeaheadValueRef = useRef<string | null>(null);

  const toggleTypeaheadMatch = useCallback(
    (option: MultiSelectOptionData): void => {
      if (isReadOnly) {
        return;
      }
      const previous = typeaheadValueRef.current;
      if (previous === option.value) {
        return;
      }

      const nextValues = new Set(value);
      for (const toggled of previous == null
        ? [option.value]
        : [previous, option.value]) {
        if (nextValues.has(toggled)) {
          nextValues.delete(toggled);
        } else {
          nextValues.add(toggled);
        }
      }
      typeaheadValueRef.current = option.value;
      onChange(Array.from(nextValues));
    },
    [isReadOnly, onChange, value],
  );

  const {
    hide: hidePopover,
    isOpen,
    render: renderPopover,
    show: showPopover,
    triggerRef: popoverTriggerRef,
  } = usePopover({
    hasAutoFocus: hasSearch,
    hasCloseButton: false,
    label,
  });

  const {
    activeDescendantId,
    buttonRef,
    describedBy,
    descriptionID,
    filteredValues,
    getOptionId,
    handleKeyboardNavigation,
    handleOptionClick,
    handleOptionMouseEnter,
    handleTriggerBlur,
    focusButton,
    handleTriggerClick,
    handleTriggerFocus,
    handleTriggerMouseDown,
    highlightedValue,
    inputId,
    isInteractionDisabled,
    listboxId,
    query,
    selectableOptions,
    setHighlightedValue,
    setQuery,
    statusMessageID,
    triggerRef,
    visibleSelectableOptions,
  } = useSelectListbox({
    description,
    hasEntriesOnFocus,
    hasSearch,
    isDisabled,
    getTypeaheadActiveValue: () => typeaheadValueRef.current,
    isLoading,
    isReadOnly,
    isOpen,
    isTypeaheadEnabled: true,
    onClose: hidePopover,
    onCommitOption: toggleValue,
    onOpen: showPopover,
    onTypeaheadMatch: toggleTypeaheadMatch,
    onTypeaheadReset: () => {
      typeaheadValueRef.current = null;
    },
    options,
    selectedValues,
    status,
  });

  const disabledReasonTooltip = useDisabledReasonTooltip({
    disabledReason,
    isDisabled,
  });
  const combinedTriggerRef = useMergeRefs(
    triggerRef,
    popoverTriggerRef,
    disabledReasonTooltip.ref,
  );

  const shouldOpenOnMountRef = useRef(
    isDefaultOpen && !isInteractionDisabled && !isReadOnly,
  );
  useEffect(() => {
    if (shouldOpenOnMountRef.current) {
      shouldOpenOnMountRef.current = false;
      showPopover();
    }
  }, [showPopover]);

  useEffect(() => {
    if (isInteractionDisabled || isReadOnly) {
      hidePopover();
      setQuery('');
    }
    if (isReadOnly) {
      buttonRef.current?.blur();
    }
  }, [buttonRef, hidePopover, isInteractionDisabled, isReadOnly, setQuery]);

  const selectedOptions = useMemo(
    () => selectableOptions.filter(option => selectedValues.has(option.value)),
    [selectableOptions, selectedValues],
  );
  const enabledVisibleOptions = useMemo(
    () => visibleSelectableOptions.filter(option => option.isDisabled !== true),
    [visibleSelectableOptions],
  );
  const allSelected =
    enabledVisibleOptions.length > 0 &&
    enabledVisibleOptions.every(option => selectedValues.has(option.value));

  const toggleAll = useCallback(() => {
    if (isInteractionDisabled || isReadOnly) {
      return;
    }
    if (allSelected) {
      onChange(
        value.filter(
          optionValue =>
            !enabledVisibleOptions.some(option => option.value === optionValue),
        ),
      );
      return;
    }

    const nextValues = new Set(value);
    for (const option of enabledVisibleOptions) {
      nextValues.add(option.value);
    }
    onChange(Array.from(nextValues));
  }, [
    allSelected,
    isInteractionDisabled,
    isReadOnly,
    onChange,
    enabledVisibleOptions,
    value,
  ]);

  const triggerClasses = multiSelectTriggerRecipe({
    variant,
    isDisabled: isInteractionDisabled,
    isReadOnly,
    isPlaceholder: selectedOptions.length === 0,
  });
  const triggerWrapperClassName = css(
    inputRecipe.raw({
      size,
      status: statusType,
      isDisabled,
      isReadOnly,
    }),
    multiSelectTriggerRecipe.raw({
      variant,
      isDisabled: isInteractionDisabled,
      isReadOnly,
      isPlaceholder: selectedOptions.length === 0,
    }).wrapper,
  );

  const renderTriggerValue = (): ReactNode => {
    if (selectedOptions.length === 0) {
      return <span className={triggerClasses.triggerText}>{placeholder}</span>;
    }
    if (triggerDisplay !== 'badges' && formatSelectedValue != null) {
      return (
        <span className={triggerClasses.triggerText}>
          {formatSelectedValue(selectedOptions)}
        </span>
      );
    }
    if (triggerDisplay === 'labels') {
      const labels = selectedOptions.map(
        option => option.label ?? option.value,
      );
      return (
        <span className={triggerClasses.triggerText}>{labels.join(', ')}</span>
      );
    }
    if (triggerDisplay === 'badges') {
      const visible = selectedOptions.slice(0, maxBadges);
      const overflow = selectedOptions.length - visible.length;
      return (
        <span className={triggerClasses.badges}>
          {visible.map(option => (
            <Badge key={option.value} label={option.label ?? option.value} />
          ))}
          {overflow > 0 ? (
            <Text as="span" color="secondary" type="supporting">
              +{overflow}
            </Text>
          ) : null}
        </span>
      );
    }
    return (
      <span className={triggerClasses.triggerText}>
        {selectedOptions.length} selected
      </span>
    );
  };

  const renderOption = (option: MultiSelectOptionData): ReactNode => {
    if (!filteredValues.has(option.value)) {
      return null;
    }
    const isSelected = selectedValues.has(option.value);
    const isHighlighted = highlightedValue === option.value;
    const optionClasses = multiSelectMenuRecipe({isHighlighted, isSelected});
    const checkbox = (
      <span aria-hidden="true" className={optionClasses.checkbox}>
        {isSelected ? <Icon icon={Check} size="sm" /> : null}
      </span>
    );
    const optionNode = (
      // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events -- keyboard navigation is handled by the combobox input, not individual options
      <div
        aria-disabled={option.isDisabled ?? undefined}
        aria-selected={isSelected}
        className={optionClasses.option}
        data-value={option.value}
        id={getOptionId(option.value)}
        key={option.value}
        onClick={option.isDisabled ? undefined : handleOptionClick}
        onMouseDown={event => event.preventDefault()}
        onMouseEnter={handleOptionMouseEnter}
        role="option"
        tabIndex={isHighlighted ? 0 : -1}>
        {indicatorPosition === 'start' ? checkbox : null}
        <span className={optionClasses.optionContent}>
          {children == null ? (
            <>
              {option.icon != null ? (
                <span className={optionClasses.iconSlot}>
                  <Icon color="secondary" icon={option.icon} size="sm" />
                </span>
              ) : null}
              {option.label}
            </>
          ) : (
            children(option)
          )}
        </span>
        {indicatorPosition === 'end' ? checkbox : null}
      </div>
    );
    return isNonEmptyReactNode(option.tooltip) ? (
      <Tooltip content={option.tooltip} key={option.value} placement="end">
        {optionNode}
      </Tooltip>
    ) : (
      optionNode
    );
  };

  const optionNodes = renderSelectListboxOptions({
    dividerClassName: menuClasses.divider ?? '',
    inputId,
    options,
    renderOption,
    sectionHeadingClassName: menuClasses.sectionHeading ?? '',
  });

  const selectAllClasses = multiSelectMenuRecipe({isSelected: allSelected});
  const selectAllCheckbox = (
    <span aria-hidden="true" className={selectAllClasses.checkbox}>
      {allSelected ? <Icon icon={Check} size="sm" /> : null}
    </span>
  );

  const isEmpty = visibleSelectableOptions.length === 0;
  const menu = (
    <>
      {hasSearch ? (
        <TextInput
          aria-activedescendant={activeDescendantId}
          aria-autocomplete="list"
          aria-controls={listboxId}
          hasClear
          isLabelHidden
          label={`Search ${label}`}
          onChange={nextQuery => {
            setQuery(nextQuery);
            setHighlightedValue(null);
          }}
          onKeyDown={handleKeyboardNavigation}
          placeholder={searchPlaceholder}
          role="searchbox"
          size={size}
          startIcon={Search}
          value={query}
        />
      ) : null}
      <div
        aria-label={`${label} options`}
        aria-multiselectable="true"
        className={menuClasses.menu}
        hidden={isEmpty}
        id={listboxId}
        role="listbox">
        {hasSelectAll && enabledVisibleOptions.length > 0 ? (
          // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events -- keyboard navigation is handled by the combobox input, not individual options
          <div
            aria-selected={allSelected}
            className={selectAllClasses.option}
            onClick={toggleAll}
            onMouseDown={event => event.preventDefault()}
            role="option"
            tabIndex={-1}>
            {indicatorPosition === 'start' ? selectAllCheckbox : null}
            <span className={selectAllClasses.optionContent}>
              {selectAllLabel}
            </span>
            {indicatorPosition === 'end' ? selectAllCheckbox : null}
          </div>
        ) : null}
        {optionNodes}
      </div>
      {/* Outside the listbox: a message is not a valid listbox child. */}
      <div className={isEmpty ? menuClasses.empty : undefined} role="status">
        {isEmpty ? (
          <Text as="span" color="secondary" type="supporting">
            {selectableOptions.length === 0
              ? emptyOptionsText
              : emptySearchResultsText}
          </Text>
        ) : null}
      </div>
    </>
  );

  const mergedRef = useMergeRefs(ref, buttonRef);
  const trigger = (
    // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events, jsx-a11y-x/no-static-element-interactions -- mouse clicks anywhere on the visual input delegate to the inner combobox button; keyboard handling stays on that button.
    <div
      className={cx(
        triggerWrapperClassName,
        inputGroup != null ? className : undefined,
      )}
      onClick={handleTriggerClick}
      onClickCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      onFocusCapture={isReadOnly ? blurReadOnlyInteraction : undefined}
      onKeyDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      onMouseDown={handleTriggerMouseDown}
      onPointerDownCapture={isReadOnly ? preventReadOnlyInteraction : undefined}
      ref={combinedTriggerRef}
      style={inputGroup != null ? style : undefined}>
      {startIcon != null ? (
        <span className={menuClasses.iconSlot}>
          <Icon color="secondary" icon={startIcon} size="sm" />
        </span>
      ) : null}
      <button
        {...dataAttributes}
        aria-activedescendant={activeDescendantId}
        aria-busy={isLoading || undefined}
        aria-controls={listboxId}
        aria-describedby={getDescribedBy(
          describedBy,
          disabledReasonTooltip.describedBy,
        )}
        aria-disabled={disabledReasonTooltip.hasDisabledReason || undefined}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-invalid={status?.type === 'error' || undefined}
        aria-label={inputGroup != null ? label : undefined}
        aria-readonly={isReadOnly || undefined}
        className={triggerClasses.trigger}
        data-testid={dataTestId}
        disabled={
          isInteractionDisabled && !disabledReasonTooltip.hasDisabledReason
        }
        id={inputId}
        onBlur={handleTriggerBlur}
        onFocus={handleTriggerFocus}
        onKeyDown={handleKeyboardNavigation}
        ref={mergedRef}
        role="combobox"
        tabIndex={isReadOnly ? -1 : undefined}
        type="button">
        {renderTriggerValue()}
      </button>
      <InputEndContent
        clear={
          hasClear && !isDisabled && !isReadOnly
            ? {
                label,
                isVisible: value.length > 0 && !isLoading,
                onClick: event => {
                  event.stopPropagation();
                  onChange([]);
                  focusButton();
                },
              }
            : undefined
        }
        isLoading={isLoading}
        status={status}
        trailingContent={
          <span className={menuClasses.iconSlot}>
            <Icon icon={ChevronDown} size="sm" />
          </span>
        }
      />
    </div>
  );

  const necessity = getNecessity(isOptional, isRequired);

  const popover = renderPopover(menu, {
    alignment: 'start',
    className: layerPlacementGapRecipe({placement: 'below'}),
    placement: 'below',
    style: {minWidth: 'anchor-size(width)'},
  });

  if (inputGroup != null) {
    return (
      <>
        {trigger}
        {popover}
        {disabledReasonTooltip.tooltip}
      </>
    );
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
      status={
        status == null ? undefined : {...status, messageID: statusMessageID}
      }
      statusVariant={variant === 'outline' ? 'attached' : 'detached'}
      style={style}>
      {htmlName == null
        ? null
        : value.map(selectedValue => (
            <input
              disabled={isDisabled}
              key={selectedValue}
              name={htmlName}
              type="hidden"
              value={selectedValue}
            />
          ))}
      {trigger}
      {popover}
      {disabledReasonTooltip.tooltip}
    </Field>
  );
}

MultiSelect.displayName = 'MultiSelect';
