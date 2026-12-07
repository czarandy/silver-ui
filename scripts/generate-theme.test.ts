import fs from 'node:fs';
import path from 'node:path';
import {beforeAll, describe, expect, it} from 'vitest';
import {
  generateTheme,
  type GeneratedTheme,
  parseTokens,
  readTokenCss,
  SWATCH_DIR,
  THEME_PATH,
} from './generate-theme';

const STALE = 'is stale: run `pnpm theme` and commit the result';

describe('generate-theme', () => {
  let css: string;
  let generated: GeneratedTheme;

  beforeAll(async () => {
    css = readTokenCss();
    generated = await generateTheme(css);
  }, 60_000);

  it('matches the committed THEME.md', () => {
    const committed = fs.readFileSync(THEME_PATH, 'utf8');
    expect(committed, `THEME.md ${STALE}`).toBe(generated.markdown);
  });

  it('matches the committed swatches', () => {
    const committed = fs
      .readdirSync(SWATCH_DIR)
      .filter(file => file.endsWith('.svg'))
      .sort();
    expect(committed, `swatches/ ${STALE}`).toEqual(
      [...generated.swatches.keys()].sort(),
    );
    for (const [file, svg] of generated.swatches) {
      expect(fs.readFileSync(path.join(SWATCH_DIR, file), 'utf8')).toBe(svg);
    }
  });

  it('documents the values panda.config.ts produces', () => {
    // Values the hand-copied reference had wrong before it was derived.
    expect(generated.markdown).toMatch(
      /\| `--silver-colors-primary` +\| !\[\]\(swatches\/0f7a76\.svg\) teal-500 /,
    );
    expect(generated.markdown).toMatch(
      /\| `--silver-colors-primary-hover` +\| [^|]+teal-600 +\| [^|]+teal-400 +\|/,
    );
    expect(generated.markdown).toMatch(
      /\| `--silver-sizes-component-sm` +\| `1\.75rem` \(28px\) +\|/,
    );
  });

  it('reads dark values as overrides of the light ones', () => {
    const {light, dark} = parseTokens(css);
    expect(light.get('--silver-colors-border')).toBe(
      'var(--silver-colors-gray-100)',
    );
    expect(dark.get('--silver-colors-border')).toBe(
      'var(--silver-colors-gray-800)',
    );
    // Tokens without a dark override keep their light value.
    expect(dark.get('--silver-radii-md')).toBe(light.get('--silver-radii-md'));
  });

  it('refuses to leave a semantic color undocumented', async () => {
    const withNewToken = css.replace(
      /(:where\(:root,\s*:host\)\s*\{)/,
      '$1 --silver-colors-brand-new: #123456;',
    );
    await expect(generateTheme(withNewToken)).rejects.toThrow(
      /--silver-colors-brand-new/,
    );
  });
});
