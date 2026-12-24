import {render, screen} from '@testing-library/react';
import {renderToString} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Kbd} from 'components/Kbd/Kbd';

describe('Kbd', () => {
  const originalPlatform = navigator.platform;

  afterEach(() => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: originalPlatform,
    });
  });

  it('renders a single key', () => {
    render(<Kbd keys="k" />);

    expect(screen.getByText('K').tagName).toBe('KBD');
  });

  it.each([
    ['__proto__', '__PROTO__'],
    ['constructor', 'CONSTRUCTOR'],
    ['custom-key', 'CUSTOM-KEY'],
  ])('renders %s with literal text and an accessible name', (keys, label) => {
    const {rerender} = render(<Kbd keys={keys} />);

    expect(screen.getByRole('img', {name: label})).toHaveTextContent(label);

    rerender(<Kbd keys={`shift+${keys}`} />);

    expect(screen.getByRole('img', {name: `Shift+${label}`})).toHaveTextContent(
      `Shift${label}`,
    );
  });

  it('renders multiple keys separated by plus signs', () => {
    render(<Kbd keys="mod+k" />);

    expect(screen.getByText('Ctrl')).toBeInTheDocument();
    expect(screen.getByText('K')).toBeInTheDocument();
  });

  it('renders mod as command on Mac platforms', () => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: 'MacIntel',
    });

    render(<Kbd keys="mod" />);

    expect(screen.getByText('⌘')).toBeInTheDocument();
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

        render(<Kbd keys="mod+k" />);

        expect(
          screen.getByRole('img', {name: isApple ? 'Command+K' : 'Control+K'}),
        ).toHaveTextContent(isApple ? '⌘K' : 'CtrlK');
      },
    );
  });

  it.each([
    ['ctrl', 'MacIntel', '⌃', 'Control'],
    ['alt', 'MacIntel', '⌥', 'Alt'],
    ['shift', 'MacIntel', '⇧', 'Shift'],
    ['meta', 'MacIntel', '⌘', 'Command'],
    ['ctrl', 'Win32', 'Ctrl', 'Control'],
    ['alt', 'Win32', 'Alt', 'Alt'],
    ['shift', 'Win32', 'Shift', 'Shift'],
    ['meta', 'Win32', 'Win', 'Windows'],
  ])('renders %s on %s as %s', (keys, platform, display, label) => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: platform,
    });

    render(<Kbd keys={keys} />);

    expect(screen.getByRole('img', {name: label})).toHaveTextContent(display);
  });

  it('renders modifiers as text in the server snapshot', () => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: 'MacIntel',
    });

    const container = document.createElement('div');
    container.innerHTML = renderToString(<Kbd keys="ctrl+alt+shift+meta" />);

    expect(container).toHaveTextContent('CtrlAltShiftWin');
  });

  it('maps special keys to symbols', () => {
    render(<Kbd keys="enter+escape" />);

    expect(screen.getByText('↵')).toBeInTheDocument();
    expect(screen.getByText('Esc')).toBeInTheDocument();
  });

  it('handles whitespace around keys', () => {
    render(<Kbd keys="mod + k" />);

    expect(screen.getByText('Ctrl')).toBeInTheDocument();
    expect(screen.getByText('K')).toBeInTheDocument();
  });

  it('exposes a readable accessible name for a single key', () => {
    render(<Kbd keys="enter" />);

    expect(screen.getByRole('img', {name: 'Enter'})).toBeInTheDocument();
  });

  it('exposes a readable accessible name for a multi-key shortcut', () => {
    render(<Kbd keys="ctrl+shift+k" />);

    expect(
      screen.getByRole('img', {name: 'Control+Shift+K'}),
    ).toBeInTheDocument();
  });

  it('exposes Command in the accessible name for mod on Mac', () => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: 'MacIntel',
    });

    render(<Kbd keys="mod+k" />);

    expect(screen.getByRole('img', {name: 'Command+K'})).toBeInTheDocument();
  });

  it('exposes Control in the accessible name for mod on non-Mac', () => {
    render(<Kbd keys="mod+k" />);

    expect(screen.getByRole('img', {name: 'Control+K'})).toBeInTheDocument();
  });

  it('renders the plus key via the "plus" keyword', () => {
    render(<Kbd keys="shift+plus" />);

    expect(screen.getByText('Shift')).toBeInTheDocument();
    expect(screen.getByText('+')).toBeInTheDocument();
    expect(screen.getByRole('img', {name: 'Shift+Plus'})).toBeInTheDocument();
  });

  it('throws in development when keys resolve to empty', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(<Kbd keys="" />);
    }).toThrow('`keys` prop resolved to zero keys');

    errorSpy.mockRestore();
  });

  it('renders arrow key symbols', () => {
    render(<Kbd keys="up+down+left+right" />);

    expect(screen.getByText('↑')).toBeInTheDocument();
    expect(screen.getByText('↓')).toBeInTheDocument();
    expect(screen.getByText('←')).toBeInTheDocument();
    expect(screen.getByText('→')).toBeInTheDocument();
  });

  it('renders backspace and tab symbols', () => {
    render(<Kbd keys="backspace+tab" />);

    expect(screen.getByText('⌫')).toBeInTheDocument();
    expect(screen.getByText('⇥')).toBeInTheDocument();
  });

  it('uppercases unknown keys', () => {
    render(<Kbd keys="f1+space+delete" />);

    expect(screen.getByText('F1')).toBeInTheDocument();
    expect(screen.getByText('SPACE')).toBeInTheDocument();
    expect(screen.getByText('DELETE')).toBeInTheDocument();
  });

  it('throws when malformed keys strings resolve to empty', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(<Kbd keys="+" />);
    }).toThrow('`keys` prop resolved to zero keys');

    errorSpy.mockRestore();
  });

  it('handles trailing separators when at least one key is present', () => {
    render(<Kbd keys="mod+" />);
    expect(screen.getByText('Ctrl')).toBeInTheDocument();
  });

  it('renders duplicate keys with unique React keys', () => {
    render(<Kbd keys="up+up" />);

    const arrows = screen.getAllByText('↑');
    expect(arrows).toHaveLength(2);
  });

  it('renders mod as Ctrl on explicitly non-Mac platforms', () => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: 'Win32',
    });

    render(<Kbd keys="mod" />);

    expect(screen.getByText('Ctrl')).toBeInTheDocument();
    expect(screen.getByRole('img', {name: 'Control'})).toBeInTheDocument();
  });

  it('forwards className, style, data-testid, and ref', () => {
    const ref = vi.fn<(element: HTMLElement | null) => void>();

    render(
      <Kbd
        className="custom-kbd"
        data-testid="kbd"
        keys="k"
        ref={ref}
        style={{color: 'red'}}
      />,
    );

    const root = screen.getByTestId('kbd');
    expect(root).toHaveClass('custom-kbd');
    expect(root).toHaveStyle({color: 'rgb(255, 0, 0)'});
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLElement));
  });

  it('hides the shortcut from assistive technology when aria-hidden is set', () => {
    render(<Kbd aria-hidden={true} data-testid="kbd" keys="k" />);

    expect(screen.getByTestId('kbd')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('stays exposed to assistive technology by default', () => {
    render(<Kbd data-testid="kbd" keys="k" />);

    expect(screen.getByTestId('kbd')).not.toHaveAttribute('aria-hidden');
    expect(screen.getByRole('img', {name: 'K'})).toBeInTheDocument();
  });

  it('exposes the root as a single image so the glyphs are not announced', () => {
    render(<Kbd data-testid="kbd" keys="mod+shift+p" />);

    const root = screen.getByTestId('kbd');
    expect(root).toHaveAttribute('role', 'img');
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });
});
