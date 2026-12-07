import {sva, type RecipeVariantProps} from 'styled-system/css';

export const infoTipRecipe = sva({
  slots: ['trigger', 'layer', 'content'],
  base: {
    trigger: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      m: 0,
      p: 0,
      borderWidth: 0,
      borderRadius: 'full',
      bg: 'transparent',
      color: 'fg.muted',
      cursor: 'pointer',
      verticalAlign: 'middle',
      _hover: {
        color: 'fg',
      },
      _expanded: {
        color: 'fg',
      },
      _focusVisible: {
        outlineWidth: 'focus',
        outlineStyle: 'solid',
        outlineColor: 'primary',
        outlineOffset: 'focusOffset',
      },
      // On touch screens the icon alone is too small a target. Growing the
      // button's own box (rather than an overflowing hit area) keeps the
      // target from overlapping the label or control beside it, and reaches
      // the 24px WCAG 2.5.8 minimum.
      '@media (pointer: coarse)': {
        minW: '6',
        minH: '6',
      },
    },
    // Matches the Tooltip surface, so a previewed InfoTip reads as a tooltip.
    layer: {
      bg: 'fg',
      color: 'bg',
      borderRadius: 'md',
      fontFamily: 'body',
      fontSize: 'sm',
      fontWeight: 'normal',
      lineHeight: 'normal',
      boxShadow: 'md',
      '--silver-text-color': 'currentColor',
      '--silver-text-color-muted':
        'color-mix(in srgb, currentColor 70%, transparent)',
    },
    content: {
      px: '2',
      py: '1',
      maxW: 'xs',
      wordBreak: 'break-word',
    },
  },
});

export type InfoTipVariants = RecipeVariantProps<typeof infoTipRecipe>;
