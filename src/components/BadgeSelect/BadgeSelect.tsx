'use client';

import {Badge, type BadgeColor, type BadgeSize} from 'components/Badge';
import type {
  SelectDivider,
  SelectOptionData,
  SelectProps,
  SelectSection,
} from 'components/Select';
import {BaseSelect} from 'components/Select/Select';

export interface BadgeSelectOptionData<TAuxiliaryData = unknown> extends Omit<
  SelectOptionData<TAuxiliaryData>,
  'icon'
> {
  /**
   * Badge color for the option.
   * @default 'neutral'
   */
  color?: BadgeColor;
}

export type BadgeSelectOptionDefinition<TAuxiliaryData = unknown> =
  | BadgeSelectOptionData<TAuxiliaryData>
  | SelectDivider
  | (Omit<SelectSection<TAuxiliaryData>, 'options'> & {
      options: ReadonlyArray<BadgeSelectOptionData<TAuxiliaryData>>;
    });

export type BadgeSelectProps<TAuxiliaryData = unknown> = Omit<
  SelectProps<TAuxiliaryData>,
  | 'hasClear'
  | 'isLabelHidden'
  | 'isLoading'
  | 'isOptional'
  | 'isRequired'
  | 'onChange'
  | 'options'
  | 'renderOption'
  | 'size'
  | 'startIcon'
  | 'status'
  | 'variant'
> & {
  /**
   * Test ID applied to the combobox button.
   */
  'data-testid'?: string;
  /**
   * Whether to visually hide the label. It always names the control for
   * assistive technology.
   * @default true
   */
  isLabelHidden?: boolean;
  /**
   * Called with the chosen value and its option.
   */
  onChange: (
    value: string,
    option: BadgeSelectOptionData<TAuxiliaryData>,
  ) => void;
  /**
   * Options to display, each with its own badge color.
   */
  options: ReadonlyArray<BadgeSelectOptionDefinition<TAuxiliaryData>>;
  /**
   * Badge size.
   * @default 'md'
   */
  size?: BadgeSize;
};

/**
 * An editable badge for changing a status or priority in place. Use `Badge`
 * for read-only status and `DropdownMenu` for commands.
 */
export function BadgeSelect<TAuxiliaryData = unknown>({
  className,
  'data-testid': dataTestId,
  isLabelHidden = true,
  onChange,
  options,
  ref,
  size = 'md',
  style,
  value,
  ...props
}: BadgeSelectProps<TAuxiliaryData>): React.JSX.Element {
  const selectedOption = options
    .flatMap(option => {
      if ('type' in option) {
        return option.type === 'section' ? option.options : [];
      }
      return option;
    })
    .find(option => option.value === value);

  return (
    <BaseSelect<TAuxiliaryData>
      {...props}
      badgeColor={selectedOption?.color ?? 'neutral'}
      className={className}
      data-testid={dataTestId}
      isLabelHidden={isLabelHidden}
      onChange={(nextValue, option) => {
        // Always set: only the clear button, which is never shown, passes null.
        if (nextValue != null && option != null) {
          onChange(nextValue, option);
        }
      }}
      options={options}
      ref={ref}
      renderOption={(option: BadgeSelectOptionData<TAuxiliaryData>) => (
        <Badge
          color={option.color}
          label={option.label ?? option.value}
          size={size}
        />
      )}
      size={size}
      style={style}
      value={value}
    />
  );
}

BadgeSelect.displayName = 'BadgeSelect';
