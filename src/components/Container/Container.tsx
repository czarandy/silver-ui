import type {ElementType, HTMLAttributes, ReactNode, Ref} from 'react';
import {containerRecipe} from 'components/Container/Container.recipe';
import {resolvePadding, type PaddingProps} from 'internal/spacingTokens';
import {toPixelSize, type SizeValue} from 'internal/toPixelSize';
import {cx} from 'utils/cx';

export interface ContainerProps
  extends HTMLAttributes<HTMLElement>, PaddingProps {
  /**
   * HTML element to render, such as `main` or `section`.
   * @default 'div'
   */
  as?: ElementType;
  /**
   * Content to constrain.
   */
  children?: ReactNode;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Widest the container grows, including its padding. Numbers are pixels,
   * strings are used as-is. Common widths are 640 for forms and text, 960 for
   * content pages, and 1200 or more for dashboards.
   * @default 960
   */
  maxWidth?: SizeValue;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLElement>;
}

/**
 * Caps the width of its content and centers it horizontally. Fills the
 * available width when there is less room than `maxWidth`.
 */
export function Container({
  as: Element = 'div',
  children,
  className,
  'data-testid': dataTestId,
  maxWidth = 960,
  padding,
  paddingBlock,
  paddingBlockEnd,
  paddingBlockStart,
  paddingInline,
  paddingInlineEnd,
  paddingInlineStart,
  ref,
  style,
  ...htmlProps
}: ContainerProps): React.JSX.Element {
  return (
    <Element
      {...htmlProps}
      className={cx(
        containerRecipe(
          resolvePadding({
            padding,
            paddingBlock,
            paddingBlockEnd,
            paddingBlockStart,
            paddingInline,
            paddingInlineEnd,
            paddingInlineStart,
          }),
        ),
        className,
      )}
      data-testid={dataTestId}
      ref={ref}
      style={{maxWidth: toPixelSize(maxWidth), ...style}}>
      {children}
    </Element>
  );
}

Container.displayName = 'Container';
