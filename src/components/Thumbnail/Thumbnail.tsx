'use client';

import {ImageIcon, X} from 'lucide-react';
import type {CSSProperties, MouseEvent, Ref} from 'react';
import {Button} from 'components/Button';
import {Icon} from 'components/Icon';
import {Skeleton} from 'components/Skeleton';
import {Spinner} from 'components/Spinner';
import {thumbnailRecipe} from 'components/Thumbnail/Thumbnail.recipe';
import {Tooltip} from 'components/Tooltip';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import useImageLoadState from 'internal/useImageLoadState';
import {cx} from 'utils/cx';

export interface ThumbnailProps {
  /**
   * Alt text describing the image content. Use `label` for a file name or
   * action label shown in the tooltip and button accessible names.
   */
  alt?: string;
  /**
   * Additional CSS class names applied to the root.
   */
  className?: string;
  /**
   * Test ID applied to the root.
   */
  'data-testid'?: string;
  /**
   * Whether the thumbnail is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the thumbnail is loading.
   * @default false
   */
  isLoading?: boolean;
  /**
   * File name or short item label used for the root accessible name, tooltip,
   * and open/remove button labels. When omitted, `alt` is used as a fallback.
   */
  label?: string;
  /**
   * Called when the thumbnail image area is clicked.
   */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Called when the remove button is clicked.
   */
  onRemove?: (event: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Image source.
   */
  src?: string;
  /**
   * Inline styles applied to the root.
   */
  style?: CSSProperties;
}

type ThumbnailClasses = ReturnType<typeof thumbnailRecipe>;

type ThumbnailImageAreaProps = Pick<
  ThumbnailProps,
  'alt' | 'isLoading' | 'onClick' | 'src'
> & {
  accessibleName: string;
  classes: ThumbnailClasses;
  isDisabled: boolean;
};

function ThumbnailImageArea({
  accessibleName,
  alt,
  classes,
  isDisabled,
  isLoading = false,
  onClick,
  src,
}: ThumbnailImageAreaProps): React.JSX.Element {
  const {status, ref: imageRef, onLoad, onError} = useImageLoadState(src ?? '');
  const hasImage = src != null && status !== 'error';
  const isInteractive = onClick != null && !isDisabled && !isLoading;
  const imageContent =
    isLoading && !hasImage ? (
      <Skeleton radius={2} />
    ) : hasImage ? (
      <img
        alt={alt ?? ''}
        className={classes.image}
        key={src}
        onError={onError}
        onLoad={onLoad}
        ref={imageRef}
        src={src}
      />
    ) : (
      <div className={classes.placeholder}>
        <Icon icon={ImageIcon} size="lg" />
      </div>
    );

  return (
    <div className={classes.imageContainer}>
      {isInteractive ? (
        <button
          aria-label={`Open ${accessibleName}`}
          className={classes.imageButton}
          onClick={onClick}
          type="button">
          {imageContent}
        </button>
      ) : (
        imageContent
      )}
      {hasImage ? <div className={classes.insetBorder} /> : null}
      {isLoading && hasImage ? (
        <div className={classes.overlay}>
          <Spinner size="sm" variant="onMedia" />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Square image preview for attachments and media.
 */
export function Thumbnail({
  alt,
  className,
  'data-testid': dataTestId,
  isDisabled = false,
  isLoading = false,
  label,
  onClick,
  onRemove,
  ref,
  src,
  style,
}: ThumbnailProps): React.JSX.Element {
  const accessibleName = label ?? alt ?? 'thumbnail';
  const isInteractive = onClick != null && !isDisabled && !isLoading;
  const classes = thumbnailRecipe({isDisabled, isInteractive});

  const imageArea = (
    <ThumbnailImageArea
      accessibleName={accessibleName}
      alt={alt}
      classes={classes}
      isDisabled={isDisabled}
      isLoading={isLoading}
      onClick={onClick}
      src={src}
    />
  );

  return (
    <div
      aria-busy={isLoading || undefined}
      aria-label={accessibleName}
      className={cx(classes.root, className)}
      data-testid={dataTestId}
      ref={ref}
      role="group"
      style={style}>
      {isNonEmptyReactNode(label) ? (
        <Tooltip content={label}>{imageArea}</Tooltip>
      ) : (
        imageArea
      )}
      {onRemove != null && !isDisabled ? (
        <div className={classes.remove}>
          <Button
            icon={X}
            isIconOnly
            label={`Remove ${accessibleName}`}
            onClick={event => {
              event.stopPropagation();
              onRemove(event as MouseEvent<HTMLButtonElement>);
            }}
            size="sm"
            variant="onSolid"
          />
        </div>
      ) : null}
    </div>
  );
}

Thumbnail.displayName = 'Thumbnail';
