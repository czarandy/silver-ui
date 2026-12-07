import {render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {Text} from 'components/Text/Text';
import {Theme} from 'components/Theme/Theme';

function fontOf(testId: string): string {
  return getComputedStyle(screen.getByTestId(testId)).fontFamily;
}

describe('Theme body font', () => {
  const consumerStyles: HTMLStyleElement[] = [];

  afterEach(() => {
    for (const style of consumerStyles.splice(0)) {
      style.remove();
    }
  });

  it('applies a direct body font token to inherited and library typography', () => {
    render(
      <div style={{fontFamily: 'cursive'}}>
        <Theme tokens={{fonts: {body: 'monospace'}}}>
          <div data-testid="plain">Inherited typography</div>
          <Text data-testid="text">Explicit typography</Text>
        </Theme>
      </div>,
    );

    expect(fontOf('plain')).toBe('monospace');
    expect(fontOf('text')).toBe('monospace');
  });

  it('leaves the inherited font alone when the body font is not overridden', () => {
    render(
      <div style={{fontFamily: 'cursive'}}>
        <Theme tokens={{colors: {primary: 'purple-500'}}}>
          <div data-testid="plain">Inherited typography</div>
        </Theme>
      </div>,
    );

    expect(fontOf('plain')).toBe('cursive');
  });

  it.each([
    ['light', 'serif'],
    ['dark', 'monospace'],
  ] as const)(
    'applies the %s themes body font to inherited typography',
    (mode, expectedFont) => {
      render(
        <div style={{fontFamily: 'cursive'}}>
          <Theme
            mode={mode}
            themes={{
              dark: {fonts: {body: 'monospace'}},
              light: {fonts: {body: 'serif'}},
            }}>
            <div data-testid="plain">Inherited typography</div>
            <Text data-testid="text">Explicit typography</Text>
          </Theme>
        </div>,
      );

      expect(fontOf('plain')).toBe(expectedFont);
      expect(fontOf('text')).toBe(expectedFont);
    },
  );

  it('follows a dark ancestor in system mode with mode-aware themes', () => {
    render(
      <div data-theme="dark" style={{fontFamily: 'cursive'}}>
        <Theme
          themes={{
            dark: {fonts: {body: 'monospace'}},
            light: {fonts: {body: 'serif'}},
          }}>
          <div data-testid="plain">Inherited typography</div>
        </Theme>
      </div>,
    );

    expect(fontOf('plain')).toBe('monospace');
  });

  it('inherits an outer scope font through a nested Theme without a font', () => {
    render(
      <Theme tokens={{fonts: {body: 'monospace'}}}>
        <Theme tokens={{colors: {primary: 'purple-500'}}}>
          <div data-testid="plain">Inherited typography</div>
          <Text data-testid="text">Explicit typography</Text>
        </Theme>
      </Theme>,
    );

    expect(fontOf('plain')).toBe('monospace');
    expect(fontOf('text')).toBe('monospace');
  });

  it('lets a nested Theme override the outer scope font', () => {
    render(
      <Theme tokens={{fonts: {body: 'monospace'}}}>
        <div data-testid="outer">Outer typography</div>
        <Theme tokens={{fonts: {body: 'serif'}}}>
          <div data-testid="inner">Inner typography</div>
          <Text data-testid="text">Explicit typography</Text>
        </Theme>
      </Theme>,
    );

    expect(fontOf('outer')).toBe('monospace');
    expect(fontOf('inner')).toBe('serif');
    expect(fontOf('text')).toBe('serif');
  });

  it('respects consumer font-family overrides on the Theme root', () => {
    const style = document.createElement('style');
    style.textContent = '.consumer-font { font-family: fantasy; }';
    document.head.append(style);
    consumerStyles.push(style);

    render(
      <>
        <Theme className="consumer-font" tokens={{fonts: {body: 'monospace'}}}>
          <div data-testid="class-override">Class override</div>
        </Theme>
        <Theme
          style={{fontFamily: 'cursive'}}
          tokens={{fonts: {body: 'monospace'}}}>
          <div data-testid="style-override">Style override</div>
        </Theme>
      </>,
    );

    expect(fontOf('class-override')).toBe('fantasy');
    expect(fontOf('style-override')).toBe('cursive');
  });

  it('respects an explicit font-family on a descendant', () => {
    render(
      <Theme tokens={{fonts: {body: 'monospace'}}}>
        <div data-testid="plain" style={{fontFamily: 'serif'}}>
          Explicit descendant font
        </div>
      </Theme>,
    );

    expect(fontOf('plain')).toBe('serif');
  });
});
