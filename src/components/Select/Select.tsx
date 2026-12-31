'use client';

import {Check, ChevronDown, Search} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import type {BadgeColor} from 'components/Badge';
import {badgeRecipe} from 'components/Badge/Badge.recipe';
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
import {usePopover} from 'components/Popover';
import {
  selectMenuRecipe,
  selectTriggerRecipe,
} from 'components/Select/Select.recipe';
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

export interface SelectOptionData<
  TAuxiliaryData = unknown,
> extends SelectListboxOptionData {
  /**
   * Custom data associated with the option.
   */
  auxiliaryData?: TAuxiliaryData;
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

export interface SelectDivider {
  /**
   * Discriminator identifying a divider entry.
   */
  type: 'divider';
}

export interface SelectSection<TAuxiliaryData = unknown> {
  /**
   * Options within this section.
   */
  options: ReadonlyArray<SelectOptionData<TAuxiliaryData>>;
  /**
   * Optional heading text for the section.
   */
  title?: string;
  /**
   * Discriminator identifying a section entry.
   */
  type: 'section';
}

export type SelectOptionDefinition<TAuxiliaryData = unknown> =
  | SelectDivider
  | SelectOptionData<TAuxiliaryData>
  | SelectSection<TAuxiliaryData>
  | string;

export type SelectVariant = 'button' | 'ghost' | 'outline';

export type SelectIndicatorPosition = 'end' | 'start';

export type SelectProps<TAuxiliaryData = unknown> = {
  /**
   * Custom data attributes applied to the combobox button.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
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
   * Whether to show a clear button when a value is selected.
   * @default false
   */
  hasClear?: boolean;
  /**
   * HTML name attribute for native form submission.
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
   * Which logical edge of each option shows the selected check. `start`
   * reserves the check column on every option so labels stay aligned.
   * @default 'end'
   */
  indicatorPosition?: SelectIndicatorPosition;
  /**
   * Whether the selector is disabled.
   * @default false
   */
  isDisabled?: boolean;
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
   * Whether the value is displayed without allowing focus or interaction.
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
   * Called when selection changes. The selected option is provided as the
   * second argument, or `null` when the selection is cleared.
   */
  onChange: (
    value: string | null,
    option: SelectOptionData<TAuxiliaryData> | null,
  ) => void;
  /**
   * Options to display.
   */
  options: ReadonlyArray<SelectOptionDefinition<TAuxiliaryData>>;
  /**
   * Placeholder shown when no option is selected.
   * @default 'Select...'
   */
  placeholder?: string;
  /**
   * Ref forwarded to the combobox button.
   */
  ref?: Ref<HTMLButtonElement>;
  /**
   * Custom render function for selectable options.
   */
  renderOption?: (option: SelectOptionData<TAuxiliaryData>) => ReactNode;
  /**
   * Search input placeholder.
   * @default 'Search...'
   */
  searchPlaceholder?: string;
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
   * Selected option value.
   */
  value: string | null;
  /**
   * Visual style of the selector trigger.
   * @default 'outline'
   */
  variant?: SelectVariant;
} & FieldNecessity;

type BaseSelectProps<TAuxiliaryData> = SelectProps<TAuxiliaryData> & {
  /**
   * Renders the trigger as a badge of this color, in place of `variant`.
   */
  badgeColor?: BadgeColor;
};

/**
 * Private engine shared by Select and BadgeSelect.
 */
export function BaseSelect<TAuxiliaryData = unknown>({
  badgeColor,
  className,
  'data-testid': dataTestId,
  description,
  disabledReason,
  emptyOptionsText = 'No options',
  emptySearchResultsText = 'No results found',
  hasClear = false,
  hasEntriesOnFocus = false,
  hasSearch = false,
  htmlName,
  indicatorPosition = 'end',
  isDisabled: isDisabledFromProps = false,
  isLabelHidden = false,
  isLoading = false,
  isReadOnly: isReadOnlyFromProps = false,
  isOptional,
  isRequired,
  label,
  labelEnd,
  labelIcon,
  labelTooltip,
  onChange,
  options,
  placeholder = 'Select...',
  ref,
  renderOption: renderOptionProp,
  searchPlaceholder = 'Search...',
  size: sizeProp,
  startIcon,
  status,
  style,
  value,
  variant: variantFromProps = 'outline',
  ...dataAttributes
}: BaseSelectProps<TAuxiliaryData>): React.JSX.Element {
  const variant = badgeColor == null ? variantFromProps : 'badge';
  const inputGroup = useInputGroup();
  const fieldset = useFieldset();
  const menuClasses = useMemo(
    () => selectMenuRecipe({indicatorPosition}),
    [indicatorPosition],
  );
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
  const effectiveStatusType = status?.type ?? inputGroup?.statusType;

  const selectedValues = useMemo(
    () => (value == null ? new Set<string>() : new Set([value])),
    [value],
  );

  const commitOption = useCallback(
    (option: SelectOptionData<TAuxiliaryData>): boolean => {
      if (isReadOnly || option.isDisabled) {
        return false;
      }

      onChange(option.value, option);
      return true;
    },
    [isReadOnly, onChange],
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
    isLoading,
    isListboxClosedOnCommit: true,
    isQueryClearedOnCommit: true,
    isReadOnly,
    isTypeaheadEnabled: true,
    isOpen,
    onClose: hidePopover,
    onCommitOption: commitOption,
    onOpen: showPopover,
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

  useEffect(() => {
    if (isInteractionDisabled || isReadOnly) {
      hidePopover();
      setQuery('');
    }
    if (isReadOnly) {
      buttonRef.current?.blur();
    }
  }, [buttonRef, hidePopover, isInteractionDisabled, isReadOnly, setQuery]);

  const selectedOption = useMemo(
    () => selectableOptions.find(option => option.value === value),
    [selectableOptions, value],
  );

  const renderOption = useCallback(
    (option: SelectOptionData<TAuxiliaryData>): ReactNode => {
      if (!filteredValues.has(option.value)) {
        return null;
      }
      const isSelected = option.value === value;
      const check =
        isSelected || indicatorPosition === 'start' ? (
          <span aria-hidden="true" className={menuClasses.check}>
            {isSelected ? <Icon color="accent" icon={Check} size="sm" /> : null}
          </span>
        ) : null;
      const optionNode = (
        // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events -- keyboard navigation is handled by the combobox input, not individual options
        <div
          aria-disabled={option.isDisabled ?? undefined}
          aria-selected={isSelected || undefined}
          className={menuClasses.option}
          data-highlighted={option.value === highlightedValue ? '' : undefined}
          data-selected={isSelected ? '' : undefined}
          data-value={option.value}
          id={getOptionId(option.value)}
          key={option.value}
          onClick={option.isDisabled ? undefined : handleOptionClick}
          onMouseEnter={handleOptionMouseEnter}
          role="option"
          tabIndex={option.value === highlightedValue ? 0 : -1}>
          {indicatorPosition === 'start' ? check : null}
          <span className={menuClasses.optionContent}>
            {renderOptionProp == null ? (
              <>
                {option.icon != null ? (
                  <span className={menuClasses.iconSlot}>
                    <Icon color="secondary" icon={option.icon} size="sm" />
                  </span>
                ) : null}
                {option.label}
              </>
            ) : (
              renderOptionProp(option)
            )}
          </span>
          {indicatorPosition === 'end' ? check : null}
        </div>
      );
      return isNonEmptyReactNode(option.tooltip) ? (
        <Tooltip content={option.tooltip} key={option.value} placement="end">
          {optionNode}
        </Tooltip>
      ) : (
        optionNode
      );
    },
    [
      filteredValues,
      getOptionId,
      handleOptionClick,
      handleOptionMouseEnter,
      highlightedValue,
      indicatorPosition,
      menuClasses,
      renderOptionProp,
      value,
    ],
  );

  const optionNodes = renderSelectListboxOptions({
    dividerClassName: menuClasses.divider ?? '',
    inputId,
    options,
    renderOption,
    sectionHeadingClassName: menuClasses.sectionHeading ?? '',
  });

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
        className={menuClasses.menu}
        hidden={isEmpty}
        id={listboxId}
        role="listbox">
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

  const necessity = getNecessity(isOptional, isRequired);
  const triggerClasses = selectTriggerRecipe({
    variant,
    isDisabled: isInteractionDisabled,
    isReadOnly,
    isPlaceholder: selectedOption == null,
  });
  const triggerWrapperClassName = css(
    badgeColor == null
      ? inputRecipe.raw({
          size,
          status: effectiveStatusType,
          isDisabled,
          isReadOnly,
        })
      : badgeRecipe.raw({color: badgeColor, size}).root,
    selectTriggerRecipe.raw({
      variant,
      isDisabled: isInteractionDisabled,
      isReadOnly,
      isPlaceholder: selectedOption == null,
    }).wrapper,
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
        <span className={triggerClasses.label}>
          {selectedOption?.label ?? placeholder}
        </span>
      </button>
      <InputEndContent
        clear={
          hasClear && !isDisabled && !isReadOnly
            ? {
                label,
                isVisible: selectedOption != null && !isLoading,
                onClick: event => {
                  event.stopPropagation();
                  onChange(null, null);
                  focusButton();
                },
              }
            : undefined
        }
        isLoading={isLoading}
        status={status}
        trailingContent={
          <span className={triggerClasses.chevron}>
            <Icon icon={ChevronDown} size="sm" />
          </span>
        }
      />
    </div>
  );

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
      {htmlName == null || value == null ? null : (
        <input
          disabled={isDisabled}
          name={htmlName}
          type="hidden"
          value={value}
        />
      )}
      {trigger}
      {popover}
      {disabledReasonTooltip.tooltip}
    </Field>
  );
}

BaseSelect.displayName = 'BaseSelect';

/**
 * Single-select dropdown field.
 */
export function Select<TAuxiliaryData = unknown>(
  props: SelectProps<TAuxiliaryData>,
): React.JSX.Element {
  return <BaseSelect {...props} />;
}

Select.displayName = 'Select';
