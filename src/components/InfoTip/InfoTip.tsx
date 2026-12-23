'use client';

import {Info} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {Icon, type IconSize} from 'components/Icon';
import {infoTipRecipe} from 'components/InfoTip/InfoTip.recipe';
import useAnnounce from 'hooks/useAnnounce';
import useMergeRefs from 'hooks/useMergeRefs';
import {layerPlacementGapRecipe} from 'internal/layerPlacementGap.recipe';
import {useHoverLayer} from 'internal/useHoverLayer';
import type {LayerAlignment, LayerPlacement} from 'internal/useLayer';
import {cx} from 'utils/cx';

export type InfoTipSize = IconSize;

export interface InfoTipProps {
  /**
   * Custom data attributes applied to the button.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Cross-axis alignment of the help relative to the button.
   * @default 'center'
   */
  alignment?: LayerAlignment;
  /**
   * Additional CSS class names applied to the button.
   */
  className?: string;
  /**
   * The help shown beside the button. Keep it short and non-interactive: it
   * is announced to screen readers as plain text when pinned.
   */
  content: ReactNode;
  /**
   * Test ID applied to the button.
   */
  'data-testid'?: string;
  /**
   * Accessible name of the button.
   * @default 'More information'
   */
  label?: string;
  /**
   * Preferred placement of the help relative to the button.
   * @default 'above'
   */
  placement?: LayerPlacement;
  /**
   * Ref forwarded to the button.
   */
  ref?: Ref<HTMLButtonElement>;
  /**
   * Size of the info icon.
   * @default 'sm'
   */
  size?: InfoTipSize;
  /**
   * Inline styles applied to the button.
   */
  style?: CSSProperties;
}

const classes = infoTipRecipe();

function getPlainText(element: HTMLElement | null): string {
  return element?.textContent.replace(/\s+/g, ' ').trim() ?? '';
}

/**
 * An info-icon button that explains the element beside it. Hovering or
 * focusing it previews the help; pressing it pins the help open until Escape,
 * a second press, a press elsewhere, or focus leaving the button. Pinning
 * announces the help to screen readers.
 */
export function InfoTip({
  alignment = 'center',
  className,
  content,
  'data-testid': dataTestId,
  label = 'More information',
  placement = 'above',
  ref,
  size = 'sm',
  style,
  ...dataAttributes
}: InfoTipProps): React.JSX.Element {
  const [isPinned, setIsPinned] = useState(false);
  const isPinnedRef = useRef(false);
  const isHoveringContentRef = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const {announce, announcer, clear} = useAnnounce();

  // Runs on every hide. A help hidden under the pointer (by Escape, say) may
  // never get its mouseleave, so the hover flag is reset here too.
  const unpin = useCallback(() => {
    isPinnedRef.current = false;
    isHoveringContentRef.current = false;
    setIsPinned(false);
    clear();
  }, [clear]);

  const hoverLayer = useHoverLayer({
    focusTrigger: 'always',
    hideDelay: 100,
    // Escape closes the help — previewed or pinned — before any layer it sits
    // in, such as a dialog.
    isEscapeDismissEnabled: true,
    // The pinned help is announced from the content's text, so it has to be
    // mounted when the press lands.
    isLazy: false,
    // Only keyboard focus previews. A mouse press focuses the button too, and
    // the click that follows pins the help anyway.
    onFocusIn: event => (event.target as HTMLElement).matches(':focus-visible'),
    onFocusOut: () => {
      // A press on the help itself moves focus off the button; keep it open.
      if (isHoveringContentRef.current) {
        return false;
      }
      isPinnedRef.current = false;
      return true;
    },
    onHide: unpin,
    shouldHide: () => !isPinnedRef.current && !isHoveringContentRef.current,
  });

  const {clearTimeouts, hide, show, triggerRef} = hoverLayer;
  const mergedRef = useMergeRefs(hoverLayer.ref, ref);

  const dismiss = useCallback(() => {
    clearTimeouts();
    unpin();
    hide();
  }, [clearTimeouts, hide, unpin]);

  const handleClick = () => {
    if (isPinnedRef.current) {
      dismiss();
      return;
    }

    clearTimeouts();
    isPinnedRef.current = true;
    setIsPinned(true);
    show();
    const text = getPlainText(contentRef.current);
    if (text !== '') {
      announce(text);
    }
  };

  useEffect(() => {
    if (!isPinned) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        triggerRef.current?.contains(target) === true ||
        contentRef.current?.contains(target) === true
      ) {
        return;
      }
      dismiss();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () =>
      document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [dismiss, isPinned, triggerRef]);

  return (
    <>
      <button
        {...dataAttributes}
        aria-expanded={isPinned}
        aria-label={label}
        className={cx(classes.trigger, className)}
        data-testid={dataTestId}
        onClick={handleClick}
        ref={mergedRef}
        style={style}
        type="button">
        <Icon icon={Info} size={size} />
      </button>
      {hoverLayer.layer.render(
        // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- hover only keeps the help open while the pointer is over it (WCAG 1.4.13); it is not an interaction
        <div
          className={classes.content}
          onMouseEnter={() => {
            isHoveringContentRef.current = true;
            clearTimeouts();
          }}
          onMouseLeave={() => {
            isHoveringContentRef.current = false;
            hoverLayer.scheduleHide();
          }}
          ref={contentRef}>
          {content}
        </div>,
        {
          alignment,
          // Screen readers get the help from the live region when it is
          // pinned; exposing the visual copy too would read it twice.
          'aria-hidden': true,
          className: cx(classes.layer, layerPlacementGapRecipe({placement})),
          placement,
        },
      )}
      {announcer}
    </>
  );
}

InfoTip.displayName = 'InfoTip';
