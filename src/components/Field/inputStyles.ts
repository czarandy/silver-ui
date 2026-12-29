import {css, cva, type RecipeVariantProps} from 'styled-system/css';

/**
 * Border color token per validation status, shared by the input recipe and
 * the Fieldset border so status colors cannot drift between them.
 */
export const statusBorderColor = {
  warning: 'status.warning.border',
  error: 'status.error.border',
  success: 'status.success.border',
} as const;

export const inputRecipe = cva({
  base: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    paddingInlineStart: '3',
    paddingInlineEnd: '3',
    borderWidth: 'default',
    borderStyle: 'solid',
    borderColor: 'border.emphasized',
    borderRadius: 'md',
    bg: 'bg',
    transitionProperty: 'border-color, box-shadow, opacity',
    transitionDuration: 'fast',
    transitionTimingFunction: 'default',
    _hover: {
      borderColor: 'fg.muted',
    },
    _focusWithin: {
      borderColor: 'primary',
      boxShadow: 'focus',
      // Keep the focus border color while hovering a focused input; otherwise
      // the equal-specificity `_hover` rule would override it.
      _hover: {
        borderColor: 'primary',
      },
    },
  },
  variants: {
    size: {
      sm: {minH: 'component.sm'},
      md: {minH: 'component.md'},
      lg: {minH: 'component.lg'},
    },
    status: {
      warning: {
        borderColor: statusBorderColor.warning,
        _hover: {borderColor: 'status.warning.borderHover'},
        _focusWithin: {
          borderColor: statusBorderColor.warning,
          boxShadow: 'focus.warning',
          _hover: {borderColor: statusBorderColor.warning},
        },
      },
      error: {
        borderColor: statusBorderColor.error,
        _hover: {borderColor: 'status.error.borderHover'},
        _focusWithin: {
          borderColor: statusBorderColor.error,
          boxShadow: 'focus.error',
          _hover: {borderColor: statusBorderColor.error},
        },
      },
      success: {
        borderColor: statusBorderColor.success,
        _hover: {borderColor: 'status.success.borderHover'},
        _focusWithin: {
          borderColor: statusBorderColor.success,
          boxShadow: 'focus.success',
          _hover: {borderColor: statusBorderColor.success},
        },
      },
    },
    isDisabled: {
      true: {
        cursor: 'not-allowed',
        opacity: 0.55,
        // The wrapper is a plain <div>, so `:hover` keeps matching even though
        // the control inside it is disabled. Re-assert the resting border to
        // cancel the base hover affordance; the status compound variants below
        // do the same for their own resting colors.
        _hover: {
          borderColor: 'border.emphasized',
        },
      },
      false: {},
    },
    // For inputs that lead with a `sm` icon button (DateInput, TimeInput). The
    // compound variants below inset the button from the inline-start edge by
    // the same distance the wrapper's height leaves above it.
    hasStartButton: {
      true: {gap: '1'},
      false: {},
    },
    // For inputs that lead with a bare `sm` icon (DateRangeInput). Same idea as
    // `hasStartButton`: the compound variants below inset the icon from the
    // inline-start edge by the distance the wrapper's height leaves above it,
    // which also lines it up with the icon inside a leading button.
    hasStartIcon: {
      true: {},
      false: {},
    },
    isReadOnly: {
      true: {
        cursor: 'default',
        _hover: {borderColor: 'border.emphasized'},
        _focusWithin: {
          borderColor: 'border.emphasized',
          boxShadow: 'none',
          _hover: {borderColor: 'border.emphasized'},
        },
      },
      false: {},
    },
  },
  compoundVariants: [
    {
      hasStartButton: true,
      size: 'sm',
      css: {
        paddingInlineStart: '0',
        // The button's popover anchor; see `inputStyles.iconButton`.
        '& > :first-child': {marginBlock: '-0.5'},
      },
    },
    {
      hasStartButton: true,
      size: 'md',
      css: {
        paddingInlineStart:
          'calc(({sizes.component.md} - {sizes.component.sm}) / 2 - {borderWidths.default})',
      },
    },
    {
      hasStartButton: true,
      size: 'lg',
      css: {
        paddingInlineStart:
          'calc(({sizes.component.lg} - {sizes.component.sm}) / 2 - {borderWidths.default})',
      },
    },
    {
      hasStartIcon: true,
      size: 'sm',
      css: {
        paddingInlineStart:
          'calc(({sizes.component.sm} - {sizes.icon.sm}) / 2 - {borderWidths.default})',
      },
    },
    {
      hasStartIcon: true,
      size: 'md',
      css: {
        paddingInlineStart:
          'calc(({sizes.component.md} - {sizes.icon.sm}) / 2 - {borderWidths.default})',
      },
    },
    {
      hasStartIcon: true,
      size: 'lg',
      css: {
        paddingInlineStart:
          'calc(({sizes.component.lg} - {sizes.icon.sm}) / 2 - {borderWidths.default})',
      },
    },
    {
      status: 'warning',
      isDisabled: true,
      css: {_hover: {borderColor: statusBorderColor.warning}},
    },
    {
      status: 'error',
      isDisabled: true,
      css: {_hover: {borderColor: statusBorderColor.error}},
    },
    {
      status: 'success',
      isDisabled: true,
      css: {_hover: {borderColor: statusBorderColor.success}},
    },
    {
      status: 'warning',
      isReadOnly: true,
      css: {
        _hover: {borderColor: statusBorderColor.warning},
        _focusWithin: {
          borderColor: statusBorderColor.warning,
          boxShadow: 'none',
          _hover: {borderColor: statusBorderColor.warning},
        },
      },
    },
    {
      status: 'error',
      isReadOnly: true,
      css: {
        _hover: {borderColor: statusBorderColor.error},
        _focusWithin: {
          borderColor: statusBorderColor.error,
          boxShadow: 'none',
          _hover: {borderColor: statusBorderColor.error},
        },
      },
    },
    {
      status: 'success',
      isReadOnly: true,
      css: {
        _hover: {borderColor: statusBorderColor.success},
        _focusWithin: {
          borderColor: statusBorderColor.success,
          boxShadow: 'none',
          _hover: {borderColor: statusBorderColor.success},
        },
      },
    },
  ],
  defaultVariants: {
    size: 'md',
    hasStartButton: false,
    hasStartIcon: false,
    isDisabled: false,
    isReadOnly: false,
  },
});

export type InputVariants = RecipeVariantProps<typeof inputRecipe>;

/**
 * Raw control styles so composite inputs (e.g. PinInput's cells) can merge
 * overrides deterministically with `css(inputControlStyles, ...)` instead of
 * relying on stylesheet emission order between conflicting utilities.
 */
export const inputControlStyles = css.raw({
  display: 'block',
  flex: 1,
  minW: 0,
  borderWidth: 0,
  borderStyle: 'none',
  p: 0,
  fontFamily: 'body',
  fontSize: 'md',
  lineHeight: 'normal',
  color: 'fg',
  bg: 'transparent',
  outline: 'none',
  _placeholder: {
    color: 'fg.muted',
  },
  _disabled: {
    cursor: 'not-allowed',
  },
  '&:read-only:not(:disabled)': {
    cursor: 'default',
  },
});

export const inputStyles = {
  clearButton: css({
    marginInlineEnd: '-2',
  }),
  control: css(inputControlStyles),
  /**
   * For `sm` icon buttons inside an input wrapper. They are as tall as an `sm`
   * wrapper, so its border and padding would make them stretch it.
   */
  iconButton: css({
    marginBlock: '-0.5',
  }),
  iconSlot: css({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    color: 'fg.muted',
  }),
} as const;
