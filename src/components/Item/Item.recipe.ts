import type {SpacingToken} from 'internal/spacingTokens';
import {sva, type RecipeVariantProps} from 'styled-system/css';

const paddingVariants = {
  0: {root: {p: '0'}},
  0.5: {root: {p: '0.5'}},
  1: {root: {p: '1'}},
  1.5: {root: {p: '1.5'}},
  2: {root: {p: '2'}},
  3: {root: {p: '3'}},
  4: {root: {p: '4'}},
  5: {root: {p: '5'}},
  6: {root: {p: '6'}},
  8: {root: {p: '8'}},
  10: {root: {p: '10'}},
} as const satisfies Record<SpacingToken, {root: {p: string}}>;

// Gives a slot the label's baseline: an invisible space in the label's
// typography, centered in the slot like the slot's content. Baseline-aligning
// the slot with the label then puts the slot's center level with the center of
// the label's first line, and a slot taller than that line moves the text down.
// It is a space because an accessible name trims it, unlike a zero-width space.
const firstLineStrut = {
  _before: {
    content: '" "',
    whiteSpace: 'pre',
    w: '0',
    fontFamily: 'body',
    fontSize: 'md',
    lineHeight: 'normal',
  },
} as const;

export const itemRecipe = sva({
  slots: [
    'root',
    'leadingContent',
    'interactiveContent',
    'content',
    'textContent',
    'text',
    'startContent',
    'endContent',
    'endContentInline',
    'labelRow',
    'trailingContent',
  ],
  base: {
    root: {
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      gap: '2',
      textAlign: 'start',
      borderRadius: 'md',
    },
    leadingContent: {
      display: 'inline-flex',
      alignItems: 'center',
      flexShrink: 0,
    },
    interactiveContent: {
      cursor: 'inherit',
      color: 'inherit',
      display: 'flex',
      alignItems: 'center',
      gap: '2',
      flex: 1,
      minW: 0,
      textAlign: 'start',
      textDecoration: 'none',
    },
    content: {
      display: 'flex',
      alignItems: 'center',
      gap: '2',
      flex: 1,
      minW: 0,
      textAlign: 'start',
    },
    textContent: {
      display: 'flex',
      flexDirection: 'column',
      flex: 1,
      minW: 0,
    },
    startContent: {
      display: 'inline-flex',
      flexShrink: 0,
    },
    endContent: {
      display: 'inline-flex',
      alignItems: 'center',
      flexShrink: 0,
      marginInlineStart: 'auto',
    },
    endContentInline: {
      display: 'inline-flex',
      alignItems: 'center',
      flexShrink: 0,
    },
    labelRow: {
      display: 'flex',
      alignItems: 'center',
      gap: '2',
    },
    trailingContent: {
      display: 'inline-flex',
      alignItems: 'center',
      flexShrink: 0,
    },
  },
  variants: {
    padding: paddingVariants,
    align: {
      center: {},
      start: {
        root: {alignItems: 'flex-start'},
        interactiveContent: {alignItems: 'flex-start'},
        content: {alignItems: 'flex-start'},
        labelRow: {alignItems: 'flex-start'},
      },
      'first-line': {
        root: {alignItems: 'baseline'},
        interactiveContent: {alignItems: 'baseline'},
        content: {alignItems: 'baseline'},
        labelRow: {alignItems: 'baseline'},
        leadingContent: firstLineStrut,
        startContent: {alignItems: 'center', ...firstLineStrut},
        endContent: firstLineStrut,
        endContentInline: firstLineStrut,
        trailingContent: firstLineStrut,
      },
    },
    isInteractive: {
      true: {
        root: {
          cursor: 'pointer',
          transitionProperty: 'background-color',
          transitionDuration: 'fast',
          transitionTimingFunction: 'default',
          // Identify the action by its content, even when a link adapter wraps
          // the anchor or does not forward its className.
          '& :focus-visible:has(> [data-item-action-content])': {
            outline: 'none',
          },
          // :where() keeps the old `&:has(:focus-visible)` specificity
          // (0,2,0); :not() leaves the ring to a nested Item's own root.
          '&:has(:focus-visible > :where([data-item-action-content])):not(:where(:has([data-item-root] :focus-visible)))':
            {
              outlineWidth: 'focus',
              outlineStyle: 'solid',
              outlineColor: 'primary',
              outlineOffset: 'focusOffset',
            },
        },
      },
      false: {},
    },
    isHighlighted: {
      true: {root: {bg: 'bg.subtle'}},
      false: {},
    },
    isSelected: {
      true: {root: {bg: 'bg.subtle'}},
      false: {},
    },
    // Dims only the item's own content. Controls in the other slots stay
    // operable and own their disabled state, so they must not look disabled.
    isDisabled: {
      true: {
        root: {cursor: 'not-allowed'},
        startContent: {opacity: 0.5},
        text: {opacity: 0.5},
      },
      false: {},
    },
    // The end content moves to its own line, at the trailing edge, when the
    // row is too narrow for it beside 12rem of text. It wraps from whichever
    // row holds it: the content wrapper, or the root when it is hoisted.
    hasWrappingEndContent: {
      true: {
        root: {flexWrap: 'wrap'},
        content: {flexWrap: 'wrap'},
        interactiveContent: {flex: '1 1 12rem'},
        textContent: {flex: '1 1 12rem'},
      },
      false: {},
    },
  },
  compoundVariants: [
    {
      isInteractive: true,
      isDisabled: false,
      css: {
        root: {
          _hover: {bg: 'bg.subtle'},
          _active: {bg: 'bg.hover'},
        },
      },
    },
  ],
  defaultVariants: {
    padding: 2,
    align: 'center',
    isInteractive: false,
    isHighlighted: false,
    isSelected: false,
    isDisabled: false,
    hasWrappingEndContent: false,
  },
});

export type ItemVariants = RecipeVariantProps<typeof itemRecipe>;
