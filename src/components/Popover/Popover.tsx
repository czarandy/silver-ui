'use client';

import {
  useCallback,
  useRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
  type RefCallback,
  type RefObject,
} from 'react';
import {usePopover, type UsePopoverReturn} from 'components/Popover/usePopover';
import useMergeRefs from 'hooks/useMergeRefs';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {layerPlacementGapRecipe} from 'internal/layerPlacementGap.recipe';
import type {SpacingToken} from 'internal/spacingTokens';
import {toPixelSize, type SizeValue} from 'internal/toPixelSize';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import type {LayerAlignment, LayerPlacement} from 'internal/useLayer';
import {css} from 'styled-system/css';
import {token} from 'styled-system/tokens';
import {cx} from 'utils/cx';

type PopoverAriaTriggerProps = UsePopoverReturn['triggerProps'];

/**
 * Props that make a control open a popover. Spread all of them, including
 * `ref`, onto one focusable control.
 */
export interface PopoverTriggerProps extends PopoverAriaTriggerProps {
  /**
   * Toggles the popover.
   */
  onClick: () => void;
  /**
   * Makes Enter and Space click a control that is not a native button.
   */
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  /**
   * Positions the popover on the control.
   */
  ref: RefCallback<HTMLElement>;
}

export interface PopoverProps {
  /**
   * Alignment along the placement axis.
   * @default 'start'
   */
  alignment?: LayerAlignment;
  /**
   * External trigger element. When provided without children, Popover attaches
   * click and ARIA behavior directly to this element.
   */
  anchorRef?: RefObject<HTMLElement | null>;
  /**
   * Id of the element that names the popover, such as its trigger.
   */
  'aria-labelledby'?: string;
  /**
   * Trigger content. Must contain a `<button>` or `[role="button"]`, or be a
   * function that spreads the props it receives onto the trigger. A function's
   * result is rendered without a wrapper element.
   */
  children?: ReactNode | ((triggerProps: PopoverTriggerProps) => ReactNode);
  /**
   * Additional CSS class names applied to the popover content.
   */
  className?: string;
  /**
   * Label for the hidden close button.
   * @default 'Close popover'
   */
  closeButtonLabel?: string;
  /**
   * Content displayed inside the popover dialog.
   */
  content: ReactNode;
  /**
   * Test ID applied to the popover content.
   */
  'data-testid'?: string;
  /**
   * Preferred initial focus target. Falls back to the first focusable descendant.
   */
  getInitialFocus?: (container: HTMLElement) => HTMLElement | null;
  /**
   * Whether to focus the first focusable item after opening.
   * @default true
   */
  hasAutoFocus?: boolean;
  /**
   * Whether to include a keyboard-accessible close button. In a dialog,
   * this also enables the LayoutHeader close action and marks its title
   * as a dialog focus target. Initial focus follows getInitialFocus.
   * @default true
   */
  hasCloseButton?: boolean;
  /**
   * Id applied to the popover content element. Falls back to a generated id.
   * Supply this when another element needs a stable `aria-controls` reference
   * to the popover.
   */
  id?: string;
  /**
   * Whether clicking outside or pressing Escape closes the popover.
   * @default true
   */
  isDismissable?: boolean;
  /**
   * Whether trigger interactions open the popover.
   * @default true
   */
  isEnabled?: boolean;
  /**
   * When `true`, the popover content is not mounted until it first opens;
   * after that it stays mounted, so state inside the content survives
   * close/reopen exactly as if it were always mounted. Set to `false` when
   * closed content must stay in the accessibility tree or be reachable in the
   * DOM before the first open.
   * @default true
   */
  isLazy?: boolean;
  /**
   * Controlled open state.
   */
  isOpen?: boolean;
  /**
   * Accessible label for the popover dialog. When omitted or blank, the
   * dialog uses its LayoutHeader title if present. Provide a label when
   * hasCloseButton is false or there is no header.
   */
  label?: string;
  /**
   * Gap in pixels between the popover and its trigger along the inline axis
   * (for `start`/`end` placements). Applied as a logical margin so it stays on
   * the trigger-facing side even when the popover flips.
   */
  offsetX?: number;
  /**
   * Gap in pixels between the popover and its trigger along the block axis (for
   * `above`/`below` placements). Applied as a logical margin so it stays on the
   * trigger-facing side even when the popover flips.
   */
  offsetY?: number;
  /**
   * Callback fired when open state changes.
   */
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * Inner padding of the popover content.
   * @default 0
   */
  padding?: SpacingToken;
  /**
   * Position relative to the trigger.
   * @default 'below'
   */
  placement?: LayerPlacement;
  /**
   * Ref forwarded to the popover content element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * ARIA role for the floating content.
   * @default 'dialog'
   */
  role?: 'dialog' | 'menu';
  /**
   * Inline styles applied to the popover content.
   */
  style?: CSSProperties;
  /**
   * Width of the popover content. Numbers are pixels, strings are used as-is.
   */
  width?: SizeValue;
}

const BUTTON_SELECTOR = 'button, [role="button"]';

const styles = {
  anchor: css({
    display: 'inline-flex',
  }),
  content: css({}),
} as const;

function findTriggerButton(element: HTMLElement): HTMLElement | null {
  if (element.matches(BUTTON_SELECTOR)) {
    return element;
  }

  return element.querySelector<HTMLElement>(BUTTON_SELECTOR);
}

function clickOnEnterOrSpace(event: ReactKeyboardEvent<HTMLElement>): void {
  const {currentTarget, key, target} = event;
  if (
    // Keys pressed in a nested control belong to that control.
    target === currentTarget &&
    // Native buttons already turn these keys into clicks.
    currentTarget.tagName !== 'BUTTON' &&
    (key === 'Enter' || key === ' ')
  ) {
    event.preventDefault();
    currentTarget.click();
  }
}

/**
 * A click-triggered floating dialog anchored to a trigger element.
 */
export function Popover({
  anchorRef,
  'aria-labelledby': ariaLabelledby,
  children,
  content,
  placement = 'below',
  alignment = 'start',
  isOpen,
  onOpenChange,
  offsetX,
  offsetY,
  isEnabled = true,
  width,
  label,
  hasCloseButton,
  isDismissable,
  isLazy,
  closeButtonLabel,
  padding,
  ref,
  getInitialFocus,
  hasAutoFocus,
  className,
  style,
  role,
  id,
  'data-testid': dataTestId,
}: PopoverProps): React.JSX.Element {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const isControlled = isOpen !== undefined;
  const isRenderFunction = typeof children === 'function';

  const {
    hide: hidePopover,
    isOpen: isPopoverOpen,
    render: renderPopover,
    show: showPopover,
    toggle: togglePopover,
    triggerProps,
    triggerRef,
  } = usePopover({
    anchorRef,
    'aria-labelledby': ariaLabelledby,
    closeButtonLabel,
    hasAutoFocus,
    getInitialFocus,
    hasCloseButton,
    isDismissable,
    isLazy,
    label,
    layerId: id,
    onHide: () => onOpenChange?.(false),
    onShow: () => onOpenChange?.(true),
    role,
  });

  const mergedWrapperRef = useMergeRefs(wrapperRef, triggerRef);

  const handleTriggerClick = useCallback(() => {
    if (!isEnabled) {
      return;
    }

    togglePopover();
  }, [isEnabled, togglePopover]);

  const handleTriggerKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleTriggerClick();
      }
    },
    [handleTriggerClick],
  );

  // ARIA and listeners are applied imperatively because the trigger button can
  // be any element the consumer renders — nested anywhere inside `children`, or
  // an entirely external element via `anchorRef` — so Popover cannot inject
  // props through JSX. This is safe: React only reconciles attributes present
  // in its own virtual DOM, so it never clobbers these imperatively-set ones on
  // re-render. The only dynamic attribute, `aria-expanded`, stays in sync
  // because `popover.triggerProps` is memoized on the open state, so this
  // callback (and the effect below that re-runs it) re-applies the fresh value
  // on every toggle. Keep `triggerProps` in the dep arrays or that sync breaks.
  const attachTrigger = useCallback(
    (button: HTMLElement) => {
      button.setAttribute('aria-haspopup', triggerProps['aria-haspopup']);
      button.setAttribute(
        'aria-expanded',
        String(triggerProps['aria-expanded']),
      );
      button.setAttribute('aria-controls', triggerProps['aria-controls']);
      button.addEventListener('click', handleTriggerClick);

      const needsKeyDown =
        button.tagName !== 'BUTTON' && button.getAttribute('role') === 'button';
      if (needsKeyDown) {
        button.addEventListener('keydown', handleTriggerKeyDown);
      }

      return () => {
        button.removeAttribute('aria-haspopup');
        button.removeAttribute('aria-expanded');
        button.removeAttribute('aria-controls');
        button.removeEventListener('click', handleTriggerClick);
        if (needsKeyDown) {
          button.removeEventListener('keydown', handleTriggerKeyDown);
        }
      };
    },
    [handleTriggerClick, handleTriggerKeyDown, triggerProps],
  );

  useIsomorphicLayoutEffect(() => {
    // A render function wires its trigger through props instead.
    if (isRenderFunction) {
      return;
    }

    const anchor = anchorRef?.current ?? wrapperRef.current;
    if (anchor == null) {
      return;
    }

    const trigger = findTriggerButton(anchor);
    if (trigger == null || !isEnabled) {
      return;
    }

    return attachTrigger(trigger);
  }, [anchorRef, attachTrigger, isEnabled, isRenderFunction]);

  useIsomorphicLayoutEffect(() => {
    if (!isControlled) {
      return;
    }

    if (isOpen === true && !isPopoverOpen) {
      showPopover();
    } else if (isOpen === false) {
      // Also cancels a show that is still waiting for its anchor.
      hidePopover();
    }
  }, [hidePopover, isControlled, isOpen, isPopoverOpen, showPopover]);

  const widthStyle = width == null ? undefined : {width: toPixelSize(width)};

  const paddingStyle =
    padding != null && padding !== 0
      ? {padding: token(`spacing.${padding}`)}
      : undefined;

  const popoverContent = renderPopover(
    <div
      className={cx(styles.content, className)}
      data-testid={dataTestId}
      ref={ref}
      style={{...paddingStyle, ...widthStyle, ...style}}>
      {content}
    </div>,
    {
      placement,
      alignment,
      offsetX,
      offsetY,
      className: layerPlacementGapRecipe({placement}),
      style: {minWidth: 'anchor-size(width)'},
    },
  );

  if (typeof children === 'function') {
    return (
      <>
        {children({
          ...triggerProps,
          onClick: handleTriggerClick,
          onKeyDown: clickOnEnterOrSpace,
          ref: triggerRef,
        })}
        {popoverContent}
      </>
    );
  }

  if (anchorRef != null && !isNonEmptyReactNode(children)) {
    return <>{popoverContent}</>;
  }

  return (
    <>
      <div className={styles.anchor} ref={mergedWrapperRef}>
        {children}
      </div>
      {popoverContent}
    </>
  );
}

Popover.displayName = 'Popover';
