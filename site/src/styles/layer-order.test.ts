import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';
import docsPandaConfig from '../../../panda.docs.config';

/**
 * The docs pages stack two layered stylesheets: Panda's (the component styles,
 * nested under `silver`) and Starlight's (the page chrome and prose, nested
 * under `starlight`). A cascade layer's position is fixed the first time its
 * name is seen, so whichever sheet loads first wins the ordering by accident —
 * and by default that puts `starlight` above `silver`, letting Starlight's
 * `* { margin: 0 }` reset beat Panda's margin utilities inside the live demos.
 *
 * layers.css settles it explicitly by ranking the two top-level layers. These
 * tests pin that order and the nesting it relies on, either of which a
 * dependency bump or a config edit could break silently — the demos would
 * just quietly render wrong.
 */

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const layersCss = readFileSync(
  resolve(siteRoot, 'src/styles/layers.css'),
  'utf-8',
);
const siteCss = readFileSync(resolve(siteRoot, 'src/styles/site.css'), 'utf-8');
const astroConfig = readFileSync(resolve(siteRoot, 'astro.config.ts'), 'utf-8');

/**
 * The layer names, in order, from a `@layer a, b, c;` statement.
 */
function layerStatement(css: string): string[] {
  const match = /@layer\s+([^{;]+);/.exec(css);
  if (match == null) {
    throw new Error('no @layer statement found');
  }
  return match[1]
    .split(',')
    .map(name => name.trim())
    .filter(name => name !== '');
}

describe('docs cascade layer order', () => {
  it('ranks silver-ui above Starlight', () => {
    expect(layerStatement(layersCss)).toEqual(['starlight', 'silver']);
  });

  /**
   * A layer outside `starlight.*` would register on first use and land
   * *last*, above `silver`. Starlight declares its own order in
   * style/layers.css, so read the installed copy: a version that adds a
   * top-level layer fails here rather than in the rendered demos.
   */
  it('nests every layer the installed Starlight declares under starlight', () => {
    const require = createRequire(import.meta.url);
    // layers.css sits beside markdown.css, which is the only stylesheet
    // Starlight's export map exposes by name.
    const starlightStyleDir = dirname(
      require.resolve('@astrojs/starlight/style/markdown.css'),
    );
    const starlightLayers = layerStatement(
      readFileSync(resolve(starlightStyleDir, 'layers.css'), 'utf-8'),
    );
    expect(starlightLayers.length).toBeGreaterThan(0);
    for (const name of starlightLayers) {
      expect(name).toMatch(/^starlight\./);
    }
  });

  it('nests every Panda layer the docs stylesheet uses under silver', () => {
    const layers = Object.values(docsPandaConfig.layers ?? {});
    expect(layers).toHaveLength(5);
    for (const name of layers) {
      expect(name).toMatch(/^silver\./);
    }
  });

  it('imports the layer order before the styles from a single entry point', () => {
    const customCss = /customCss:\s*\[([^\]]*)\]/s.exec(astroConfig);
    expect(customCss).not.toBeNull();
    const files = [...(customCss?.[1].matchAll(/'([^']+)'/g) ?? [])].map(
      match => match[1],
    );
    expect(files).toEqual(['./src/styles/site.css']);

    const imports = [...siteCss.matchAll(/@import '([^']+)';/g)].map(
      match => match[1],
    );
    expect(imports).toEqual(['./layers.css', './panda.css', './docs.css']);
  });
});
