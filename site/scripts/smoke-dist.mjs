// Post-build smoke test for the static site output. Asserts the SEO-critical
// invariants that unit tests can't see (they run against source, not the
// built dist/): the landing page is prerendered with real body content, the
// docs pages exist, and the sitemap was generated.
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');

const failures = [];

function check(description, fn) {
  try {
    fn();
  } catch (error) {
    failures.push(`${description}: ${error.message}`);
  }
}

function read(relativePath) {
  return readFileSync(resolve(dist, relativePath), 'utf-8');
}

function assertContains(haystack, needle, label) {
  if (!haystack.includes(needle)) {
    throw new Error(`missing ${label}: ${needle}`);
  }
}

/**
 * Top-level cascade layer names in the order a stylesheet registers them.
 * Nested `@layer` rules (inside a block) don't register top-level names, so
 * only those at brace depth 0 count; `a.b` registers `a`.
 */
function topLevelLayerOrder(css) {
  const order = [];
  let depth = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{') {
      depth++;
    } else if (css[i] === '}') {
      depth--;
    } else if (depth === 0 && css.startsWith('@layer', i)) {
      const end = css.slice(i).search(/[{;]/);
      for (const name of css.slice(i + '@layer'.length, i + end).split(',')) {
        const topLevel = name.trim().split('.')[0];
        if (topLevel !== '' && !order.includes(topLevel)) {
          order.push(topLevel);
        }
      }
      i += end - 1;
    }
  }
  return order;
}

check('landing page is prerendered with SEO content', () => {
  const html = read('index.html');
  assertContains(
    html,
    '<link rel="canonical" href="https://www.silver-ui.com/"',
    'canonical link',
  );
  assertContains(html, 'application/ld+json', 'JSON-LD');
  // The React island must be statically rendered, not an empty shell.
  assertContains(html, 'component library', 'prerendered hero copy');
  assertContains(html, '80+ fast and accessible', 'prerendered lede');
});

check('getting-started docs page is generated', () => {
  const html = read('getting-started/index.html');
  assertContains(html, 'Installation', 'installation heading');
  // The install commands render as Starlight package-manager tabs, which only
  // compile because the page is emitted as .mdx (a plain .md would leak the
  // literal <Tabs> markup instead). Assert the compiled tab UI and every
  // command so a regression to markdown, or a dropped package manager, fails.
  assertContains(html, 'starlight-tabs', 'compiled package-manager tabs');
  assertContains(html, 'npm install silver-ui', 'npm install command');
  assertContains(html, 'pnpm add silver-ui', 'pnpm install command');
  assertContains(html, 'yarn add silver-ui', 'yarn install command');
});

check('theming guide is generated from THEME.md', () => {
  const html = read('theming/index.html');
  assertContains(html, 'Quick start', 'THEME.md section heading');
  assertContains(html, '--silver-colors-primary', 'CSS variable reference');
});

check('components overview page is generated', () => {
  const html = read('components/index.html');
  assertContains(html, 'Layout &amp; Structure', 'category heading');
  assertContains(html, '/components/button/', 'component link');
});

check('component pages are generated with props tables', () => {
  const html = read('components/button/index.html');
  assertContains(html, '<h2', 'API heading');
  assertContains(html, 'variant', 'variant prop row');
  assertContains(html, 'isIconOnly', 'discriminated union group');
  // Sidebar links to a page from another category prove the full sidebar
  // rendered.
  assertContains(html, '/components/date-input', 'sidebar cross-link');
});

check('live demos are prerendered into the page', () => {
  const html = read('components/button/index.html');
  assertContains(html, 'data-component-preview', 'demo preview box');
  // The story island must contain server-rendered component markup (a real
  // <button> with Panda classes), not an empty hydration shell.
  if (!/<astro-island[^>]*>\s*<button[^>]*class="silver-/.test(html)) {
    throw new Error("no SSR'd <button> markup inside a story island");
  }
  // And the code snippet next to it.
  assertContains(html, 'variant=', 'story snippet');
});

check('docs CSS preserves the cross-library cascade layer order', () => {
  const assetDir = resolve(dist, '_astro');
  const css = readdirSync(assetDir)
    .filter(file => file.endsWith('.css'))
    .map(file => readFileSync(resolve(assetDir, file), 'utf-8'))
    .find(
      stylesheet =>
        stylesheet.includes('.silver-m_auto{margin:auto}') &&
        stylesheet.includes('@layer starlight.reset'),
    );
  if (css == null) {
    throw new Error('could not find the combined Panda and Starlight CSS');
  }

  // A top-level layer ranks by the first time its name appears, whether in an
  // order statement or a block, so read the order the browser will see.
  const order = topLevelLayerOrder(css);
  const starlight = order.indexOf('starlight');
  const silver = order.indexOf('silver');
  if (starlight < 0 || silver < 0) {
    throw new Error(`missing starlight or silver layer in [${order}]`);
  }
  if (silver < starlight) {
    throw new Error(`Starlight outranks silver-ui: [${order}]`);
  }
});

check('docs CSS scopes the Panda preflight to the demos', () => {
  const css = readdirSync(resolve(dist, '_astro'))
    .filter(file => file.endsWith('.css'))
    .map(file => readFileSync(resolve(dist, '_astro', file), 'utf-8'))
    .find(stylesheet => stylesheet.includes('@layer starlight.reset'));
  if (css == null) {
    throw new Error('could not find the docs CSS');
  }
  // An unscoped copy (e.g. a PostCSS Panda plugin expanding panda.css with
  // the library config) would strip Starlight's prose lists and links.
  if (/[{}]ol,ul,menu\{list-style:none\}/.test(css)) {
    throw new Error('unscoped Panda preflight reaches Starlight prose');
  }
});

check('landing wordmark is preloaded from its content-hashed URL', () => {
  const html = read('index.html');
  const src = html.match(
    /<img[^>]*src="(\/_astro\/wordmark\.[^"]+\.svg)"/,
  )?.[1];
  if (src == null) {
    throw new Error('wordmark <img> does not use a hashed /_astro/ URL');
  }
  assertContains(
    html,
    `<link rel="preload" as="image" href="${src}">`,
    'wordmark preload',
  );
});

check('sitemap index is generated', () => {
  const sitemap = read('sitemap-index.xml');
  assertContains(sitemap, '<sitemapindex', 'sitemapindex root element');
});

check('pagefind search index is generated', () => {
  const size = statSync(resolve(dist, 'pagefind/pagefind.js')).size;
  if (size <= 0) {
    throw new Error('pagefind/pagefind.js is empty');
  }
});

if (failures.length > 0) {
  process.stderr.write(`smoke-dist: FAILED\n  ${failures.join('\n  ')}\n`);
  process.exit(1);
}

process.stdout.write('smoke-dist: all checks passed\n');
