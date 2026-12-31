import {sva} from 'styled-system/css';

export const splitterRecipe = sva({
  slots: ['root', 'pane', 'handle'],
  base: {
    root: {
      display: 'flex',
      w: '100%',
      h: '100%',
      minW: 0,
      minH: 0,
      // When every pane has a size, the last one takes up any slack.
      '&:not(:has(> [data-flexible])) > :nth-last-child(2)': {
        flexGrow: 1,
      },
    },
    pane: {
      minW: 0,
      minH: 0,
      overflow: 'auto',
      '&[data-flexible]': {flexGrow: 1, flexBasis: 0},
    },
    // A hairline in the layout, with a wider invisible hit area (`_before`)
    // and a thicker highlight (`_after`) overlapping the panes beside it.
    handle: {
      position: 'relative',
      zIndex: 1,
      flexShrink: 0,
      bg: 'border',
      touchAction: 'none',
      userSelect: 'none',
      _before: {
        content: '""',
        position: 'absolute',
      },
      _after: {
        content: '""',
        position: 'absolute',
        bg: 'transparent',
        transitionDuration: 'fast',
        transitionProperty: 'background-color',
        transitionTimingFunction: 'default',
      },
      _hover: {_after: {bg: 'primary'}},
      _active: {_after: {bg: 'primary'}},
      // The highlight is the focus ring: an outline around a hairline reads as
      // extra lines. The transparent one shows up in forced-colors mode, which
      // drops the highlight.
      _focusVisible: {
        outline: '2px solid transparent',
        _after: {bg: 'primary'},
      },
      // Every pane renders a handle after it; the last has nothing to resize.
      _last: {display: 'none'},
    },
  },
  variants: {
    orientation: {
      horizontal: {
        handle: {
          w: 'token(borderWidths.default)',
          cursor: 'ew-resize',
          _before: {
            insetBlock: 0,
            insetInline: '-4px',
            '@media (pointer: coarse)': {insetInline: '-12px'},
          },
          _after: {insetBlock: 0, insetInline: '-1px'},
        },
      },
      vertical: {
        root: {flexDirection: 'column'},
        handle: {
          h: 'token(borderWidths.default)',
          cursor: 'ns-resize',
          _before: {
            insetInline: 0,
            insetBlock: '-4px',
            '@media (pointer: coarse)': {insetBlock: '-12px'},
          },
          _after: {insetInline: 0, insetBlock: '-1px'},
        },
      },
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
});
