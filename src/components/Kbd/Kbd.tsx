'use client';

import {
  useMemo,
  useSyncExternalStore,
  type CSSProperties,
  type Ref,
} from 'react';
import {kbdRecipe} from 'components/Kbd/Kbd.recipe';
import {isApplePlatform, tokenizeKeyboardKeys} from 'internal/keyboard';
import {cx} from 'utils/cx';

export type KbdSize = 'sm' | 'md' | 'lg';

export interface KbdProps {
  /**
   * Indicates whether the element is exposed to the accessibility API. Set
   * this when the shortcut is already announced elsewhere, such as by an
   * `aria-keyshortcuts` attribute on the control it belongs to.
   */
  'aria-hidden'?: boolean;
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Keyboard shortcut string. Use "+" to separate keys.
   *
   * Special keys: mod, ctrl, alt, shift, meta, enter, backspace, escape, tab,
   * up, down, left, right, plus.
   *
   * Modifiers render as symbols on Apple platforms and as text elsewhere.
   * `meta` is display-only; `useHotkey` does not support it.
   */
  keys: string;
  /**
   * Ref forwarded to the root element.
   */
  ref?: Ref<HTMLElement>;
  /**
   * Size of the key badges.
   *
   * @default 'md'
   */
  size?: KbdSize;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
}

const keyDisplay = new Map<string, string>([
  ['alt', 'Alt'],
  ['backspace', '⌫'],
  ['ctrl', 'Ctrl'],
  ['down', '↓'],
  ['enter', '↵'],
  ['escape', 'Esc'],
  ['left', '←'],
  ['meta', 'Win'],
  ['mod', 'Ctrl'],
  ['plus', '+'],
  ['right', '→'],
  ['shift', 'Shift'],
  ['tab', '⇥'],
  ['up', '↑'],
]);

const appleKeyDisplay = new Map<string, string>([
  ...keyDisplay,
  ['alt', '⌥'],
  ['ctrl', '⌃'],
  ['meta', '⌘'],
  ['mod', '⌘'],
  ['shift', '⇧'],
]);

const keyLabel = new Map<string, string>([
  ['alt', 'Alt'],
  ['backspace', 'Backspace'],
  ['ctrl', 'Control'],
  ['down', 'Down Arrow'],
  ['enter', 'Enter'],
  ['escape', 'Escape'],
  ['left', 'Left Arrow'],
  ['meta', 'Windows'],
  ['mod', 'Control'],
  ['plus', 'Plus'],
  ['right', 'Right Arrow'],
  ['shift', 'Shift'],
  ['tab', 'Tab'],
  ['up', 'Up Arrow'],
]);

const appleKeyLabel = new Map<string, string>([
  ...keyLabel,
  ['meta', 'Command'],
  ['mod', 'Command'],
]);

const subscribePlatform = (): (() => void) => () => {};

function getServerSnapshot(): boolean {
  return false;
}

function useIsMac(): boolean {
  return useSyncExternalStore(
    subscribePlatform,
    isApplePlatform,
    getServerSnapshot,
  );
}

function getKeyDisplay(key: string, isMac: boolean): string {
  return (isMac ? appleKeyDisplay : keyDisplay).get(key) ?? key.toUpperCase();
}

function getKeyLabel(key: string, isMac: boolean): string {
  return (isMac ? appleKeyLabel : keyLabel).get(key) ?? key.toUpperCase();
}

/**
 * Displays keyboard shortcuts as styled key badges.
 */
export function Kbd({
  'aria-hidden': ariaHidden,
  className,
  'data-testid': dataTestId,
  keys,
  ref,
  size = 'md',
  style,
}: KbdProps): React.JSX.Element {
  const isMac = useIsMac();
  const {keyedParts, ariaLabel} = useMemo(() => {
    const parts = tokenizeKeyboardKeys(keys);

    if (process.env.NODE_ENV !== 'production' && parts.length === 0) {
      throw new Error(
        'Kbd: `keys` prop resolved to zero keys. Check the value passed to `keys`.',
      );
    }

    const keyCounts = new Map<string, number>();
    return {
      keyedParts: parts.map(key => {
        const count = (keyCounts.get(key) ?? 0) + 1;
        keyCounts.set(key, count);
        return {id: `${key}-${count}`, display: getKeyDisplay(key, isMac)};
      }),
      ariaLabel: parts.map(key => getKeyLabel(key, isMac)).join('+'),
    };
  }, [keys, isMac]);

  const classes = kbdRecipe({size});

  return (
    <kbd
      aria-hidden={ariaHidden}
      aria-label={ariaLabel}
      className={cx(classes.root, className)}
      data-testid={dataTestId}
      ref={ref}
      role="img"
      style={style}>
      {keyedParts.map(part => (
        <kbd className={classes.key} key={part.id}>
          {part.display}
        </kbd>
      ))}
    </kbd>
  );
}

Kbd.displayName = 'Kbd';
