/* eslint-disable jsx-a11y-x/no-noninteractive-element-interactions */
'use client';

import {X} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {Button} from 'components/Button';
import {lightboxRecipe} from 'components/Lightbox/Lightbox.recipe';
import {Spinner} from 'components/Spinner';
import useAnnounce from 'hooks/useAnnounce';
import useMergeRefs from 'hooks/useMergeRefs';
import {LayerContext} from 'internal/LayerContext';
import {LogicalChevronEnd, LogicalChevronStart} from 'internal/LogicalChevron';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {useBackdropDismiss} from 'internal/useBackdropDismiss';
import {useEscapeDismiss} from 'internal/useEscapeDismiss';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import {useModalHost} from 'internal/useModalHost';
import {useScrollLock} from 'internal/useScrollLock';
import {inheritanceReset} from 'styled-system/recipes';
import {cx} from 'utils/cx';

export type LightboxMediaType = 'image' | 'pdf' | 'video';

export interface LightboxMedia {
  /**
   * Accessible image alt text, or video or PDF label.
   */
  alt: string;
  /**
   * Optional caption shown below the media.
   */
  caption?: ReactNode;
  /**
   * Optional WebVTT captions source for video media.
   */
  captionsSrc?: string;
  /**
   * Whether the media is still loading, such as while a signed URL is being
   * fetched. A spinner is shown in place of the media.
   * @default false
   */
  isLoading?: boolean;
  /**
   * Media source URL. May be omitted while `isLoading` is true.
   */
  src?: string;
  /**
   * Media type.
   * @default 'image'
   */
  type?: LightboxMediaType;
}

export interface LightboxProps {
  /**
   * Additional CSS class names applied to the dialog.
   */
  className?: string;
  /**
   * Test ID applied to the dialog.
   */
  'data-testid'?: string;
  /**
   * Initial gallery index for uncontrolled usage.
   * @default 0
   */
  defaultIndex?: number;
  /**
   * Whether videos autoplay when opened.
   * @default false
   */
  hasAutoPlay?: boolean;
  /**
   * Whether images can be double-clicked to zoom.
   * @default false
   */
  hasZoom?: boolean;
  /**
   * Controlled gallery index.
   */
  index?: number;
  /**
   * Whether the lightbox is open.
   */
  isOpen: boolean;
  /**
   * Media to display.
   */
  media: LightboxMedia | ReadonlyArray<LightboxMedia>;
  /**
   * Called when gallery index changes.
   */
  onIndexChange?: (index: number) => void;
  /**
   * Called when the lightbox requests an open-state change.
   */
  onOpenChange: (isOpen: boolean) => void;
  /**
   * Ref forwarded to the dialog element.
   */
  ref?: Ref<HTMLDialogElement>;
  /**
   * Inline styles applied to the dialog.
   */
  style?: CSSProperties;
}

function isMediaArray(
  media: LightboxMedia | ReadonlyArray<LightboxMedia>,
): media is ReadonlyArray<LightboxMedia> {
  return Array.isArray(media);
}

/**
 * Fullscreen dialog for viewing image, video, or PDF media, with optional gallery navigation.
 */
export function Lightbox({
  className,
  'data-testid': dataTestId,
  defaultIndex = 0,
  hasAutoPlay = false,
  hasZoom = false,
  index: indexFromProps,
  isOpen,
  media,
  onIndexChange,
  onOpenChange,
  ref,
  style,
}: LightboxProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useModalHost(dialogRef);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<Element | null>(null);
  const [uncontrolledIndex, setUncontrolledIndex] = useState(defaultIndex);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({x: 0, y: 0});
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({x: 0, y: 0, panX: 0, panY: 0});
  const isControlled = indexFromProps !== undefined;
  const index = isControlled ? indexFromProps : uncontrolledIndex;
  const mediaItems: ReadonlyArray<LightboxMedia> = useMemo(
    () => (isMediaArray(media) ? media : [media]),
    [media],
  );
  const currentIndex =
    mediaItems.length === 0
      ? 0
      : Math.min(Math.max(index, 0), mediaItems.length - 1);
  const currentItem =
    mediaItems.length === 0 ? undefined : mediaItems[currentIndex];
  // The closed dialog stays mounted but hidden, which doesn't pause media, so
  // unmount the media to stop playback.
  const isMediaShown = isOpen && currentItem != null;
  const isGallery = mediaItems.length > 1;
  const mediaType = currentItem?.type ?? 'image';
  const isLoading = currentItem?.isLoading === true || currentItem?.src == null;
  const isZoomable = hasZoom && !isLoading && mediaType === 'image';
  // Start each view of an image unzoomed.
  const viewKey = `${isOpen}|${isZoomable}|${currentIndex}|${currentItem?.src ?? ''}`;
  const [previousViewKey, setPreviousViewKey] = useState(viewKey);
  if (viewKey !== previousViewKey) {
    setPreviousViewKey(viewKey);
    setZoom(1);
    setPan({x: 0, y: 0});
  }
  const canPrev = isGallery && currentIndex > 0;
  const canNext = isGallery && currentIndex < mediaItems.length - 1;
  const imageTransform =
    zoom === 1
      ? undefined
      : `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`;
  const cursor = isDragging
    ? 'dragging'
    : isZoomable && zoom > 1
      ? 'zoomed'
      : isZoomable && zoom === 1
        ? 'zoomable'
        : 'default';
  const classes = lightboxRecipe({cursor, isDragging});

  useScrollLock(isOpen);

  const {announce, announcer, clear: clearAnnouncement} = useAnnounce();
  const announcedIndexRef = useRef<number | null>(null);
  const currentAlt = currentItem?.alt;
  // Focus stays on the Previous/Next button while the media swaps, so the new
  // item's alt text is never read. Announce it with its position instead of
  // exposing the visual "3 / 12" counter, which would be read as "3 slash 12".
  // Keyed off the displayed index so controlled galleries announce what is
  // actually shown; opening the lightbox is not itself announced.
  useEffect(() => {
    if (!isOpen || mediaItems.length === 0) {
      announcedIndexRef.current = null;
      clearAnnouncement();
      return;
    }
    const previousIndex = announcedIndexRef.current;
    announcedIndexRef.current = currentIndex;
    if (previousIndex == null || previousIndex === currentIndex) {
      return;
    }
    const position = `${currentIndex + 1} of ${mediaItems.length}`;
    announce(
      currentAlt != null && currentAlt !== ''
        ? `${currentAlt}, ${position}`
        : position,
    );
  }, [
    announce,
    clearAnnouncement,
    currentAlt,
    currentIndex,
    isOpen,
    mediaItems.length,
  ]);

  const setIndex = useCallback(
    (nextIndex: number) => {
      if (!isControlled) {
        setUncontrolledIndex(nextIndex);
      }
      onIndexChange?.(nextIndex);
    },
    [isControlled, onIndexChange],
  );

  useEffect(() => {
    if (!isOpen || !isGallery) {
      return;
    }

    for (const nextIndex of [currentIndex - 1, currentIndex + 1]) {
      if (nextIndex < 0 || nextIndex >= mediaItems.length) {
        continue;
      }
      const item = mediaItems[nextIndex];
      if (
        (item.type ?? 'image') !== 'image' ||
        item.isLoading === true ||
        item.src == null
      ) {
        continue;
      }

      const image = new Image();
      image.src = item.src;
    }
  }, [currentIndex, isGallery, isOpen, mediaItems]);

  useIsomorphicLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog == null) {
      return;
    }
    if (isOpen && !dialog.open) {
      triggerRef.current = document.activeElement;
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
      if (triggerRef.current instanceof HTMLElement) {
        triggerRef.current.focus();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isDragging) {
      return;
    }
    const handlePointerMove = (event: PointerEvent) => {
      setPan({
        x: dragStartRef.current.panX + event.clientX - dragStartRef.current.x,
        y: dragStartRef.current.panY + event.clientY - dragStartRef.current.y,
      });
    };
    const handlePointerUp = () => setIsDragging(false);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging]);

  const close = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);
  const backdropDismiss = useBackdropDismiss<HTMLDialogElement>({
    isBackdropEvent: event => event.target === containerRef.current,
    isEnabled: isOpen,
    onDismiss: close,
  });
  const escapeDismiss = useEscapeDismiss({
    getElement: () => dialogRef.current,
    isEnabled: isOpen,
    onEscape: close,
  });
  const layerContextValue = escapeDismiss.layerContextValue;
  const goPrev = useCallback(() => {
    if (canPrev) {
      setIndex(currentIndex - 1);
    }
  }, [canPrev, currentIndex, setIndex]);
  const goNext = useCallback(() => {
    if (canNext) {
      setIndex(currentIndex + 1);
    }
  }, [canNext, currentIndex, setIndex]);

  const mergedRef = useMergeRefs(ref, dialogRef);
  return (
    <dialog
      aria-label="Media lightbox"
      className={cx(inheritanceReset(), classes.dialog, className)}
      data-testid={dataTestId}
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      onClick={backdropDismiss.onClick}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          goPrev();
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          goNext();
        }
      }}
      onPointerDown={backdropDismiss.onPointerDown}
      ref={mergedRef}
      style={style}>
      <LayerContext value={layerContextValue}>
        <div className={classes.container} ref={containerRef}>
          <div className={classes.close}>
            <Button
              className={classes.controlButton}
              icon={X}
              isIconOnly
              label="Close"
              onClick={close}
            />
          </div>
          {isGallery ? (
            <div className={lightboxRecipe({position: 'prev'}).nav}>
              <Button
                className={classes.controlButton}
                icon={LogicalChevronStart}
                isDisabled={!canPrev}
                isFocusableWhenDisabled
                isIconOnly
                label="Previous"
                onClick={goPrev}
              />
            </div>
          ) : null}
          {isMediaShown ? (
            <div className={classes.mediaGroup}>
              {/* eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- media viewport supports image zoom/pan gestures */}
              <div
                className={classes.mediaWrap}
                onDoubleClick={() => {
                  if (!isZoomable) {
                    return;
                  }
                  setZoom(zoom === 1 ? 2 : 1);
                  setPan({x: 0, y: 0});
                }}
                onPointerDown={event => {
                  if (!isZoomable || zoom <= 1 || event.button !== 0) {
                    return;
                  }
                  setIsDragging(true);
                  dragStartRef.current = {
                    x: event.clientX,
                    y: event.clientY,
                    panX: pan.x,
                    panY: pan.y,
                  };
                }}>
                {isLoading ? (
                  <Spinner
                    aria-label={`Loading ${currentItem.alt}`}
                    size={36}
                    variant="onMedia"
                  />
                ) : mediaType === 'pdf' ? (
                  // An <object> rather than an <iframe>: Chrome refuses to
                  // render PDFs in any sandboxed iframe.
                  <object
                    aria-label={currentItem.alt}
                    className={classes.pdf}
                    data={currentItem.src}
                    type="application/pdf">
                    <a href={currentItem.src} rel="noreferrer" target="_blank">
                      {currentItem.alt}
                    </a>
                  </object>
                ) : mediaType === 'video' ? (
                  // eslint-disable-next-line jsx-a11y-x/media-has-caption -- captions are rendered only when callers provide a real WebVTT source
                  <video
                    aria-label={currentItem.alt}
                    autoPlay={hasAutoPlay}
                    className={classes.video}
                    controls
                    src={currentItem.src}>
                    {currentItem.captionsSrc != null ? (
                      <track
                        kind="captions"
                        label="Captions"
                        src={currentItem.captionsSrc}
                      />
                    ) : null}
                  </video>
                ) : (
                  <img
                    alt={currentItem.alt}
                    className={classes.image}
                    draggable={false}
                    src={currentItem.src}
                    style={{transform: imageTransform}}
                  />
                )}
              </div>
              {isNonEmptyReactNode(currentItem.caption) ? (
                <div className={classes.caption}>{currentItem.caption}</div>
              ) : null}
            </div>
          ) : null}
          {isGallery ? (
            <div className={lightboxRecipe({position: 'next'}).nav}>
              <Button
                className={classes.controlButton}
                icon={LogicalChevronEnd}
                isDisabled={!canNext}
                isFocusableWhenDisabled
                isIconOnly
                label="Next"
                onClick={goNext}
              />
            </div>
          ) : null}
          {isGallery ? (
            <div className={classes.counter}>
              {currentIndex + 1} / {mediaItems.length}
            </div>
          ) : null}
        </div>
        {announcer}
      </LayerContext>
    </dialog>
  );
}

Lightbox.displayName = 'Lightbox';
