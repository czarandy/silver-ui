import {fireEvent, render, renderHook, screen} from '@testing-library/react';
import {useRef} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import useHotkey, {
  type HotkeyHandler,
  type UseHotkeyOptions,
} from 'hooks/useHotkey';

function dispatchKey(
  target: EventTarget,
  key: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function Hotkey({
  handler,
  keys = 'k',
  options,
}: {
  handler: HotkeyHandler;
  keys?: string;
  options?: UseHotkeyOptions;
}): null {
  useHotkey(keys, handler, options);
  return null;
}

describe('useHotkey', () => {
  const originalPlatform = navigator.platform;

  afterEach(() => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: originalPlatform,
    });
    vi.restoreAllMocks();
  });

  it('listens on document by default and normalizes case and whitespace', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('  SHIFT + K ', handler));

    fireEvent.keyDown(document, {key: 'K', shiftKey: true});

    expect(handler).toHaveBeenCalledOnce();
  });

  it('ignores keydown events without a string key', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('k', handler, {isEnabledOnFormElements: true}));

    expect(() => document.dispatchEvent(new Event('keydown'))).not.toThrow();
    expect(handler).not.toHaveBeenCalled();
  });

  it('requires bare keys and modifiers to match exactly', () => {
    const bareHandler = vi.fn();
    const modifiedHandler = vi.fn();
    render(
      <>
        <Hotkey handler={bareHandler} />
        <Hotkey handler={modifiedHandler} keys="ctrl+alt+shift+k" />
      </>,
    );

    fireEvent.keyDown(document, {ctrlKey: true, key: 'k'});
    fireEvent.keyDown(document, {
      altKey: true,
      ctrlKey: true,
      key: 'k',
      shiftKey: true,
    });

    expect(bareHandler).not.toHaveBeenCalled();
    expect(modifiedHandler).toHaveBeenCalledOnce();
  });

  it('resolves mod to Command on Apple platforms', () => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: 'MacIntel',
    });
    const handler = vi.fn();
    renderHook(() => useHotkey('mod+k', handler));

    fireEvent.keyDown(document, {ctrlKey: true, key: 'k'});
    fireEvent.keyDown(document, {key: 'k', metaKey: true});

    expect(handler).toHaveBeenCalledOnce();
  });

  it('resolves mod to Control on non-Apple platforms', () => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: 'Win32',
    });
    const handler = vi.fn();
    renderHook(() => useHotkey('mod+k', handler));

    fireEvent.keyDown(document, {key: 'k', metaKey: true});
    fireEvent.keyDown(document, {ctrlKey: true, key: 'k'});

    expect(handler).toHaveBeenCalledOnce();
  });

  describe('keys whose character changes with a modifier', () => {
    const alt = {altKey: true};
    const shift = {shiftKey: true};

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each<[string, string, KeyboardEventInit]>([
      ['alt+a', 'å', {...alt, code: 'KeyA'}],
      ['alt+e', 'Dead', {...alt, code: 'KeyE'}],
      ['alt+1', '¡', {...alt, code: 'Digit1'}],
      ['alt+/', '÷', {...alt, code: 'Slash'}],
      ['alt+l', '@', {...alt, code: 'KeyL'}],
      ['alt+shift+a', 'Å', {...alt, ...shift, code: 'KeyA'}],
      ['mod+alt+k', '˚', {...alt, code: 'KeyK', metaKey: true}],
    ])(
      'matches %s on Apple platforms when the key is %s',
      (keys, key, init) => {
        vi.stubGlobal('navigator', {platform: 'MacIntel'});
        const handler = vi.fn();
        renderHook(() => useHotkey(keys, handler));

        dispatchKey(document, key, init);

        expect(handler).toHaveBeenCalledOnce();
      },
    );

    it.each<[string, string, KeyboardEventInit]>([
      ['?', '?', {...shift, code: 'Slash'}],
      ['?', '?', {code: 'Slash'}],
      ['shift+/', '?', {...shift, code: 'Slash'}],
      ['shift+/', '/', {...shift, code: 'Digit7'}],
      ['shift+1', '!', {...shift, code: 'Digit1'}],
      ['1', '1', {...shift, code: 'Digit1'}],
      ['ctrl+plus', '+', {...shift, code: 'Equal', ctrlKey: true}],
      ['ctrl+shift+/', '?', {...shift, code: 'Slash', ctrlKey: true}],
    ])('matches %s when the key is %s with %j', (keys, key, init) => {
      const handler = vi.fn();
      renderHook(() => useHotkey(keys, handler));

      dispatchKey(document, key, init);

      expect(handler).toHaveBeenCalledOnce();
    });

    it.each<[string, string, string, KeyboardEventInit]>([
      ['/', 'Shift+/ types ?', '?', {...shift, code: 'Slash'}],
      ['1', 'Shift+1 types !', '!', {...shift, code: 'Digit1'}],
      ['shift+?', 'Shift is not held', '?', {code: 'Slash'}],
      ['k', 'Shift is held', 'K', {...shift, code: 'KeyK'}],
      ['enter', 'Shift is held', 'Enter', {...shift, code: 'Enter'}],
      ['?', 'Control is held', '?', {...shift, code: 'Slash', ctrlKey: true}],
      ['alt+a', 'Shift is also held', 'Å', {...alt, ...shift, code: 'KeyA'}],
      ['a', 'Option is held', 'å', {...alt, code: 'KeyA'}],
      ['k', 'Dvorak types t', 't', {code: 'KeyK'}],
      ['shift+/', 'Dvorak types Z', 'Z', {...shift, code: 'Slash'}],
      ['shift+m', 'AZERTY types ?', '?', {...shift, code: 'KeyM'}],
    ])('does not match %s when %s', (keys, _, key, init) => {
      vi.stubGlobal('navigator', {platform: 'MacIntel'});
      const handler = vi.fn();
      renderHook(() => useHotkey(keys, handler));

      dispatchKey(document, key, init);

      expect(handler).not.toHaveBeenCalled();
    });

    it('distinguishes Shift while Command is held on Apple platforms', () => {
      vi.stubGlobal('navigator', {platform: 'MacIntel'});
      const handler = vi.fn();
      const shiftHandler = vi.fn();
      render(
        <>
          <Hotkey handler={handler} keys="mod+/" />
          <Hotkey handler={shiftHandler} keys="mod+shift+/" />
        </>,
      );

      // macOS reports the unshifted character while Command is held.
      const init = {code: 'Slash', metaKey: true};
      const event = dispatchKey(document, '/', init);
      const shiftEvent = dispatchKey(document, '/', {...init, ...shift});

      expect(handler).toHaveBeenCalledExactlyOnceWith(event);
      expect(shiftHandler).toHaveBeenCalledExactlyOnceWith(shiftEvent);
    });

    it('does not match alt by physical key on non-Apple platforms', () => {
      vi.stubGlobal('navigator', {platform: 'Win32'});
      const handler = vi.fn();
      renderHook(() => useHotkey('ctrl+alt+q', handler));

      // AltGr+Q types @ on a German layout.
      dispatchKey(document, '@', {...alt, code: 'KeyQ', ctrlKey: true});

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('client-hints platform detection', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each([
      ['missing hints', undefined, 'MacIntel', true],
      ['missing platform', {}, 'MacIntel', true],
      ['undefined platform', {platform: undefined}, 'MacIntel', true],
      ['null platform', {platform: null}, 'MacIntel', true],
      ['empty platform', {platform: ''}, 'MacIntel', true],
      ['blank platform', {platform: '  \t '}, 'MacIntel', true],
      ['unknown platform', {platform: 'Unknown'}, 'MacIntel', true],
      [
        'normalized unknown platform',
        {platform: ' unknown '},
        'MacIntel',
        true,
      ],
      ['unknown non-Apple platform', {platform: 'Unknown'}, 'Win32', false],
      ['Mac hint', {platform: 'macOS'}, 'Win32', true],
      ['Windows hint', {platform: 'Windows'}, 'MacIntel', false],
      ['Linux hint', {platform: 'Linux'}, 'MacIntel', false],
      ['Android hint', {platform: 'Android'}, 'MacIntel', false],
    ])(
      'uses the correct modifier for %s',
      (_, userAgentData, platform, isApple) => {
        vi.stubGlobal('navigator', {platform, userAgentData});

        const handler = vi.fn();
        renderHook(() => useHotkey('mod+k', handler));

        fireEvent.keyDown(document, {
          ctrlKey: isApple,
          key: 'k',
          metaKey: !isApple,
        });
        expect(handler).not.toHaveBeenCalled();

        const event = dispatchKey(document, 'k', {
          ctrlKey: !isApple,
          metaKey: isApple,
        });
        expect(handler).toHaveBeenCalledExactlyOnceWith(event);
      },
    );
  });

  it.each([
    ['enter', 'Enter'],
    ['backspace', 'Backspace'],
    ['escape', 'Escape'],
    ['tab', 'Tab'],
    ['up', 'ArrowUp'],
    ['down', 'ArrowDown'],
    ['left', 'ArrowLeft'],
    ['right', 'ArrowRight'],
    ['plus', '+'],
  ])('matches the %s special-key alias', (keys, key) => {
    const handler = vi.fn();
    const {unmount} = renderHook(() => useHotkey(keys, handler));

    fireEvent.keyDown(document, {key});

    expect(handler).toHaveBeenCalledOnce();
    unmount();
  });

  it('only prevents default for accepted matches when requested', () => {
    const handler = vi.fn();
    renderHook(() =>
      useHotkey('k', handler, {
        hasPreventDefault: true,
      }),
    );

    const wrongEvent = dispatchKey(document, 'j');
    const match = dispatchKey(document, 'k');

    expect(wrongEvent.defaultPrevented).toBe(false);
    expect(match.defaultPrevented).toBe(true);
    expect(handler).toHaveBeenCalledWith(match);
  });

  it('leaves matched events unsuppressed by default', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('k', handler));

    const event = dispatchKey(document, 'k');

    expect(event.defaultPrevented).toBe(false);
    expect(handler).toHaveBeenCalledOnce();
  });

  it('leaves repeat and default-prevented policy to the handler', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('k', handler));

    const preventedEvent = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'k',
    });
    preventedEvent.preventDefault();
    document.dispatchEvent(preventedEvent);
    const repeatEvent = dispatchKey(document, 'k', {repeat: true});

    expect(handler.mock.calls).toEqual([[preventedEvent], [repeatEvent]]);
  });

  it('always ignores native composition and Safari keyCode 229 events', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('k', handler, {hasPreventDefault: true}));

    const composingEvent = dispatchKey(document, 'k', {isComposing: true});
    const safariEvent = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'k',
    });
    Object.defineProperty(safariEvent, 'keyCode', {value: 229});
    document.dispatchEvent(safariEvent);

    expect(handler).not.toHaveBeenCalled();
    expect(composingEvent.defaultPrevented).toBe(false);
    expect(safariEvent.defaultPrevented).toBe(false);
  });

  it('ignores form controls, editable content, and textbox roles by default', () => {
    const handler = vi.fn();
    render(
      <>
        <Hotkey handler={handler} />
        <input aria-label="input" />
        <select aria-label="select" />
        <textarea aria-label="textarea" />
        <div contentEditable suppressContentEditableWarning>
          <span data-testid="editable-child">Editable</span>
        </div>
        <div role="textbox">
          <span data-testid="textbox-child">Textbox</span>
        </div>
      </>,
    );

    for (const target of [
      screen.getByRole('textbox', {name: 'input'}),
      screen.getByRole('combobox', {name: 'select'}),
      screen.getByRole('textbox', {name: 'textarea'}),
      screen.getByTestId('editable-child'),
      screen.getByTestId('textbox-child'),
    ]) {
      fireEvent.keyDown(target, {key: 'k'});
    }

    expect(handler).not.toHaveBeenCalled();
  });

  it('can be enabled on form elements', () => {
    const handler = vi.fn();
    render(
      <>
        <Hotkey handler={handler} options={{isEnabledOnFormElements: true}} />
        <input aria-label="input" />
      </>,
    );

    fireEvent.keyDown(screen.getByRole('textbox', {name: 'input'}), {key: 'k'});

    expect(handler).toHaveBeenCalledOnce();
  });

  it('supports window and ref targets', () => {
    const windowHandler = vi.fn();
    const refHandler = vi.fn();

    const targetRef = {current: null as HTMLDivElement | null};
    function StableFixture(): React.JSX.Element {
      useHotkey('r', refHandler, {target: targetRef});
      return <div data-testid="target" ref={targetRef} />;
    }

    render(
      <>
        <Hotkey handler={windowHandler} keys="w" options={{target: 'window'}} />
        <StableFixture />
      </>,
    );

    fireEvent.keyDown(window, {key: 'w'});
    fireEvent.keyDown(screen.getByTestId('target'), {key: 'r'});

    expect(windowHandler).toHaveBeenCalledOnce();
    expect(refHandler).toHaveBeenCalledOnce();
  });

  it('re-resolves ref targets that mount conditionally or change', () => {
    const handler = vi.fn();
    function Fixture({
      target,
    }: {
      target: 'first' | 'second';
    }): React.JSX.Element {
      const firstRef = useRef<HTMLDivElement>(null);
      const secondRef = useRef<HTMLDivElement>(null);
      useHotkey('k', handler, {
        target: target === 'second' ? secondRef : firstRef,
      });
      return (
        <>
          <div data-testid="first" ref={firstRef} />
          {target === 'second' ? (
            <div data-testid="second" ref={secondRef} />
          ) : null}
        </>
      );
    }

    const {rerender} = render(<Fixture target="first" />);
    const first = screen.getByTestId('first');
    fireEvent.keyDown(first, {key: 'k'});
    rerender(<Fixture target="second" />);
    fireEvent.keyDown(first, {key: 'k'});
    fireEvent.keyDown(screen.getByTestId('second'), {key: 'k'});

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('uses the latest handler and options after rerender', () => {
    const firstHandler = vi.fn();
    const nextHandler = vi.fn();
    const {rerender} = render(
      <Hotkey handler={firstHandler} options={{hasPreventDefault: false}} />,
    );

    fireEvent.keyDown(document, {key: 'k'});
    rerender(
      <Hotkey handler={nextHandler} options={{hasPreventDefault: true}} />,
    );
    const event = dispatchKey(document, 'k');

    expect(firstHandler).toHaveBeenCalledOnce();
    expect(nextHandler).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(true);
  });

  it('cleans up on disable and unmount', () => {
    const handler = vi.fn();
    const {rerender, unmount} = render(
      <Hotkey handler={handler} options={{isEnabled: true}} />,
    );

    fireEvent.keyDown(document, {key: 'k'});
    rerender(<Hotkey handler={handler} options={{isEnabled: false}} />);
    fireEvent.keyDown(document, {key: 'k'});
    rerender(<Hotkey handler={handler} options={{isEnabled: true}} />);
    fireEvent.keyDown(document, {key: 'k'});
    unmount();
    fireEvent.keyDown(document, {key: 'k'});

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it.each(['', 'mod+shift'])(
    'rejects descriptors without a primary key',
    keys => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => renderHook(() => useHotkey(keys, vi.fn()))).toThrow(
        'must include exactly one non-modifier key',
      );

      errorSpy.mockRestore();
    },
  );

  it('rejects descriptors with multiple primary keys', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useHotkey('g+i', vi.fn()))).toThrow(
      'key sequences are not supported',
    );

    errorSpy.mockRestore();
  });
});
