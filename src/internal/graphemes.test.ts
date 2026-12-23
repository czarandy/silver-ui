import {describe, expect, it, vi} from 'vitest';
import {
  countGraphemes,
  exceedsGraphemes,
  getGraphemes,
  truncateGraphemes,
} from 'internal/graphemes';

describe('graphemes', () => {
  it('counts clusters and only truncates on overflow', () => {
    const value = '👍🏽e\u0301';
    expect([...getGraphemes(value)]).toEqual(['👍🏽', 'e\u0301']);
    expect(countGraphemes(value)).toBe(2);
    expect(exceedsGraphemes(value, 2)).toBe(false);
    expect(exceedsGraphemes(value, 1)).toBe(true);
    expect(truncateGraphemes(value, 2)).toBe(value);
    expect(truncateGraphemes(value + '!', 2)).toBe('👍🏽...');
    expect(truncateGraphemes('', 0)).toBe('');
  });

  it('falls back to code points without Intl.Segmenter', async () => {
    vi.resetModules();
    vi.stubGlobal('Intl', {...Intl, Segmenter: undefined});
    try {
      const fallback = await import('internal/graphemes');
      expect([...fallback.getGraphemes('👍🏽')]).toEqual(['👍', '🏽']);
      expect(fallback.countGraphemes('👍🏽')).toBe(2);
      expect(fallback.truncateGraphemes('👍🏽!', 2)).toBe('👍...');
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});
