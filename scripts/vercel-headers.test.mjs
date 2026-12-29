import {describe, expect, it} from 'vitest';
import vercelConfig from '../vercel.json';

// Vercel compiles `source` with path-to-regexp; treating it as a RegExp is only
// equivalent for plain `(group)` patterns like the current ones.
function cacheControl(path) {
  return vercelConfig.headers
    .filter(({source}) => new RegExp(`^${source}$`).test(path))
    .flatMap(rule => rule.headers.map(({value}) => value));
}

// vercel.json is shared by the docs site and Storybook projects.
describe('vercel.json cache headers', () => {
  it.each([
    '/_astro/index.D8L0e8mb.css',
    '/_astro/wordmark.Ab12Cd34.svg',
    '/assets/iframe-lQ17WXVA.js',
    '/pagefind/fragment/en_127790f.pf_fragment',
    '/pagefind/index/en_127790f.pf_index',
    '/pagefind/pagefind.en_f5282f4e4a.pf_meta',
  ])('caches content-hashed %s forever', path => {
    expect(cacheControl(path)).toEqual(['public, max-age=31536000, immutable']);
  });

  it.each(['/favicon.ico', '/logo.svg', '/og-image.png'])(
    'caches %s for a day, since its URL is stable',
    path => {
      expect(cacheControl(path)).toEqual(['public, max-age=86400']);
    },
  );

  it('caches swatches for 30 days, since the filename is the color', () => {
    expect(cacheControl('/swatches/0f7a76.svg')).toEqual([
      'public, max-age=2592000',
    ]);
  });

  it.each([
    '/',
    '/components/button/',
    '/pagefind/pagefind.js',
    '/pagefind/pagefind-entry.json',
    '/sb-manager/runtime.js',
  ])('leaves %s revalidating on every load', path => {
    expect(cacheControl(path)).toEqual([]);
  });
});
