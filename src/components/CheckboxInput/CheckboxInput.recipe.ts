import {sva, type RecipeVariantProps} from 'styled-system/css';

// Both marked states paint the same filled box; only the glyph inside differs.
const markedBox = {bg: 'primary', borderColor: 'primary'};

export const checkboxInputRecipe = sva({
  slots: [
    'root',
    'item',
    'boxWrap',
    'input',
    'box',
    'icon',
    'labelGroup',
    'labelTooltip',
    'label',
  ],
  base: {
    root: {
      display: 'flex',
      flexDirection: 'column',
    },
    boxWrap: {
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    input: {
      position: 'absolute',
      inset: 0,
      // Safari keeps the native checkbox's intrinsic size with inset alone.
      // Remove that appearance and fill the displayed box for hit testing.
      appearance: 'none',
      w: 'full',
      h: 'full',
      opacity: 0,
      cursor: 'pointer',
      _disabled: {
        cursor: 'not-allowed',
      },
    },
    box: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 'default',
      borderStyle: 'solid',
      borderColor: 'border.emphasized',
      borderRadius: 'sm',
      bg: 'bg',
      color: 'fg.onPrimary',
      pointerEvents: 'none',
      _peerFocusVisible: {
        outlineWidth: 'focus',
        outlineStyle: 'solid',
        outlineColor: 'primary',
        outlineOffset: 'focusOffset',
      },
    },
    icon: {
      w: '70%',
      h: '70%',
    },
    label: {
      display: 'inline-flex',
      alignItems: 'center',
      cursor: 'pointer',
    },
    // Holds the label and the info button beside it.
    labelGroup: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '1',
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
        labelGroup: {alignItems: 'baseline'},
        // Centers the button on the line the same way. The negative margin
        // keeps the strut from making the button taller than its icon.
        labelTooltip: {
          _before: {
            content: '" "',
            whiteSpace: 'pre',
            w: '0',
            my: '-2',
            fontFamily: 'body',
            fontSize: 'md',
            lineHeight: 'normal',
          },
        },
      },
    },
    size: {
      sm: {box: {w: '4.5', h: '4.5'}},
      md: {box: {w: '5.5', h: '5.5'}},
      lg: {box: {w: '6.5', h: '6.5'}},
    },
    mark: {
      none: {},
      // The lucide Check glyph's stroke sits above the middle of its viewBox,
      // so the checked mark needs an optical nudge down to read as centered.
      // The nudge belongs to this glyph alone — the spacing scale bottoms out
      // at 0.5 (2px), so there is no token for it.
      check: {box: markedBox, icon: {mt: '1px'}},
      // The Minus bar is already on the viewBox's center line; nudging it
      // would push it off the box's center instead of onto it.
      indeterminate: {box: markedBox},
    },
    isDisabled: {
      true: {
        box: {opacity: 0.55},
        label: {cursor: 'not-allowed'},
      },
      false: {},
    },
    isReadOnly: {
      true: {
        input: {cursor: 'default'},
        label: {cursor: 'default'},
      },
      false: {},
    },
    isItemContentHidden: {
      true: {
        item: {
          // Item normally separates the control and content by 8px. When all
          // of that content is visually hidden, retaining the gap offsets the
          // visible checkbox inside intrinsically sized layouts.
          '&&': {gap: '0'},
        },
      },
      false: {},
    },
  },
  defaultVariants: {
    align: 'center',
    size: 'md',
    mark: 'none',
    isDisabled: false,
    isItemContentHidden: false,
    isReadOnly: false,
  },
});

export type CheckboxInputVariants = RecipeVariantProps<
  typeof checkboxInputRecipe
>;
