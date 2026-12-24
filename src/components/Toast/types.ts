import type {ReactNode} from 'react';

export type ToastType = 'error' | 'info' | 'success' | 'warning';
export type ToastPosition = 'bottomEnd' | 'bottomStart' | 'topEnd' | 'topStart';
export type ToastCollisionBehavior = 'ignore' | 'overwrite';
export type ToastDismissReason = 'auto' | 'manual';

export interface ToastOptions {
  /**
   * Auto-dismiss duration in milliseconds. The timer pauses while the toast is
   * hovered or focused, and while the window is in the background.
   * @default 5000
   */
  autoHideDuration?: number;
  /**
   * Toast message content.
   */
  body: ReactNode;
  /**
   * Collision behavior when a toast with this unique ID already exists.
   * `'overwrite'` updates that toast in place with these options, keeping
   * focus and restarting its auto-hide timer; `'ignore'` leaves it unchanged.
   * @default 'overwrite'
   */
  collisionBehavior?: ToastCollisionBehavior;
  /**
   * Content rendered at the end of the toast.
   */
  endContent?: ReactNode;
  /**
   * Whether the toast auto-dismisses.
   */
  isAutoHide?: boolean;
  /**
   * Called when the toast is removed. When updates by `uniqueID` pass
   * different callbacks, each is called once, when the toast is removed.
   */
  onHide?: (reason: ToastDismissReason) => void;
  /**
   * Toast tone.
   * @default 'info'
   */
  type?: ToastType;
  /**
   * Unique ID used for deduplication: showing a toast with the ID of one
   * already on screen follows `collisionBehavior`. The dismiss function
   * returned by any of those calls dismisses the toast.
   */
  uniqueID?: string;
}

export type ToastDismissFn = () => void;
export type ShowToastFn = (options: ToastOptions) => ToastDismissFn;

export interface ToastEntry {
  id: string;
  options: ToastOptions;
}
