import {getButtonSurfaceStyles} from 'components/Button/Button.recipe';
import {sva, type RecipeVariantProps} from 'styled-system/css';

export const selectMenuRecipe = sva({
  slots: [
    'menu',
    'option',
    'optionContent',
    'check',
    'iconSlot',
    'sectionHeading',
    'divider',
    'empty',
  ],
  base: {
    menu: {
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5',
      maxH: '80',
      overflowY: 'auto',
      p: '1',
    },
    option: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '2',
      w: 'full',
      px: '2',
      py: '2',
      borderWidth: 0,
      borderRadius: 'md',
      bg: 'transparent',
      color: 'fg',
      cursor: 'pointer',
      fontFamily: 'body',
      textAlign: 'start',
      _hover: {bg: 'bg.subtle'},
      _focusVisible: {
        outlineWidth: 'focus',
        outlineStyle: 'solid',
        outlineColor: 'primary',
        outlineOffset: 'focusOffsetTight',
      },
      '&[aria-disabled="true"]': {
        opacity: 0.5,
        cursor: 'not-allowed',
        // Disabled options stay hoverable so a tooltip can explain why they
        // are unavailable; selection is blocked in the click handler.
        _hover: {bg: 'transparent'},
      },
      '&[data-highlighted]': {
        bg: 'bg.subtle',
      },
      '&[data-selected]': {
        fontWeight: 'medium',
      },
    },
    optionContent: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '2',
      minW: 0,
    },
    check: {
      display: 'inline-flex',
      color: 'primary',
    },
    iconSlot: {
      display: 'inline-flex',
      alignItems: 'center',
      flexShrink: 0,
      color: 'fg.muted',
    },
    sectionHeading: {
      px: '2',
      py: '1',
      color: 'fg.muted',
      fontFamily: 'body',
      fontSize: 'sm',
      fontWeight: 'semibold',
    },
    divider: {
      h: '1px',
      bg: 'border',
      my: '1',
    },
    empty: {
      p: '3',
      textAlign: 'center',
    },
  },
  variants: {
    indicatorPosition: {
      start: {
        option: {justifyContent: 'flex-start'},
        optionContent: {flex: 1},
        // Reserve the indicator column on every row so labels stay aligned
        // whether or not the option is selected.
        check: {flexShrink: 0, w: 'icon.sm', h: 'icon.sm'},
      },
      end: {},
    },
  },
  defaultVariants: {
    indicatorPosition: 'end',
  },
});

export type SelectMenuVariants = RecipeVariantProps<typeof selectMenuRecipe>;

export const selectTriggerRecipe = sva({
  slots: ['wrapper', 'trigger', 'label', 'chevron'],
  base: {
    wrapper: {
      cursor: 'pointer',
    },
    trigger: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '2',
      flex: 1,
      minW: 0,
      p: 0,
      borderWidth: 0,
      bg: 'transparent',
      color: 'inherit',
      cursor: 'pointer',
      fontFamily: 'body',
      outline: 'none',
      textAlign: 'start',
      _disabled: {
        cursor: 'not-allowed',
      },
    },
    label: {
      flex: 1,
      minW: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    chevron: {
      display: 'inline-flex',
      alignItems: 'center',
      flexShrink: 0,
      color: 'fg.muted',
    },
  },
  variants: {
    variant: {
      outline: {},
      ghost: {
        wrapper: {
          borderWidth: 0,
          borderStyle: 'none',
          borderColor: 'transparent',
          transitionProperty: 'background-color, opacity',
          _focusWithin: {
            borderColor: 'transparent',
            boxShadow: 'none',
            outlineWidth: 'focus',
            outlineStyle: 'solid',
            outlineColor: 'primary',
            outlineOffset: 'focusOffsetLoose',
            _hover: {borderColor: 'transparent'},
          },
          ...getButtonSurfaceStyles('ghost'),
        },
      },
      button: {
        wrapper: {
          borderWidth: 0,
          borderStyle: 'none',
          borderColor: 'transparent',
          transitionProperty: 'background-color, opacity',
          _focusWithin: {
            borderColor: 'transparent',
            boxShadow: 'none',
            outlineWidth: 'focus',
            outlineStyle: 'solid',
            outlineColor: 'primary',
            outlineOffset: 'focusOffsetLoose',
            _hover: {borderColor: 'transparent'},
          },
          ...getButtonSurfaceStyles('secondary'),
        },
      },
      // Private to BadgeSelect. The wrapper's surface, height, and text styles
      // come from badgeRecipe rather than inputRecipe.
      badge: {
        wrapper: {
          maxW: 'full',
          transitionProperty: 'filter',
          transitionDuration: 'fast',
          _hover: {filter: 'brightness(0.95)'},
          // Like Button, and unlike the input-style variants, a mouse press
          // shows no ring.
          '&:has(:focus-visible)': {
            outlineWidth: 'focus',
            outlineStyle: 'solid',
            outlineColor: 'primary',
            outlineOffset: 'focusOffsetLoose',
          },
        },
        trigger: {
          fontSize: 'inherit',
          fontWeight: 'inherit',
          // The badge's line height of 1 would clip descenders in the label,
          // which hides its overflow to truncate.
          lineHeight: 'normal',
        },
        // Matches the optical centering of Badge's own label.
        label: {paddingBottom: '1px'},
        chevron: {color: 'inherit'},
      },
    },
    isDisabled: {
      true: {wrapper: {cursor: 'not-allowed'}},
      false: {},
    },
    isReadOnly: {
      true: {
        wrapper: {cursor: 'default'},
        trigger: {cursor: 'default'},
      },
      false: {},
    },
    isPlaceholder: {
      true: {label: {color: 'fg.muted'}},
      false: {},
    },
  },
  compoundVariants: [
    {
      variant: 'badge',
      isDisabled: true,
      css: {wrapper: {opacity: 0.55, _hover: {filter: 'none'}}},
    },
    {
      variant: 'badge',
      isReadOnly: true,
      css: {
        wrapper: {_hover: {filter: 'none'}},
        // Nothing to edit, so it reads as a plain badge.
        chevron: {display: 'none'},
      },
    },
    {
      variant: 'ghost',
      isDisabled: true,
      css: {
        wrapper: {
          _hover: {bg: 'transparent'},
          _active: {bg: 'transparent'},
        },
      },
    },
    {
      variant: 'button',
      isDisabled: true,
      css: {
        wrapper: {
          _hover: {bg: 'surface.gray'},
          _active: {bg: 'surface.gray'},
        },
      },
    },
  ],
  defaultVariants: {
    variant: 'outline',
    isDisabled: false,
    isReadOnly: false,
    isPlaceholder: false,
  },
});

export type SelectTriggerVariants = RecipeVariantProps<
  typeof selectTriggerRecipe
>;

export const selectOptionItemRecipe = sva({
  slots: ['root', 'icon', 'tooltipIcon'],
  base: {
    root: {
      display: 'flex',
      minW: 0,
      px: 0,
      py: 0,
    },
    icon: {
      display: 'inline-flex',
      flexShrink: 0,
      color: 'fg.muted',
    },
    tooltipIcon: {
      display: 'inline-flex',
      flexShrink: 0,
      color: 'fg.muted',
    },
  },
});

export type SelectOptionItemVariants = RecipeVariantProps<
  typeof selectOptionItemRecipe
>;
