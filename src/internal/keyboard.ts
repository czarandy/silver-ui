'use client';

const specialKeyValues = new Map<string, string>([
  ['backspace', 'Backspace'],
  ['down', 'ArrowDown'],
  ['enter', 'Enter'],
  ['escape', 'Escape'],
  ['left', 'ArrowLeft'],
  ['plus', '+'],
  ['right', 'ArrowRight'],
  ['tab', 'Tab'],
  ['up', 'ArrowUp'],
]);

const punctuationCodes = new Map<string, string>([
  ['Backquote', '`'],
  ['Backslash', '\\'],
  ['BracketLeft', '['],
  ['BracketRight', ']'],
  ['Comma', ','],
  ['Equal', '='],
  ['Minus', '-'],
  ['Period', '.'],
  ['Quote', "'"],
  ['Semicolon', ';'],
  ['Slash', '/'],
]);

export const keyboardModifierTokens = new Set(['alt', 'ctrl', 'mod', 'shift']);

/**
 * Splits the keyboard descriptor vocabulary shared by Kbd and useHotkey.
 */
export function tokenizeKeyboardKeys(keys: string): string[] {
  return keys
    .split('+')
    .map(key => key.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Returns whether the current browser uses Apple keyboard conventions.
 */
export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const userAgentData =
    'userAgentData' in navigator ? navigator.userAgentData : null;
  if (
    userAgentData != null &&
    typeof userAgentData === 'object' &&
    'platform' in userAgentData
  ) {
    const platform =
      typeof userAgentData.platform === 'string'
        ? userAgentData.platform.trim()
        : '';
    if (platform !== '' && platform.toLowerCase() !== 'unknown') {
      return /mac/i.test(platform);
    }
  }
  return /Mac|iPhone|iPad|iPod/.test(navigator.platform);
}

/**
 * Resolves a descriptor's primary-key token to KeyboardEvent.key.
 */
export function getKeyboardEventKey(token: string): string {
  return specialKeyValues.get(token) ?? token;
}

/**
 * Resolves KeyboardEvent.code to the unshifted character that physical key
 * produces on a US layout, or null for keys other than letters, digits, and
 * punctuation.
 */
export function getKeyboardCodeCharacter(code: string): string | null {
  return (
    /^(?:Key|Digit)([A-Z\d])$/.exec(code)?.[1].toLowerCase() ??
    punctuationCodes.get(code) ??
    null
  );
}
