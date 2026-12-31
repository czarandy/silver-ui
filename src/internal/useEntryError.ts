'use client';

import {useEffect} from 'react';
import useLatest from 'internal/useLatest';

/**
 * Reports changes to the error of a field's typed entry. Call it with the error
 * a finished entry has, or null if there is none.
 */
export function useEntryError<T extends object>({
  error,
  isFinished = false,
  onAllowed,
  onEntryErrorChange,
}: {
  error: T | null;
  /**
   * Whether the entry is finished. Without an error, new props now allow it.
   */
  isFinished?: boolean;
  onAllowed?: () => void;
  onEntryErrorChange?: (error: T | null) => void;
}): void {
  const latestRef = useLatest({error, onAllowed, onEntryErrorChange});
  // The error is a new object on every render.
  const key = error == null ? null : JSON.stringify(error);
  useEffect(() => {
    if (key != null) {
      latestRef.current.onEntryErrorChange?.(latestRef.current.error);
    }
  }, [key, latestRef]);

  const hasError = error != null;
  useEffect(() => {
    if (hasError) {
      // Also runs when the field unmounts.
      // eslint-disable-next-line silver-ui/exhaustive-deps -- the latest callback is the one to call
      return () => latestRef.current.onEntryErrorChange?.(null);
    }
  }, [hasError, latestRef]);

  const isNewlyAllowed = isFinished && !hasError;
  useEffect(() => {
    if (isNewlyAllowed) {
      latestRef.current.onAllowed?.();
    }
  }, [isNewlyAllowed, latestRef]);
}
