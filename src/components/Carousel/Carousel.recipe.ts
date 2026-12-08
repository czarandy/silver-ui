import {gapVariants, type SpacingToken} from 'internal/spacingTokens';
import {sva, type RecipeVariantProps} from 'styled-system/css';

// The edge fade is a mask on the viewport, so it fades the slides themselves
// rather than painting a color over them and works on any background.
const FADE = 'token(spacing.6)';
const fadeToStart = `linear-gradient(to right, transparent, black ${FADE})`;
const fadeToEnd = `linear-gradient(to left, transparent, black ${FADE})`;
const fadeBoth = `linear-gradient(to right, transparent, black ${FADE}, black calc(100% - ${FADE}), transparent)`;

const gapSlotVariants = {
  0: {viewport: gapVariants[0]},
  0.5: {viewport: gapVariants[0.5]},
  1: {viewport: gapVariants[1]},
  1.5: {viewport: gapVariants[1.5]},
  2: {viewport: gapVariants[2]},
  3: {viewport: gapVariants[3]},
  4: {viewport: gapVariants[4]},
  5: {viewport: gapVariants[5]},
  6: {viewport: gapVariants[6]},
  8: {viewport: gapVariants[8]},
  10: {viewport: gapVariants[10]},
} as const satisfies Record<SpacingToken, unknown>;

// Inline padding is mirrored into scroll-padding so a snapped slide lines up
// with the padded content edge instead of the viewport edge. Literal values:
// Panda only extracts what it can see in this file.
const paddingSlotVariants = {
  0: {viewport: {paddingInline: '0', scrollPaddingInline: '0'}},
  0.5: {viewport: {paddingInline: '0.5', scrollPaddingInline: '0.5'}},
  1: {viewport: {paddingInline: '1', scrollPaddingInline: '1'}},
  1.5: {viewport: {paddingInline: '1.5', scrollPaddingInline: '1.5'}},
  2: {viewport: {paddingInline: '2', scrollPaddingInline: '2'}},
  3: {viewport: {paddingInline: '3', scrollPaddingInline: '3'}},
  4: {viewport: {paddingInline: '4', scrollPaddingInline: '4'}},
  5: {viewport: {paddingInline: '5', scrollPaddingInline: '5'}},
  6: {viewport: {paddingInline: '6', scrollPaddingInline: '6'}},
  8: {viewport: {paddingInline: '8', scrollPaddingInline: '8'}},
  10: {viewport: {paddingInline: '10', scrollPaddingInline: '10'}},
} as const satisfies Record<SpacingToken, unknown>;

export const carouselRecipe = sva({
  slots: [
    'root',
    'stage',
    'viewport',
    'slide',
    'nav',
    'navPill',
    'footer',
    'pagination',
    'dot',
    'counter',
  ],
  base: {
    root: {
      display: 'flex',
      flexDirection: 'column',
      gap: '2',
      minW: 0,
      maxW: '100%',
    },
    stage: {
      position: 'relative',
      display: 'flex',
      minW: 0,
      borderRadius: 'md',
      // The viewport is the tab stop, but its edge-fade mask would hide a
      // ring drawn on the viewport itself, so the stage draws it.
      '&:has(> [data-carousel-viewport]:focus-visible)': {
        outlineWidth: 'focus',
        outlineStyle: 'solid',
        outlineColor: 'primary',
        outlineOffset: 'focusOffset',
      },
    },
    viewport: {
      display: 'flex',
      flex: 1,
      minW: 0,
      overflowX: 'auto',
      overflowY: 'hidden',
      // A horizontal swipe that runs past either end stays in the carousel
      // instead of triggering the browser's back/forward gesture.
      overscrollBehaviorX: 'contain',
      scrollbarWidth: 'none',
      scrollBehavior: 'smooth',
      outline: 'none',
      '&::-webkit-scrollbar': {display: 'none'},
      '@media (prefers-reduced-motion: reduce)': {
        scrollBehavior: 'auto',
      },
    },
    slide: {
      display: 'flex',
      flexShrink: 0,
      minW: 0,
      scrollSnapAlign: 'start',
      '& > *': {flex: 1, minW: 0},
    },
    nav: {
      position: 'absolute',
      insetBlock: 0,
      display: 'flex',
      alignItems: 'center',
      // Clicks between the pill and the edge reach the slides underneath.
      pointerEvents: 'none',
      opacity: 1,
      transitionProperty: 'opacity',
      transitionDuration: 'fast',
      transitionTimingFunction: 'default',
      '@media (prefers-reduced-motion: reduce)': {
        transitionDuration: '0s',
      },
    },
    // A surface behind the ghost button so it reads over any slide content;
    // its overflow clip rounds the button's hover fill.
    navPill: {
      display: 'flex',
      pointerEvents: 'auto',
      bg: 'bg',
      borderRadius: 'full',
      boxShadow: 'overlay',
      overflow: 'hidden',
    },
    footer: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '3',
    },
    pagination: {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: '0.5',
    },
    dot: {
      // The visible dot is the ::before; the button around it keeps a
      // comfortable hit target.
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      w: '5',
      h: '5',
      p: 0,
      borderWidth: 0,
      borderRadius: 'full',
      bg: 'transparent',
      cursor: 'pointer',
      _before: {
        content: '""',
        display: 'block',
        w: '2',
        h: '2',
        borderRadius: 'full',
        bg: 'border.emphasized',
        transitionProperty: 'background-color, transform',
        transitionDuration: 'fast',
        transitionTimingFunction: 'default',
        '@media (prefers-reduced-motion: reduce)': {
          transitionDuration: '0s',
        },
      },
      _hover: {
        _before: {bg: 'fg.muted'},
      },
      '&[aria-current="true"]': {
        _before: {bg: 'primary', transform: 'scale(1.25)'},
      },
      _focusVisible: {
        outlineWidth: 'focus',
        outlineStyle: 'solid',
        outlineColor: 'primary',
        outlineOffset: '-2px',
      },
    },
    counter: {
      fontFamily: 'body',
      fontSize: 'sm',
      color: 'fg.muted',
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap',
    },
  },
  variants: {
    gap: gapSlotVariants,
    padding: paddingSlotVariants,
    hasSnap: {
      true: {viewport: {scrollSnapType: 'x mandatory'}},
      false: {},
    },
    edgeFade: {
      none: {},
      start: {
        viewport: {
          maskImage: fadeToStart,
          _rtl: {maskImage: fadeToEnd},
        },
      },
      end: {
        viewport: {
          maskImage: fadeToEnd,
          _rtl: {maskImage: fadeToStart},
        },
      },
      both: {viewport: {maskImage: fadeBoth}},
    },
    navPosition: {
      start: {nav: {insetInlineStart: '2'}},
      end: {nav: {insetInlineEnd: '2'}},
    },
    isNavHidden: {
      true: {nav: {opacity: 0}, navPill: {pointerEvents: 'none'}},
      false: {},
    },
  },
  defaultVariants: {
    gap: 2,
    hasSnap: true,
    edgeFade: 'none',
    isNavHidden: false,
  },
});

export type CarouselVariants = RecipeVariantProps<typeof carouselRecipe>;
