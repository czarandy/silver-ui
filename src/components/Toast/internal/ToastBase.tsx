/* eslint-disable jsx-a11y-x/no-static-element-interactions */
'use client';
import {X} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {Button} from 'components/Button';
import {toastRecipe} from 'components/Toast/Toast.recipe';
import type {ToastDismissReason, ToastType} from 'components/Toast/types';
import useMergeRefs from 'hooks/useMergeRefs';
import {nowMonotonicMilliseconds} from 'internal/time';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import useLatest from 'internal/useLatest';
import {useWindowHasFocus} from 'internal/useWindowHasFocus';
import {cx} from 'utils/cx';

export interface ToastProps {
  /**
   * Custom data attributes applied to the toast.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Auto-dismiss duration in milliseconds. The timer pauses while the toast is
   * hovered or focused, and while the window is in the background.
   */
  autoHideDuration: number;
  /**
   * Toast message content.
   */
  body: ReactNode;
  /**
   * Additional CSS class names applied to the toast.
   */
  className?: string;
  /**
   * Test ID applied to the toast.
   */
  'data-testid'?: string;
  /**
   * Content rendered before the dismiss button.
   */
  endContent?: ReactNode;
  /**
   * Whether the toast auto-dismisses.
   */
  isAutoHide: boolean;
  /**
   * Whether the toast is exiting.
   * @default false
   */
  isExiting?: boolean;
  /**
   * Whether the toast auto-dismiss timer is paused by its container.
   * @default false
   */
  isPaused?: boolean;
  /**
   * Called when the toast should be dismissed.
   */
  onDismiss: (reason: ToastDismissReason) => void;
  /**
   * Ref forwarded to the toast element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Inline styles applied to the toast.
   */
  style?: CSSProperties;
  /**
   * Toast tone.
   */
  type: ToastType;
}

type PauseReason = 'external' | 'focus' | 'hover';

const assertiveTypes: Partial<Record<ToastType, true>> = {
  error: true,
  warning: true,
};

interface ToastBaseProps extends ToastProps {
  /**
   * Called when the focused control was removed and focus is now outside the
   * toast, which fires no blur event.
   */
  onFocusLost?: () => void;
  /**
   * Changing this restarts the auto-hide timer, as `ToastViewport` does when
   * a toast is updated in place.
   * @default 0
   */
  revision?: number;
}

/**
 * The toast implementation behind the public `Toast`, plus the props only
 * `ToastViewport` uses.
 */
export function ToastBase({
  autoHideDuration,
  body,
  className,
  'data-testid': dataTestId,
  endContent,
  isAutoHide,
  isExiting = false,
  isPaused = false,
  onDismiss: onDismissFromProps,
  onFocusLost,
  ref,
  revision = 0,
  style,
  type,
  ...dataAttributes
}: ToastBaseProps): React.JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);
  const dismissButtonRef = useRef<HTMLElement>(null);
  const lastFocusedRef = useRef<Element | null>(null);
  const mergedRef = useMergeRefs(rootRef, ref);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const remainingRef = useRef(autoHideDuration);
  const pauseReasonsRef = useRef<Set<PauseReason>>(new Set());
  const isTimerPausedRef = useRef(false);
  const onDismissRef = useLatest(onDismissFromProps);
  const windowHasFocus = useWindowHasFocus();
  // A toast must not expire while the user is away and cannot see it.
  const isExternallyPaused = isPaused || !windowHasFocus;

  const startTimer = useCallback(() => {
    if (!isAutoHide) {
      return;
    }
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
    }
    startedAtRef.current = nowMonotonicMilliseconds();
    timerRef.current = setTimeout(
      () => onDismissRef.current('auto'),
      remainingRef.current,
    );
  }, [isAutoHide]);

  const updatePausedState = useCallback(() => {
    const shouldPauseTimer = pauseReasonsRef.current.size > 0;
    if (!isAutoHide || shouldPauseTimer === isTimerPausedRef.current) {
      return;
    }
    isTimerPausedRef.current = shouldPauseTimer;
    if (shouldPauseTimer) {
      if (timerRef.current != null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (startedAtRef.current != null) {
        remainingRef.current = Math.max(
          remainingRef.current -
            (nowMonotonicMilliseconds() - startedAtRef.current),
          1000,
        );
      }
    } else {
      startTimer();
    }
  }, [isAutoHide, startTimer]);

  const addPauseReason = useCallback(
    (reason: PauseReason) => {
      pauseReasonsRef.current.add(reason);
      updatePausedState();
    },
    [updatePausedState],
  );

  const removePauseReason = useCallback(
    (reason: PauseReason) => {
      pauseReasonsRef.current.delete(reason);
      updatePausedState();
    },
    [updatePausedState],
  );

  const handleBlurCapture = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const nextFocusedElement = event.relatedTarget;
      if (
        nextFocusedElement instanceof Node &&
        event.currentTarget.contains(nextFocusedElement)
      ) {
        return;
      }
      lastFocusedRef.current = null;
      removePauseReason('focus');
    },
    [removePauseReason],
  );

  // Removing the focused element fires no blur React can see, so focus would
  // fall to the body, for instance when an update drops the control the user
  // was on. Keep it in the toast, on the dismiss button, unless something else
  // has already taken it.
  useIsomorphicLayoutEffect(() => {
    const lastFocused = lastFocusedRef.current;
    const root = rootRef.current;
    if (lastFocused == null || root == null || root.contains(lastFocused)) {
      return;
    }
    lastFocusedRef.current = null;
    const {activeElement, body} = root.ownerDocument;
    if (activeElement == null || activeElement === body) {
      dismissButtonRef.current?.focus({preventScroll: true});
    } else if (!root.contains(activeElement)) {
      removePauseReason('focus');
      onFocusLost?.();
    }
  });

  useEffect(() => {
    remainingRef.current = autoHideDuration;
    isTimerPausedRef.current = false;
    startTimer();
    updatePausedState();
    return () => {
      if (timerRef.current != null) {
        clearTimeout(timerRef.current);
      }
    };
  }, [autoHideDuration, revision, startTimer, updatePausedState]);

  useEffect(() => {
    if (isExternallyPaused) {
      addPauseReason('external');
    } else {
      removePauseReason('external');
    }
  }, [addPauseReason, isExternallyPaused, removePauseReason]);

  const classes = toastRecipe({type, isExiting});

  return (
    <div
      {...dataAttributes}
      aria-atomic="true"
      aria-live={assertiveTypes[type] ? 'assertive' : 'polite'}
      className={cx(classes.root, className)}
      data-testid={dataTestId}
      onBlurCapture={handleBlurCapture}
      onFocusCapture={event => {
        lastFocusedRef.current = event.target;
        addPauseReason('focus');
      }}
      onMouseEnter={() => addPauseReason('hover')}
      onMouseLeave={() => removePauseReason('hover')}
      ref={mergedRef}
      role={assertiveTypes[type] ? 'alert' : 'status'}
      style={style}>
      <div className={classes.inner}>
        <div className={classes.content}>{body}</div>
        <div className={classes.end}>
          {endContent}
          <Button
            icon={X}
            isIconOnly
            label="Dismiss notification"
            onClick={() => onDismissRef.current('manual')}
            ref={dismissButtonRef}
            size="sm"
            variant="onSolid"
          />
        </div>
      </div>
    </div>
  );
}

ToastBase.displayName = 'ToastBase';
