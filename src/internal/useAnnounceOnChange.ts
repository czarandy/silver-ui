'use client';

import {useEffect, useRef, type ReactNode} from 'react';
import useAnnounce from 'hooks/useAnnounce';
import useLatest from 'internal/useLatest';

/**
 * Politely announces `text` to screen readers whenever it changes after the
 * first render. Changing to `undefined` empties the live region, so the same
 * text is announced again when it comes back.
 *
 * Pass `key` to announce only when `key` changes, for text that can also
 * change for reasons not worth announcing.
 *
 * Returns the live regions, which must stay rendered.
 */
const useAnnounceOnChange = (
  text: string | undefined,
  key: number | string | undefined = text,
): ReactNode => {
  const {announce, announcer} = useAnnounce();
  const previousKeyRef = useRef(key);
  const textRef = useLatest(text);

  useEffect(() => {
    if (previousKeyRef.current === key) {
      return;
    }
    previousKeyRef.current = key;
    announce(textRef.current ?? '');
  }, [announce, key, textRef]);

  return announcer;
};

export default useAnnounceOnChange;
