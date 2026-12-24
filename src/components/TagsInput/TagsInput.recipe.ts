import {sva, type RecipeVariantProps} from 'styled-system/css';

/**
 * Layout styling layered on top of Field's `inputRecipe`. The core input
 * chrome (border, focus ring, status colors) comes from `inputRecipe`; this
 * recipe owns the multi-line wrapper, tag/input slots, and the truncated
 * "+N more" overflow presentation.
 */
export const tagsInputRecipe = sva({
  slots: [
    'wrapper',
    'tag',
    'input',
    'endContent',
    'overflowText',
    'layerPopover',
  ],
  base: {
    wrapper: {
      cursor: 'text',
      flexWrap: 'wrap',
      alignItems: 'center',
      h: 'auto',
    },
    tag: {
      display: 'inline-flex',
      alignItems: 'center',
      flexShrink: 0,
    },
    input: {
      minW: '10',
      flex: '1 1 40px',
    },
    // One unbreakable unit, so its parts never wrap apart, held at the end edge
    // even when the input is hidden and nothing else fills the row.
    endContent: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '2',
      flexShrink: 0,
      marginInlineStart: 'auto',
      _empty: {display: 'none'},
    },
    overflowText: {
      flexShrink: 0,
      whiteSpace: 'nowrap',
      fontSize: 'sm',
      color: 'fg.muted',
      px: '1',
    },
    layerPopover: {
      w: 'anchor-size(width)',
    },
  },
  variants: {
    size: {
      sm: {},
      md: {},
      lg: {},
    },
    // Row gap + vertical padding for wrapped tags. Applied only while not
    // truncated; the size-keyed padding lives in compoundVariants.
    hasTags: {
      true: {},
      false: {},
    },
    // Collapses the wrapper to a single line for the "+N more" presentation.
    isTruncated: {
      true: {wrapper: {flexWrap: 'nowrap', overflow: 'hidden'}},
      false: {},
    },
    // Fixed single-line height. Size-keyed values live in compoundVariants.
    hasFixedHeight: {
      true: {},
      false: {},
    },
    // Hides the text input (when at max entries or in the collapsed view).
    isInputHidden: {
      true: {
        input: {
          position: 'absolute',
          opacity: 0,
          w: 0,
          minW: 0,
          flexBasis: 0,
        },
      },
      false: {},
    },
  },
  compoundVariants: [
    {
      hasTags: true,
      isTruncated: false,
      css: {wrapper: {rowGap: '1', py: '1px'}},
    },
    {size: 'sm', hasFixedHeight: true, css: {wrapper: {h: 'component.sm'}}},
    {size: 'md', hasFixedHeight: true, css: {wrapper: {h: 'component.md'}}},
    {size: 'lg', hasFixedHeight: true, css: {wrapper: {h: 'component.lg'}}},
  ],
  defaultVariants: {
    size: 'md',
    hasTags: false,
    isTruncated: false,
    hasFixedHeight: false,
    isInputHidden: false,
  },
});

export type TagsInputVariants = RecipeVariantProps<typeof tagsInputRecipe>;
