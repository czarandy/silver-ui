import {cva, sva, type RecipeVariantProps} from 'styled-system/css';

/**
 * Group container layout — single element with an orientation variant.
 */
export const radioGroupRecipe = cva({
  base: {
    display: 'flex',
  },
  variants: {
    orientation: {
      vertical: {
        flexDirection: 'column',
        gap: '2',
      },
      horizontal: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: '4',
        rowGap: '2',
      },
    },
  },
  defaultVariants: {
    orientation: 'vertical',
  },
});

export type RadioGroupVariants = RecipeVariantProps<typeof radioGroupRecipe>;

/**
 * Individual radio item — multi-slot recipe for the control, its visual
 * radio circle, the selection dot, and the clickable label.
 */
export const radioGroupItemRecipe = sva({
  slots: ['controlWrap', 'input', 'radio', 'dot', 'label'],
  base: {
    controlWrap: {
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      borderRadius: 'full',
      isolation: 'isolate',
      '&:has(input:focus-visible)': {
        outlineWidth: 'focus',
        outlineStyle: 'solid',
        outlineColor: 'primary',
        outlineOffset: 'focusOffset',
      },
    },
    input: {
      position: 'absolute',
      inset: 0,
      // Safari keeps the native radio's intrinsic size with inset alone.
      // Remove that appearance and fill the displayed control for hit testing.
      appearance: 'none',
      w: 'full',
      h: 'full',
      m: 0,
      p: 0,
      opacity: 0,
      cursor: 'pointer',
      zIndex: 1,
      _disabled: {
        cursor: 'not-allowed',
      },
    },
    radio: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 'default',
      borderStyle: 'solid',
      borderColor: 'border.emphasized',
      borderRadius: 'full',
      bg: 'bg',
      pointerEvents: 'none',
    },
    dot: {
      borderRadius: 'full',
      bg: 'fg.onPrimary',
    },
    // Matches CheckboxInput's label so both controls produce the same line box
    // and their rows end up the same height in a mixed form.
    label: {
      display: 'inline-flex',
      alignItems: 'center',
      cursor: 'pointer',
    },
  },
  variants: {
    // The strut gives the label its first line's baseline even when it starts
    // with an icon. Icons fill the line instead of sitting on the baseline.
    align: {
      center: {},
      start: {},
      'first-line': {
        label: {
          alignItems: 'baseline',
          _before: {content: '" "', whiteSpace: 'pre', w: '0'},
          '& > svg': {alignSelf: 'flex-start', minH: '1lh'},
        },
      },
    },
    // `controlWrap` is sized to the radio itself — no extra ring of space — so
    // the circle sits flush with the row edge exactly like the checkbox box,
    // and the focus ring hugs the same geometry.
    size: {
      sm: {
        controlWrap: {w: '4.5', h: '4.5'},
        radio: {w: '4.5', h: '4.5'},
        dot: {w: '2', h: '2'},
      },
      md: {
        controlWrap: {w: '5.5', h: '5.5'},
        radio: {w: '5.5', h: '5.5'},
        dot: {w: '2.5', h: '2.5'},
      },
      lg: {
        controlWrap: {w: '6.5', h: '6.5'},
        radio: {w: '6.5', h: '6.5'},
        dot: {w: '3', h: '3'},
      },
    },
    isChecked: {
      true: {
        radio: {bg: 'primary', borderColor: 'primary'},
      },
    },
    isDisabled: {
      true: {
        radio: {opacity: 0.55},
        label: {color: 'fg.disabled', cursor: 'not-allowed'},
      },
    },
    isReadOnly: {
      true: {
        input: {cursor: 'default'},
        label: {cursor: 'default'},
      },
      false: {},
    },
  },
  defaultVariants: {
    align: 'center',
    size: 'md',
    isChecked: false,
    isDisabled: false,
    isReadOnly: false,
  },
});

export type RadioGroupItemVariants = RecipeVariantProps<
  typeof radioGroupItemRecipe
>;
