import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import pandaConfig from '../panda.config';
import {injectSystemThemeCss, TOKENS_LAYER} from './inject-system-theme.mjs';

/**
 * Cascade layer names are global to the document, so the shipped stylesheet
 * must keep every rule under silver-ui's own top-level `silver` layer: an
 * unprefixed `base` or `utilities` would merge with a host app's layer of the
 * same name (Tailwind v4 declares both) and reorder silver-ui's internals.
 * See issue #841.
 */

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

const SILVER_LAYERS = [
  'silver.reset',
  'silver.base',
  'silver.tokens',
  'silver.recipes',
  'silver.utilities',
];

/**
 * Each top-level statement or block header in a stylesheet, in order, e.g.
 * `@layer a, b;` or `@layer a` (for `@layer a { … }`).
 */
function topLevelPreludes(css) {
  const preludes = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const char = css[i];
    if (char === '{') {
      if (depth === 0) {
        preludes.push(css.slice(start, i).trim());
      }
      depth++;
    } else if (char === '}') {
      depth--;
      if (depth === 0) {
        start = i + 1;
      }
    } else if (char === ';' && depth === 0) {
      preludes.push(css.slice(start, i + 1).trim());
      start = i + 1;
    }
  }
  return preludes.filter(prelude => prelude !== '');
}

function layerNames(prelude) {
  return prelude
    .replace(/^@layer\s+/, '')
    .replace(/;$/, '')
    .split(',')
    .map(name => name.trim());
}

describe('shipped stylesheet cascade layers', () => {
  let outDir;
  let css;

  beforeAll(() => {
    outDir = mkdtempSync(join(tmpdir(), 'silver-cssgen-'));
    const outfile = join(outDir, 'styles.css');
    // Mirrors the cssgen + inject steps of `pnpm build`.
    execFileSync(
      'pnpm',
      ['exec', 'panda', 'cssgen', '--outfile', outfile, '--minify'],
      {
        cwd: rootDir,
        stdio: 'pipe',
      },
    );
    css = injectSystemThemeCss(readFileSync(outfile, 'utf8'));
  }, 60_000);

  afterAll(() => {
    if (outDir != null) {
      rmSync(outDir, {recursive: true, force: true});
    }
  });

  it('configures Panda with layers nested under silver', () => {
    expect(pandaConfig.layers).toEqual({
      reset: 'silver.reset',
      base: 'silver.base',
      tokens: 'silver.tokens',
      recipes: 'silver.recipes',
      utilities: 'silver.utilities',
    });
  });

  it('opens with an order statement for the prefixed layers', () => {
    const [first] = topLevelPreludes(css);
    expect(first.startsWith('@layer')).toBe(true);
    expect(first.endsWith(';')).toBe(true);
    expect(layerNames(first)).toEqual(SILVER_LAYERS);
  });

  it('puts every top-level rule inside a silver layer', () => {
    for (const prelude of topLevelPreludes(css)) {
      expect(prelude).toMatch(/^@layer\s/);
      for (const name of layerNames(prelude)) {
        expect(name).toMatch(/^silver\./);
      }
    }
  });

  it('injects the system theme into the tokens layer', () => {
    expect(TOKENS_LAYER).toBe(pandaConfig.layers?.tokens);
    expect(topLevelPreludes(css).at(-1)).toBe(`@layer ${TOKENS_LAYER}`);
    expect(css).toContain('[data-theme=system]');
  });

  it('declares the same order in the Storybook and browser-test entry', () => {
    const indexCss = readFileSync(join(rootDir, 'src/index.css'), 'utf8');
    expect(layerNames(topLevelPreludes(indexCss)[0])).toEqual(SILVER_LAYERS);
  });
});
