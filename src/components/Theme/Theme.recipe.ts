import {cva} from 'styled-system/css';

// A Theme that overrides `fonts.body` also applies it as the scope root's
// `font-family`, so plain descendants (a `<div>`, a `<p>`) inherit the same
// font as library typography. It reads the token variable rather than a font
// stack, so mode-aware `themes` values resolve per mode. Themes that leave the
// body font alone set nothing, keeping whatever font the app already inherits.
// The rule ships inside a cascade layer, so a consumer's unlayered `className`
// rule or inline `style` font-family still wins.
export const themeRecipe = cva({
  base: {},
  variants: {
    appliesBodyFont: {
      true: {fontFamily: 'body'},
      false: {},
    },
  },
  defaultVariants: {
    appliesBodyFont: false,
  },
});
