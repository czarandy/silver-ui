import {
  paddingBlockEndVariants,
  paddingBlockStartVariants,
  paddingInlineEndVariants,
  paddingInlineStartVariants,
  paddingVariants,
} from 'internal/spacingTokens';
import {cva, type RecipeVariantProps} from 'styled-system/css';

export const containerRecipe = cva({
  base: {
    marginInline: 'auto',
    // Auto margins turn off flex and grid stretching, so without an explicit
    // width the container would shrink to its content inside those parents.
    w: '100%',
    // Lets wide content, such as a table, scroll or truncate inside a flex or
    // grid parent rather than widening the container past it.
    minW: '0',
  },
  variants: {
    padding: paddingVariants,
    paddingBlockEnd: paddingBlockEndVariants,
    paddingBlockStart: paddingBlockStartVariants,
    paddingInlineEnd: paddingInlineEndVariants,
    paddingInlineStart: paddingInlineStartVariants,
  },
});

export type ContainerVariants = RecipeVariantProps<typeof containerRecipe>;
