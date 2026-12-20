'use client';

import {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';
import useAnnounce from 'hooks/useAnnounce';

export type ClipboardValue = string | (() => string);

export interface UseClipboardOptions {
  /**
   * Message announced politely after copying succeeds.
   * @default 'Copied'
   */
  copiedMessage?: string;
  /**
   * Message announced assertively when copying fails.
   * @default 'Copy failed'
   */
  errorMessage?: string;
  /**
   * Called after the value is successfully copied.
   */
  onCopy?: () => void;
  /**
   * Called when resolving the value or writing to the clipboard fails.
   */
  onCopyError?: (error: unknown) => void;
  /**
   * Time in milliseconds before the copied state resets.
   * @default 2000
   */
  resetTimeout?: number;
}

export interface UseClipboardResult {
  /**
   * The live regions to render for success and failure announcements.
   */
  announcer: ReactNode;
  /**
   * Resolves and copies a value. Returns whether the copy succeeded.
   */
  copy: (value: ClipboardValue) => Promise<boolean>;
  /**
   * Whether the most recent copy succeeded and its reset timeout is pending.
   */
  isCopied: boolean;
}

/**
 * Copies `text` through the legacy `copy` command. Returns whether it worked.
 *
 * Supplying the data from a `copy` listener, rather than selecting a hidden
 * textarea, leaves focus and the user's selection alone and still works while a
 * modal dialog makes the rest of the page inert.
 */
function copyWithExecCommand(text: string): boolean {
  let hasCopied = false;
  const handleCopy = (event: ClipboardEvent): void => {
    event.clipboardData?.setData('text/plain', text);
    event.preventDefault();
    event.stopPropagation();
    hasCopied = true;
  };
  document.addEventListener('copy', handleCopy, true);
  try {
    // The return value is ignored: WebKit returns false for a copy that worked.
    // A browser that refuses the command never dispatches the event.
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only fallback when the Clipboard API is unavailable
    document.execCommand('copy');
  } catch {
    // Not implemented in this environment.
  } finally {
    document.removeEventListener('copy', handleCopy, true);
  }
  return hasCopied;
}

/**
 * Writes `text` with the Clipboard API, falling back to the `copy` command where
 * the API is missing (insecure contexts) or rejects (a permissions policy).
 */
async function writeToClipboard(text: string): Promise<void> {
  try {
    const clipboard = (navigator as {clipboard?: Clipboard}).clipboard;
    if (clipboard?.writeText == null) {
      throw new Error('Clipboard API is unavailable.');
    }
    await clipboard.writeText(text);
  } catch (error) {
    if (!copyWithExecCommand(text)) {
      throw error;
    }
  }
}

/**
 * Copies text to the clipboard, tracks transient copied state, and announces
 * the result to assistive technology.
 *
 * Render the returned `announcer` for announcements to have any effect. If the
 * component unmounts before a copy settles, the result is not announced, but
 * `onCopy` and `onCopyError` still run.
 */
const useClipboard = ({
  copiedMessage = 'Copied',
  errorMessage = 'Copy failed',
  onCopy,
  onCopyError,
  resetTimeout = 2000,
}: UseClipboardOptions = {}): UseClipboardResult => {
  const [isCopied, setIsCopied] = useState(false);
  const isMountedRef = useRef(false);
  const resetTimeoutRef = useRef<number | null>(null);
  const {announce, announcer} = useAnnounce();

  const clearResetTimeout = useCallback(() => {
    if (resetTimeoutRef.current != null) {
      window.clearTimeout(resetTimeoutRef.current);
      resetTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearResetTimeout();
    };
  }, [clearResetTimeout]);

  const copy = useCallback(
    async (value: ClipboardValue) => {
      try {
        await writeToClipboard(typeof value === 'function' ? value() : value);
      } catch (error) {
        if (isMountedRef.current) {
          clearResetTimeout();
          setIsCopied(false);
          announce(errorMessage, 'assertive');
        }
        onCopyError?.(error);
        return false;
      }

      if (isMountedRef.current) {
        clearResetTimeout();
        setIsCopied(true);
        announce(copiedMessage);
        resetTimeoutRef.current = window.setTimeout(() => {
          setIsCopied(false);
          resetTimeoutRef.current = null;
        }, resetTimeout);
      }
      onCopy?.();
      return true;
    },
    [
      announce,
      clearResetTimeout,
      copiedMessage,
      errorMessage,
      onCopy,
      onCopyError,
      resetTimeout,
    ],
  );

  return {announcer, copy, isCopied};
};

export default useClipboard;
