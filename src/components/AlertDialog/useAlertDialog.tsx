'use client';

import {useCallback, useState, type ReactNode} from 'react';
import {
  AlertDialogBase,
  type AlertDialogProps,
} from 'components/AlertDialog/AlertDialog';

export type AlertDialogOptions = Omit<
  AlertDialogProps,
  'isOpen' | 'onOpenChange'
>;

export interface UseAlertDialogReturn {
  /**
   * Render this element in your tree.
   */
  element: ReactNode;
  /**
   * Hide the current alert dialog.
   */
  hide: () => void;
  /**
   * Whether the alert dialog is open.
   */
  isOpen: boolean;
  /**
   * Show an alert dialog with the provided options.
   */
  show: (options: AlertDialogOptions) => void;
}

export function useAlertDialog(): UseAlertDialogReturn {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<AlertDialogOptions | null>(null);

  const [revision, setRevision] = useState(0);

  const show = useCallback((nextOptions: AlertDialogOptions) => {
    setOptions(nextOptions);
    setRevision(previous => previous + 1);
    setIsOpen(true);
  }, []);
  const hide = useCallback(() => {
    setIsOpen(false);
    setOptions(null);
  }, []);

  const element: ReactNode =
    options == null ? null : (
      <AlertDialogBase
        {...options}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        revision={revision}
      />
    );

  return {element, hide, isOpen, show};
}
