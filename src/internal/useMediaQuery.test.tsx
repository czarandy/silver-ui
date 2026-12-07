import {act, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {useMediaQuery} from 'internal/useMediaQuery';

function MatchStatus(): React.JSX.Element {
  const matches = useMediaQuery('(max-width: 600px)');
  return <div>{matches ? 'matches' : 'no match'}</div>;
}

function createMatchMedia(initialMatches: boolean): {
  matchMedia: (query: string) => MediaQueryList;
  setMatches: (matches: boolean) => void;
} {
  let matches = initialMatches;
  const listeners = new Set<() => void>();
  return {
    matchMedia: query =>
      ({
        get matches() {
          return matches;
        },
        media: query,
        addEventListener: (_type: string, listener: () => void) =>
          listeners.add(listener),
        removeEventListener: (_type: string, listener: () => void) =>
          listeners.delete(listener),
      }) as unknown as MediaQueryList,
    setMatches: next => {
      matches = next;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useMediaQuery', () => {
  it('reads the current match state', () => {
    vi.stubGlobal('matchMedia', createMatchMedia(true).matchMedia);

    render(<MatchStatus />);

    expect(screen.getByText('matches')).toBeInTheDocument();
  });

  it('updates when the media query changes', () => {
    const media = createMatchMedia(false);
    vi.stubGlobal('matchMedia', media.matchMedia);
    render(<MatchStatus />);

    act(() => media.setMatches(true));

    expect(screen.getByText('matches')).toBeInTheDocument();
  });

  it('returns false instead of throwing when matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);

    expect(() => render(<MatchStatus />)).not.toThrow();
    expect(screen.getByText('no match')).toBeInTheDocument();
  });
});
