'use client';

import {User} from 'lucide-react';
import type {
  ComponentPropsWithoutRef,
  CSSProperties,
  ReactNode,
  Ref,
} from 'react';
import {useMemo, useState} from 'react';
import {avatarRecipe} from 'components/Avatar/Avatar.recipe';
import {AvatarSizeContext} from 'components/Avatar/AvatarSizeContext';
import {useAvatarGroup} from 'components/AvatarGroup/AvatarGroupContext';
import {Icon} from 'components/Icon';
import {useTooltip} from 'components/Tooltip/useTooltip';
import useMergeRefs from 'hooks/useMergeRefs';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {cx} from 'utils/cx';

const CIRCLE_EDGE_OFFSET_RATIO = (1 - 1 / Math.SQRT2) / 2;
const INITIALS_FONT_SIZE_RATIO = 0.4;
const GRAPHEME_SEGMENTER =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, {granularity: 'grapheme'})
    : undefined;

export type AvatarNamedSize = 'tiny' | 'xsmall' | 'small' | 'medium' | 'large';

export type AvatarNumericSize =
  16 | 20 | 24 | 32 | 36 | 40 | 48 | 60 | 64 | 72 | 96 | 128 | 144 | 180;

export type AvatarSize = AvatarNamedSize | AvatarNumericSize;

export type AvatarShape = 'circle' | 'rounded' | 'square';

export type AvatarColor =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'teal'
  | 'cyan'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'gray';

/**
 * Non-gray hues used when deriving a color from the avatar's name.
 */
const AVATAR_AUTO_COLORS: AvatarColor[] = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'cyan',
  'blue',
  'purple',
  'pink',
];

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Resolve the avatar surface color: an explicit `color` wins, otherwise a hue
 * is derived deterministically from `name`. Falls back to `gray` when there are
 * no initials to color (e.g. the default icon).
 */
function resolveAvatarColor(
  color: AvatarColor | undefined,
  name: string | undefined,
  hasInitials: boolean,
): AvatarColor {
  if (color != null) {
    return color;
  }

  if (hasInitials && name != null) {
    return AVATAR_AUTO_COLORS[hashName(name) % AVATAR_AUTO_COLORS.length];
  }

  return 'gray';
}

/**
 * Resolve an Avatar size token to its pixel size.
 */
export function resolveAvatarSize(size: AvatarSize): number {
  if (typeof size === 'number') {
    return size;
  }

  switch (size) {
    case 'tiny':
      return 20;
    case 'xsmall':
      return 24;
    case 'small':
      return 36;
    case 'medium':
      return 48;
    case 'large':
      return 128;
  }
}

/**
 * Displays a user profile image, initials, or a fallback icon.
 *
 * Unrecognized props (`id`, `tabIndex`, `title`, `data-*`, `aria-*`, event
 * handlers, …) are forwarded to the root `<div>`.
 */
export interface AvatarProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'color'
> {
  /**
   * Accessible text for the avatar image. Defaults to `name`, then "Avatar".
   */
  alt?: string;
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Surface color for the initials/icon fallback, which also drives the text
   * color. When omitted, a hue is derived deterministically from `name`
   * (fallbacks without initials use `gray`).
   */
  color?: AvatarColor;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Image URL to use if `src` fails to load.
   */
  fallbackSrc?: string;
  /**
   * Shows `name` in a tooltip on hover and keyboard focus. Enabling it makes
   * the avatar focusable, so the tooltip is reachable without a pointer.
   * Ignored when there is no `name`.
   * @default false
   */
  hasTooltip?: boolean;
  /**
   * User name used as fallback accessible text and initials. Each initial is
   * a word's first letter, number, or emoji, so punctuation is skipped; a name
   * with none of those shows the default icon.
   */
  name?: string;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Shape of the avatar. Rounded uses the theme's large corner radius.
   * @default 'circle'
   */
  shape?: AvatarShape;
  /**
   * Avatar size. Named sizes map to the same pixel values as the XDS source.
   * Default is `small`.
   */
  size?: AvatarSize;
  /**
   * Primary image URL.
   */
  src?: string;
  /**
   * Corner content, usually an AvatarStatusDot.
   */
  status?: ReactNode;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
}

// A grapheme that can stand as an initial: it starts with a letter, a number,
// or an emoji (flags are pairs of regional indicators). Punctuation and other
// symbols, like the parentheses in "(automation)", never can.
const INITIAL_GRAPHEME_PATTERN =
  /^[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]/u;

function getGraphemes(value: string): Iterable<string> {
  if (GRAPHEME_SEGMENTER == null) {
    return value;
  }

  return Array.from(GRAPHEME_SEGMENTER.segment(value), ({segment}) => segment);
}

/**
 * Returns the word's first grapheme that can stand as an initial, skipping
 * leading punctuation such as quotes and brackets, or '' when it has none.
 */
function getWordInitial(word: string): string {
  for (const grapheme of getGraphemes(word)) {
    if (INITIAL_GRAPHEME_PATTERN.test(grapheme)) {
      return grapheme;
    }
  }

  return '';
}

function getInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .map(getWordInitial)
    .filter(initial => initial !== '');

  if (initials.length <= 1) {
    return (initials[0] ?? '').toUpperCase();
  }

  return `${initials[0]}${initials[initials.length - 1]}`.toUpperCase();
}

export function Avatar({
  alt,
  'aria-describedby': ariaDescribedBy,
  className,
  color,
  'data-testid': dataTestId,
  fallbackSrc,
  hasTooltip = false,
  name,
  ref,
  shape = 'circle',
  size = 'small',
  src,
  style,
  status,
  tabIndex,
  ...rest
}: AvatarProps): React.JSX.Element {
  const avatarGroup = useAvatarGroup();
  const resolvedSize = avatarGroup?.size ?? size;
  const numericSize = useMemo(
    () => resolveAvatarSize(resolvedSize),
    [resolvedSize],
  );
  const initials = name != null ? getInitials(name) : '';
  const showInitials = initials !== '';
  // Gated on the same "name has real content" test as the accessible name, so
  // a whitespace-only name never opens an empty tooltip.
  const isTooltipEnabled = hasTooltip && showInitials;
  const tooltip = useTooltip({isEnabled: isTooltipEnabled});
  const rootRef = useMergeRefs(ref, tooltip.ref);
  const classes = avatarRecipe({
    color: resolveAvatarColor(color, name, showInitials),
    hasInitials: showInitials,
    hasTooltip: isTooltipEnabled,
    is24Px: numericSize === 24,
    isGrouped: avatarGroup != null,
    isLarge: numericSize >= 96,
    shape,
  });
  const normalizedAlt = alt?.trim();
  const accessibleName =
    (normalizedAlt === '' ? undefined : normalizedAlt) ??
    (showInitials ? name : undefined) ??
    'Avatar';
  const describedBy = isTooltipEnabled
    ? [ariaDescribedBy, tooltip.describedBy].filter(Boolean).join(' ')
    : ariaDescribedBy;
  const contentStyle = {
    width: numericSize,
    height: numericSize,
  };
  const fallbackStyle = {
    fontSize: numericSize * INITIALS_FONT_SIZE_RATIO,
  };
  const statusEdgeOffset =
    shape === 'circle' ? numericSize * CIRCLE_EDGE_OFFSET_RATIO : 0;
  const statusStyle = {
    bottom: statusEdgeOffset,
    right: statusEdgeOffset,
    transform: 'translate(50%, 50%)',
  };

  return (
    <AvatarSizeContext value={numericSize}>
      <div
        {...rest}
        aria-describedby={describedBy}
        aria-label={accessibleName}
        className={cx(classes.root, className)}
        data-testid={dataTestId}
        ref={rootRef}
        role="img"
        style={style}
        tabIndex={tabIndex ?? (isTooltipEnabled ? 0 : undefined)}>
        <div className={classes.content} style={contentStyle}>
          <AvatarImage
            classes={classes}
            fallbackSrc={fallbackSrc}
            key={`${src}\0${fallbackSrc}`}
            src={src}>
            {showInitials ? (
              <div className={classes.fallback} style={fallbackStyle}>
                {initials}
              </div>
            ) : (
              <div className={classes.fallback}>
                <Icon
                  icon={User}
                  size={
                    numericSize < 48 ? 'sm' : numericSize < 96 ? 'md' : 'lg'
                  }
                />
              </div>
            )}
          </AvatarImage>
        </div>
        {isNonEmptyReactNode(status) ? (
          <div className={classes.status} style={statusStyle}>
            {status}
          </div>
        ) : null}
      </div>
      {isTooltipEnabled ? tooltip.renderTooltip(name) : null}
    </AvatarSizeContext>
  );
}

function AvatarImage({
  children,
  classes,
  fallbackSrc,
  src,
}: {
  children: ReactNode;
  classes: {image?: string};
  fallbackSrc?: string;
  src?: string;
}): React.JSX.Element {
  const [imageError, setImageError] = useState(false);
  const [fallbackError, setFallbackError] = useState(false);
  const showImage = src != null && src !== '' && !imageError;
  const showFallbackImage =
    !showImage && fallbackSrc != null && fallbackSrc !== '' && !fallbackError;

  if (showImage) {
    return (
      <img
        alt=""
        className={classes.image}
        onError={() => setImageError(true)}
        src={src}
      />
    );
  }

  if (showFallbackImage) {
    return (
      <img
        alt=""
        className={classes.image}
        onError={() => setFallbackError(true)}
        src={fallbackSrc}
      />
    );
  }

  return <>{children}</>;
}

Avatar.displayName = 'Avatar';
