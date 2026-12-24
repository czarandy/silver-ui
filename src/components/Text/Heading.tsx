'use client';

import {
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type JSX,
  type ReactNode,
  type Ref,
} from 'react';
import type {
  TextColor,
  TextDisplay,
  TextWeight,
  TextWordBreak,
  TextWrap,
} from 'components/Text/Text';
import {headingRecipe} from 'components/Text/Text.recipe';
import {getMaxLinesVariant} from 'components/Text/Text.utils';
import {useTruncation} from 'components/Text/useTruncation';
import {useTooltip} from 'components/Tooltip';
import type {TooltipProps} from 'components/Tooltip';
import useMergeRefs from 'hooks/useMergeRefs';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import {cx} from 'utils/cx';

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type HeadingTruncateTooltipPlacement = NonNullable<
  TooltipProps['placement']
>;

type NativeHeadingProps = Omit<
  HTMLAttributes<HTMLHeadingElement>,
  'children' | 'color' | 'style'
>;

export interface HeadingProps extends NativeHeadingProps {
  /**
   * Overrides the exposed heading level. The rendered h1-h6 element follows
   * this value while `level` keeps driving the typography, because browsers and
   * testing tools read the heading level from the element name rather than from
   * `aria-level`.
   */
  accessibilityLevel?: HeadingLevel;
  /**
   * Heading content.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the heading.
   */
  className?: string;
  /**
   * Text color token.
   * @default 'primary'
   */
  color?: TextColor;
  /**
   * Test ID applied to the heading.
   */
  'data-testid'?: string;
  /**
   * Display mode of the heading.
   * @default 'block'
   */
  display?: TextDisplay;
  /**
   * Whether to render text with a strikethrough line.
   * @default false
   */
  hasStrikethrough?: boolean;
  /**
   * Semantic heading level that determines the typography and the rendered
   * h1-h6 element, unless `accessibilityLevel` overrides the element.
   */
  level: HeadingLevel;
  /**
   * Maximum number of visible lines before truncation. 0 disables truncation.
   * Set `display="inline"` on any `Link` inside so it truncates with the text.
   * @default 0
   */
  maxLines?: number;
  /**
   * Ref forwarded to the heading element.
   */
  ref?: Ref<HTMLHeadingElement>;
  /**
   * Inline styles applied to the heading.
   */
  style?: CSSProperties;
  /**
   * CSS text-wrap value.
   */
  textWrap?: TextWrap;
  /**
   * Tooltip placement shown when text is truncated. Set to false to disable.
   * @default 'above'
   */
  truncateTooltip?: false | HeadingTruncateTooltipPlacement;
  /**
   * Font weight override. When omitted, preserves the heading's default weight.
   */
  weight?: TextWeight;
  /**
   * Word-break strategy.
   */
  wordBreak?: TextWordBreak;
}

const levelToElement = {
  1: 'h1',
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
} as const;

function BaseHeading({
  level,
  accessibilityLevel,
  color = 'primary',
  weight,
  display = 'block',
  maxLines: _maxLines,
  truncateTooltip: _truncateTooltip,
  wordBreak: _wordBreak,
  textWrap,
  hasStrikethrough = false,
  children,
  className,
  'data-testid': dataTestId,
  style,
  ref,
  ...props
}: HeadingProps): JSX.Element {
  const Component = levelToElement[accessibilityLevel ?? level];

  return (
    <Component
      {...props}
      className={cx(
        headingRecipe({
          level,
          color,
          weight,
          display,
          textWrap,
          hasStrikethrough,
          maxLines: 'none',
        }),
        className,
      )}
      data-testid={dataTestId}
      ref={ref}
      style={style}>
      {children}
    </Component>
  );
}

function TruncatedHeading({
  level,
  accessibilityLevel,
  color = 'primary',
  weight,
  display: _display,
  maxLines = 1,
  truncateTooltip = 'above',
  wordBreak,
  textWrap,
  hasStrikethrough = false,
  children,
  className,
  'data-testid': dataTestId,
  style,
  ref,
  ...props
}: HeadingProps): JSX.Element {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const truncation = useTruncation({
    maxLines: truncateTooltip === false ? 0 : maxLines,
  });
  const resolvedWordBreak = wordBreak ?? 'break-word';
  const isTooltipEnabled = truncateTooltip !== false && truncation.isTruncated;

  const tooltip = useTooltip({
    placement: truncateTooltip === false ? 'above' : truncateTooltip,
    isEnabled: isTooltipEnabled,
  });

  const tooltipRef = tooltip.ref;
  const tooltipDescribedBy = tooltip.describedBy;

  useIsomorphicLayoutEffect(() => {
    const element = headingRef.current;
    if (element == null) {
      return;
    }

    tooltipRef(element);
    const existing = element.getAttribute('aria-describedby');
    element.setAttribute(
      'aria-describedby',
      [existing, tooltipDescribedBy].filter(Boolean).join(' '),
    );

    return () => {
      tooltipRef(null);
      if (existing != null) {
        element.setAttribute('aria-describedby', existing);
      } else {
        element.removeAttribute('aria-describedby');
      }
    };
  }, [tooltipRef, tooltipDescribedBy]);

  const lineClampStyle: CSSProperties | undefined =
    maxLines > 1 ? {WebkitLineClamp: maxLines} : undefined;
  const Component = levelToElement[accessibilityLevel ?? level];

  const mergedRef = useMergeRefs(ref, truncation.ref, headingRef);
  return (
    <>
      <Component
        {...props}
        className={cx(
          headingRecipe({
            level,
            color,
            weight,
            display: 'block',
            wordBreak: resolvedWordBreak,
            textWrap,
            hasStrikethrough,
            maxLines: getMaxLinesVariant(maxLines),
          }),
          className,
        )}
        data-testid={dataTestId}
        ref={mergedRef}
        style={{...style, ...lineClampStyle}}>
        {children}
      </Component>
      {isTooltipEnabled
        ? tooltip.renderTooltip(truncation.fullText, {
            contentStyle: {
              maxWidth: truncation.elementWidth || undefined,
            },
          })
        : null}
    </>
  );
}

/**
 * Renders a semantic heading element (h1-h6) with typographic styling and optional truncation.
 */
export function Heading(props: HeadingProps): JSX.Element {
  let {maxLines = 0} = props;

  if (process.env.NODE_ENV !== 'production') {
    if (maxLines < 0) {
      throw new Error(
        `Heading: maxLines must be a non-negative integer, received ${maxLines}.`,
      );
    }
  }

  maxLines = Math.max(0, maxLines);

  if (maxLines > 0) {
    return <TruncatedHeading {...props} maxLines={maxLines} />;
  }

  return <BaseHeading {...props} />;
}

Heading.displayName = 'Heading';
