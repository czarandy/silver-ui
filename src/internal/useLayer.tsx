'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
  type RefObject,
} from 'react';
import {ButtonGroupContext} from 'components/ButtonGroup/ButtonGroupContext';
import {
  FieldsetContext,
  useFieldset,
  type FieldsetContextValue,
} from 'components/Fieldset/FieldsetContext';
import {InputGroupContext} from 'components/InputGroup/InputGroupContext';
import {LayerContext} from 'internal/LayerContext';
import {SizeContext} from 'internal/SizeContext';
import {addAnchorName, removeAnchorName} from 'internal/anchorName';
import {LAYER_SPAN_ALL_POSITION_TRY} from 'internal/layerPositionTry';
import {useEscapeDismiss} from 'internal/useEscapeDismiss';
import {layerReset} from 'styled-system/recipes';
import {cx} from 'utils/cx';

// A layer renders inline, so it stays a DOM descendant of any native
// `<fieldset disabled>` around its trigger, and the browser keeps disabling
// the native controls inside it. silver-ui controls in the layer follow suit;
// a read-only fieldset, which the browser does not enforce, stops at the layer.
const DISABLED_FIELDSET_IN_LAYER: FieldsetContextValue = {
  isDisabled: true,
  isReadOnly: false,
};

export type LayerPlacement = 'above' | 'below' | 'start' | 'end';
export type LayerAlignment = 'start' | 'center' | 'end';

export interface ContextRenderProps {
  /**
   * How the layer aligns along the edge it is placed against. `start` and
   * `end` are logical directions that follow the document direction. Defaults
   * to `'center'`.
   */
  alignment?: LayerAlignment;
  /**
   * Hides the layer from assistive technology. Use for purely decorative layers
   * whose content duplicates something the user is already told, so that the
   * layer is not exposed as a child of a role that restricts its children (a
   * `tablist` may only own tabs, for instance).
   */
  'aria-hidden'?: boolean;
  /**
   * Accessible name for the layer element. Roles such as `dialog` are required
   * to have a name, so supply this whenever the layer is given one.
   */
  'aria-label'?: string;
  /**
   * Element rendered for the layer. Use `'span'` when the layer renders where
   * a `<div>` is invalid, such as in a paragraph. Defaults to `'div'`.
   */
  as?: 'div' | 'span';
  /**
   * Additional class name merged onto the layer element.
   */
  className?: string;
  /**
   * Gap in pixels along the inline axis, applied as a margin on the edge facing
   * the trigger (for `start`/`end` placements). Flips with the layer when
   * `position-try` reflects it, so the gap stays between the layer and trigger.
   */
  offsetX?: number;
  /**
   * Gap in pixels along the block axis, applied as a margin on the edge facing
   * the trigger (for `above`/`below` placements). Flips with the layer when
   * `position-try` reflects it, so the gap stays between the layer and trigger.
   */
  offsetY?: number;
  /**
   * Which side of the anchor the layer is placed on. `start` and `end` are
   * logical directions that follow the document direction. Defaults to
   * `'above'`.
   */
  placement?: LayerPlacement;
  /**
   * ARIA role applied to the layer element.
   */
  role?: string;
  /**
   * Additional inline styles merged onto the layer element.
   */
  style?: React.CSSProperties;
}

interface LayerOptions {
  /**
   * Element to position the layer on instead of the trigger. Read on mount and
   * on every `show()`, so showing an open layer again moves it. Falls back to
   * the trigger while empty; with no trigger either, `show()` waits for a
   * render that fills the ref.
   */
  anchorRef?: RefObject<HTMLElement | null>;
  /**
   * Id applied to the layer element. Falls back to a generated id. Supply this
   * when another element needs a stable `aria-controls` reference to the layer.
   */
  id?: string;
  /**
   * When `true`, the layer can be dismissed by clicking outside or pressing
   * Escape (the native `auto` popover behavior). When `false`, it uses `manual`
   * mode and must be hidden programmatically. Defaults to `false`.
   */
  isDismissable?: boolean;
  /**
   * When `true`, registers this layer with the shared Escape-dismiss stack.
   * Defaults to `false`.
   */
  isEscapeDismissEnabled?: boolean;
  /**
   * When `true`, the layer's children are not mounted until it first opens;
   * after that they stay mounted, so state inside the content survives
   * close/reopen exactly as if it were always mounted. The layer element
   * itself always mounts, so trigger wiring (`aria-controls`, anchor
   * positioning) is unaffected. Set to `false` when closed content must stay
   * in the accessibility tree — e.g. a tooltip referenced by
   * `aria-describedby`, whose description screen readers read without ever
   * opening the layer. Defaults to `true`.
   */
  isLazy?: boolean;
  /**
   * Called when this layer is the topmost layer and Escape is pressed. Defaults
   * to hiding the layer.
   */
  onEscape?: () => void;
  /**
   * Called after the layer is hidden, including via light dismiss.
   */
  onHide?: () => void;
  /**
   * Called after the layer is shown.
   */
  onShow?: () => void;
}

type PopoverValue = 'auto' | 'manual' | 'hint' | '';

type LayerElementProps = React.HTMLAttributes<HTMLDivElement> & {
  popover: PopoverValue;
  ref: RefCallback<HTMLElement>;
};

export interface LayerReturn {
  /**
   * CSS anchor name tying the layer to the trigger for positioning.
   */
  anchorId: string;
  /**
   * Hides the layer.
   */
  hide: () => void;
  /**
   * Id of the layer element, matching the value to use for `aria-controls`.
   */
  id: string;
  /**
   * Whether the layer is currently open.
   */
  isOpen: boolean;
  /**
   * Ref callback to attach to the trigger element, which also anchors the
   * layer unless `anchorRef` holds an element.
   */
  ref: RefCallback<HTMLElement>;
  /**
   * Renders the given children inside the layer element.
   */
  render: (children: ReactNode, props?: ContextRenderProps) => ReactNode;
  /**
   * Shows the layer.
   */
  show: () => void;
}

function getPositionArea(
  placement: LayerPlacement = 'above',
  alignment: LayerAlignment = 'center',
): string {
  const placementMap: Record<LayerPlacement, string> = {
    above: 'block-start',
    below: 'block-end',
    start: 'inline-start',
    end: 'inline-end',
  };

  const cssPlacement = placementMap[placement];

  if (placement === 'above' || placement === 'below') {
    if (alignment === 'start') {
      return `${cssPlacement} span-inline-end`;
    }
    if (alignment === 'end') {
      return `${cssPlacement} span-inline-start`;
    }
    return cssPlacement;
  }

  if (alignment === 'start') {
    return `${cssPlacement} span-block-end`;
  }
  if (alignment === 'end') {
    return `${cssPlacement} span-block-start`;
  }
  return `${cssPlacement} center`;
}

/**
 * Fallback positions tried, in order, when the preferred position overflows:
 * the three flips of the preferred position, then the placement's side with
 * the alignment relaxed to span the whole viewport, then the opposite side
 * relaxed the same way. The relaxed options only apply once no flip fits, and
 * keep a layer that is large relative to the space beside its anchor off the
 * anchor instead of being shifted on top of it.
 */
export function getPositionTryFallbacks(placement: LayerPlacement): string {
  const {flip, name} = LAYER_SPAN_ALL_POSITION_TRY[placement];
  return [
    'flip-block',
    'flip-inline',
    'flip-block flip-inline',
    name,
    `${name} ${flip}`,
  ].join(', ');
}

/**
 * Applies the offset as a logical margin on the edge that faces the anchor for
 * the given placement. Using logical margins (rather than `translate`) means the
 * `position-try` flip tactics flip the gap along with the layer, so it stays on
 * the correct side after a flip.
 */
function getOffsetStyle(
  placement: LayerPlacement,
  offsetX?: number,
  offsetY?: number,
): React.CSSProperties {
  const style: React.CSSProperties = {};
  if (offsetY != null) {
    if (placement === 'above') {
      style.marginBlockEnd = `${offsetY}px`;
    } else {
      style.marginBlockStart = `${offsetY}px`;
    }
  }
  if (offsetX != null) {
    if (placement === 'start') {
      style.marginInlineEnd = `${offsetX}px`;
    } else {
      style.marginInlineStart = `${offsetX}px`;
    }
  }
  return style;
}

function isInvalidStateError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'InvalidStateError';
}

export function useLayer({
  anchorRef,
  onShow,
  onHide,
  onEscape,
  isDismissable = false,
  isEscapeDismissEnabled = false,
  isLazy = true,
  id: providedId,
}: LayerOptions = {}): LayerReturn {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const anchorId = `--silver-layer-${id.replace(/:/g, '')}`;
  const [isOpen, setIsOpen] = useState(false);
  const [hasEverOpened, setHasEverOpened] = useState(false);
  const popoverRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const anchorElementRef = useRef<HTMLElement | null>(null);
  const isOpenRef = useRef(false);
  const isAwaitingAnchorRef = useRef(false);
  const showRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelShowRetry = useCallback(() => {
    isAwaitingAnchorRef.current = false;
    if (showRetryRef.current != null) {
      clearTimeout(showRetryRef.current);
      showRetryRef.current = null;
    }
  }, []);

  const setAnchor = useCallback(
    (element: HTMLElement | null) => {
      const previous = anchorElementRef.current;
      if (previous != null && previous !== element) {
        removeAnchorName(previous, anchorId);
      }
      if (element != null) {
        addAnchorName(element, anchorId);
      }
      anchorElementRef.current = element;
    },
    [anchorId],
  );

  const syncAnchor = useCallback(
    () => setAnchor(anchorRef?.current ?? triggerRef.current),
    [anchorRef, setAnchor],
  );

  // Passive, because React attaches an ancestor's ref only after this
  // component's layout effects have run.
  useEffect(() => {
    syncAnchor();
    return () => setAnchor(null);
  }, [setAnchor, syncAnchor]);

  const showLayer = useCallback(
    (isRetryAllowed: boolean) => {
      cancelShowRetry();
      syncAnchor();
      if (popoverRef.current == null) {
        return;
      }

      // Checked again after every render until the ref holds an element.
      if (anchorRef != null && anchorElementRef.current == null) {
        isAwaitingAnchorRef.current = true;
        return;
      }

      if (isOpenRef.current) {
        return;
      }

      try {
        popoverRef.current.showPopover({
          source: triggerRef.current ?? anchorElementRef.current ?? undefined,
        });
      } catch (error) {
        // Chromium 150+ refuses a show while another popover is still showing
        // or hiding. A hide that returns focus to a trigger wakes exactly that:
        // the trigger's tooltip asks to show from its focus handler, inside the
        // hide. Retry once the operation has ended; a hide before then cancels
        // the retry, and a second refusal throws.
        if (!isRetryAllowed || !isInvalidStateError(error)) {
          throw error;
        }
        showRetryRef.current = setTimeout(() => {
          showRetryRef.current = null;
          showLayer(false);
        }, 0);
        return;
      }
      isOpenRef.current = true;
      // Batched with `isOpen`, so lazy children mount in the same commit that
      // opens the layer and open-effects (autofocus) find them mounted.
      setHasEverOpened(true);
      setIsOpen(true);
      onShow?.();
    },
    [anchorRef, cancelShowRetry, onShow, syncAnchor],
  );

  const show = useCallback(() => showLayer(true), [showLayer]);

  // Passive for the same reason as the anchor effect above.
  useEffect(() => {
    if (isAwaitingAnchorRef.current) {
      show();
    }
  }, undefined);

  useEffect(() => cancelShowRetry, [cancelShowRetry]);

  const hide = useCallback(() => {
    cancelShowRetry();
    if (!isOpenRef.current) {
      return;
    }

    popoverRef.current?.hidePopover();
    isOpenRef.current = false;
    setIsOpen(false);
    onHide?.();
  }, [cancelShowRetry, onHide]);

  const ref: RefCallback<HTMLElement> = useCallback(
    element => {
      triggerRef.current = element;
      syncAnchor();
    },
    [syncAnchor],
  );

  const handleToggle = useCallback(
    (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      if (toggleEvent.newState === 'closed' && isOpenRef.current) {
        // An open layer may be waiting to move to an anchor.
        cancelShowRetry();
        isOpenRef.current = false;
        setIsOpen(false);
        onHide?.();
      }
    },
    [cancelShowRetry, onHide],
  );

  // `useEscapeDismiss` reads the enclosing layer from `LayerContext` and adds
  // this layer to the tree under it — even when `isEscapeDismissEnabled` is
  // false. A layer that never handles Escape still has to be positioned in the
  // tree, so that `useIsTopLayer()` calls beneath it can tell whether an
  // Escape-handling layer sits above them.
  const escapeDismiss = useEscapeDismiss({
    getElement: () => popoverRef.current,
    id,
    isEnabled: isOpen && isEscapeDismissEnabled,
    onEscape: onEscape ?? hide,
  });
  const layerContextValue = escapeDismiss.layerContextValue;
  const fieldsetContextValue =
    useFieldset()?.isDisabled === true ? DISABLED_FIELDSET_IN_LAYER : null;

  const popoverRefCallback = useCallback(
    (element: HTMLElement | null) => {
      if (popoverRef.current != null) {
        popoverRef.current.removeEventListener('toggle', handleToggle);
      }

      popoverRef.current = element;

      if (element != null) {
        element.addEventListener('toggle', handleToggle);
      }
    },
    [handleToggle],
  );

  const isContentMounted = !isLazy || hasEverOpened || isOpen;

  const render = useCallback(
    (children: ReactNode, props?: ContextRenderProps) => {
      const placement = props?.placement ?? 'above';
      const alignment = props?.alignment ?? 'center';
      const {as: Element = 'div', offsetX, offsetY} = props ?? {};
      const anchorStyle: React.CSSProperties = {
        border: 'none',
        positionAnchor: anchorId,
        positionArea: getPositionArea(placement, alignment),
        positionTryFallbacks: getPositionTryFallbacks(placement),
      };
      const offsetStyle = getOffsetStyle(placement, offsetX, offsetY);

      const layerProps: LayerElementProps = {
        ref: popoverRefCallback,
        id,
        'aria-hidden': props?.['aria-hidden'],
        'aria-label': props?.['aria-label'],
        role: props?.role,
        popover: isDismissable ? 'auto' : 'manual',
        className: cx(layerReset(), props?.className),
        style: {...anchorStyle, ...offsetStyle, ...props?.style},
      };

      return (
        <Element {...layerProps}>
          <LayerContext value={layerContextValue}>
            <SizeContext value={null}>
              <ButtonGroupContext value={null}>
                <InputGroupContext value={null}>
                  <FieldsetContext value={fieldsetContextValue}>
                    {isContentMounted ? children : null}
                  </FieldsetContext>
                </InputGroupContext>
              </ButtonGroupContext>
            </SizeContext>
          </LayerContext>
        </Element>
      );
    },
    [
      anchorId,
      fieldsetContextValue,
      isContentMounted,
      isDismissable,
      id,
      layerContextValue,
      popoverRefCallback,
    ],
  );

  return useMemo(
    () => ({
      ref,
      anchorId,
      show,
      hide,
      isOpen,
      id,
      render,
    }),
    [ref, anchorId, show, hide, isOpen, id, render],
  );
}
