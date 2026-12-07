/**
 * Generates THEME.md and the color swatch SVGs it embeds: `pnpm theme`.
 *
 * Every variable and value in the reference tables comes from the tokens Panda
 * emits for panda.config.ts (`panda cssgen tokens`), so the reference cannot
 * drift from the config; only the prose lives here. Edit THEME.md through this
 * file, never by hand: generate-theme.test.ts fails when the committed
 * THEME.md or swatches differ from what this script produces.
 */

import {execFileSync} from 'node:child_process';
import {log} from 'node:console';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
import * as prettier from 'prettier';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const THEME_PATH = path.join(ROOT, 'THEME.md');
export const SWATCH_DIR = path.join(ROOT, 'swatches');

/**
 * silver-ui's palettes, in the order the base color scales are listed.
 */
const PALETTES = [
  'gray',
  'blue',
  'cyan',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
];
const STEPS = [
  '50',
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  '700',
  '800',
  '900',
];
/**
 * T-shirt size keys in ascending order, for sorting scales like radii.
 */
const SIZE_ORDER = [
  'none',
  '2xs',
  'xs',
  'sm',
  'md',
  'lg',
  'xl',
  ...['2', '3', '4', '5', '6', '7', '8', '9'].map(n => `${n}xl`),
  'full',
];
/**
 * Panda's built-in color keywords, which need no reference entry.
 */
const BASE_COLORS = ['current', 'black', 'white', 'transparent'];

// ---------------------------------------------------------------------------
// Reading Panda's tokens
// ---------------------------------------------------------------------------

/**
 * CSS variable name → declared value, in declaration order.
 */
type Declarations = Map<string, string>;

export interface Tokens {
  /**
   * The base declarations with the dark-mode overrides applied.
   */
  dark: Declarations;
  /**
   * The base (light) declarations.
   */
  light: Declarations;
}

/**
 * The token stylesheet Panda generates for panda.config.ts.
 */
export function readTokenCss(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'silver-theme-'));
  try {
    const outfile = path.join(dir, 'tokens.css');
    execFileSync(
      'pnpm',
      ['exec', 'panda', 'cssgen', 'tokens', '--outfile', outfile],
      {cwd: ROOT, stdio: 'pipe'},
    );
    return fs.readFileSync(outfile, 'utf8');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

function declarationBlock(css: string, selector: RegExp): Declarations {
  const match = new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`).exec(css);
  if (match == null) {
    throw new Error(`generate-theme: no ${selector.source} token block found`);
  }
  const declarations: Declarations = new Map();
  for (const statement of match[1].split(';')) {
    const separator = statement.indexOf(':');
    if (separator === -1) {
      continue;
    }
    const name = statement.slice(0, separator).trim();
    const value = statement
      .slice(separator + 1)
      .replace(/\s+/g, ' ')
      .trim();
    declarations.set(name, value);
  }
  return declarations;
}

export function parseTokens(css: string): Tokens {
  const light = declarationBlock(css, /:where\(:root,\s*:host\)/);
  const overrides = declarationBlock(css, /:where\(\[data-theme=dark\]\)/);
  return {light, dark: new Map([...light, ...overrides])};
}

interface Resolved {
  /**
   * The first value in the chain that is not a bare `var()` reference.
   */
  value: string;
  /**
   * Every variable the chain passed through, starting with the token.
   */
  via: string[];
}

const VAR_REFERENCE = /^var\((--silver-[^)\s]+)\)$/;

function resolveVariable(name: string, declarations: Declarations): Resolved {
  const via: string[] = [];
  let current = name;
  for (;;) {
    const value = declarations.get(current);
    if (value == null) {
      throw new Error(`generate-theme: Panda does not emit ${current}`);
    }
    via.push(current);
    const reference = VAR_REFERENCE.exec(value);
    if (reference == null) {
      return {value, via};
    }
    current = reference[1];
  }
}

// ---------------------------------------------------------------------------
// Markdown tables
// ---------------------------------------------------------------------------

const HEX = /^#[0-9a-f]{3,8}$/i;

function swatchFile(hex: string): string {
  return `${hex.replace(/^#/, '').toLowerCase()}.svg`;
}

function createSvg(color: string): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16">',
    `<rect x=".5" y=".5" width="15" height="15" rx="3" fill="${color}" stroke="rgba(0,0,0,0.08)"/>`,
    '</svg>',
  ].join('');
}

/**
 * `teal-500` for `--silver-colors-teal-500`, `white` for the keyword.
 */
function paletteLabel(variable: string): string | undefined {
  const name = variable.replace(/^--silver-colors-/, '');
  const [palette, step] = name.split('-');
  if (PALETTES.includes(palette) && STEPS.includes(step)) {
    return name;
  }
  return BASE_COLORS.includes(name) ? name : undefined;
}

class ReferenceBuilder {
  readonly hexes = new Set<string>();
  readonly documented = new Set<string>();
  readonly tokens: Tokens;

  constructor(tokens: Tokens) {
    this.tokens = tokens;
  }

  /**
   * Every emitted variable named `--silver-<prefix>` or `--silver-<prefix>-*`,
   * in declaration order, minus those under an excluded prefix.
   */
  group(prefix: string, exclude: string[] = []): string[] {
    const under = (name: string, p: string): boolean =>
      name === `--silver-${p}` || name.startsWith(`--silver-${p}-`);
    const names = [...this.tokens.light.keys()].filter(
      name => under(name, prefix) && !exclude.some(p => under(name, p)),
    );
    if (names.length === 0) {
      throw new Error(
        `generate-theme: Panda emits no --silver-${prefix} tokens`,
      );
    }
    // Panda declares its preset scale before the config's overrides, so a
    // t-shirt scale such as radii comes out of order; list it smallest first.
    const sizeRank = (name: string): number =>
      SIZE_ORDER.indexOf(name.slice(`--silver-${prefix}-`.length));
    if (names.every(name => sizeRank(name) !== -1)) {
      names.sort((a, b) => sizeRank(a) - sizeRank(b));
    }
    for (const name of names) {
      this.documented.add(name);
    }
    return names;
  }

  /**
   * A swatch and palette label for colors, the value in code otherwise.
   */
  colorCell(name: string, declarations: Declarations): string {
    const {value, via} = resolveVariable(name, declarations);
    if (!HEX.test(value)) {
      return `\`${value}\``;
    }
    this.hexes.add(value.toLowerCase());
    const label =
      via
        .slice(1)
        .map(paletteLabel)
        .find(found => found != null) ?? `\`${value}\``;
    return `![](swatches/${swatchFile(value)}) ${label}`;
  }

  /**
   * The resolved value in code, with its pixel size when `px` is set.
   */
  valueCell(name: string, declarations: Declarations, px = false): string {
    const {value} = resolveVariable(name, declarations);
    const rem = /^(\d*\.?\d+)rem$/.exec(value);
    if (px && rem != null) {
      return `\`${value}\` (${Number(rem[1]) * 16}px)`;
    }
    return `\`${value}\``;
  }

  /**
   * A Variable | Value table, or Variable | Light | Dark when any of its
   * tokens differ in dark mode.
   */
  table(
    names: string[],
    cell: (name: string, declarations: Declarations) => string,
  ): string {
    const {light, dark} = this.tokens;
    const themed = names.some(name => cell(name, light) !== cell(name, dark));
    const rows = names.map(name =>
      themed
        ? `| \`${name}\` | ${cell(name, light)} | ${cell(name, dark)} |`
        : `| \`${name}\` | ${cell(name, light)} |`,
    );
    const header = themed
      ? ['| Variable | Light | Dark |', '| --- | --- | --- |']
      : ['| Variable | Value |', '| --- | --- |'];
    return [...header, ...rows].join('\n');
  }

  colors(prefix: string): string {
    return this.table(this.group(`colors-${prefix}`), (name, declarations) =>
      this.colorCell(name, declarations),
    );
  }

  values(prefix: string, {exclude = [] as string[], px = false} = {}): string {
    return this.table(this.group(prefix, exclude), (name, declarations) =>
      this.valueCell(name, declarations, px),
    );
  }

  scale(palette: string): string {
    const rows = STEPS.map(step => {
      const name = `--silver-colors-${palette}-${step}`;
      const {value} = resolveVariable(name, this.tokens.light);
      if (!HEX.test(value)) {
        throw new Error(`generate-theme: ${name} is not a hex color: ${value}`);
      }
      this.hexes.add(value.toLowerCase());
      this.documented.add(name);
      return `| \`${name}\` | ${palette}-${step} | ![](swatches/${swatchFile(value)}) \`${value}\` |`;
    });
    return [
      `#### ${palette}`,
      '',
      '| Variable | Name | Value |',
      '| --- | --- | --- |',
      ...rows,
    ].join('\n');
  }

  /**
   * Fails on a semantic color no table lists, so new tokens get documented.
   */
  assertColorsDocumented(): void {
    const missing = [...this.tokens.light.keys()].filter(
      name =>
        name.startsWith('--silver-colors-') &&
        !/-\d+$/.test(name) &&
        !BASE_COLORS.includes(name.replace('--silver-colors-', '')) &&
        !this.documented.has(name),
    );
    if (missing.length > 0) {
      throw new Error(
        `generate-theme: no THEME.md section lists ${missing.join(', ')}. ` +
          'Add them to a section in scripts/generate-theme.ts.',
      );
    }
  }
}

// ---------------------------------------------------------------------------
// THEME.md
// ---------------------------------------------------------------------------

function buildMarkdown(ref: ReferenceBuilder): string {
  const lines: string[] = [];
  function section(...content: string[]): void {
    lines.push(...content, '');
  }

  section(
    '# Theming',
    '',
    'silver-ui uses CSS custom properties (variables) prefixed with `--silver-` for',
    'all visual tokens. Override any variable at `:root` to change the default theme,',
    'or scope overrides to a container for branded areas.',
    '',
    'All library styles live in the `silver` CSS cascade layer, so your unlayered',
    'CSS always takes precedence without specificity battles (see',
    '[Cascade layers](#cascade-layers)).',
  );

  section(
    '## Quick start',
    '',
    'Use the `<Theme>` component for app-wide or scoped theme overrides. It maps',
    'friendly token names to the Silver CSS variables used by every component.',
    '',
    '```tsx',
    "import {Button, Theme} from 'silver-ui';",
    '',
    'export function App() {',
    '  return (',
    '    <Theme',
    '      mode="light"',
    '      tokens={{',
    '        colors: {',
    "          primary: 'teal-500',",
    "          primaryHover: 'teal-600',",
    "          primaryActive: 'teal-700',",
    "          primarySubtle: 'teal-100',",
    '        },',
    '        fonts: {',
    "          body: 'Inter, system-ui, sans-serif',",
    '        },',
    '        radii: {',
    "          componentMd: '0.5rem',",
    '        },',
    '      }}>',
    '      <Button label="Save" />',
    '    </Theme>',
    '  );',
    '}',
    '```',
    '',
    'Palette references can use either `teal-500` or `teal.500` syntax. Custom CSS',
    'values like `#225bff`, `oklch(...)`, or `var(...)` are also supported.',
    '',
    'When a `<Theme>` overrides `fonts.body` (in `tokens` or in `themes`), it also',
    "sets that font as its root's `font-family`, so plain HTML inside the theme",
    'inherits the same font as library typography. A `className` or `style`',
    '`font-family` on the `<Theme>` itself still wins. A `<Theme>` that leaves the',
    'body font alone does not touch `font-family`.',
  );

  section(
    '## Dark mode',
    '',
    'Dark-mode tokens activate under `[data-theme="dark"]` or',
    '`@media (prefers-color-scheme: dark)`. Set `data-theme="dark"` on a parent',
    'element and override dark values there:',
    '',
    '```css',
    "[data-theme='dark'] {",
    '  --silver-colors-primary: #93c5fd;',
    '  --silver-colors-bg: #0f172a;',
    '  --silver-colors-fg: #f8fafc;',
    '}',
    '```',
  );

  section(
    '## Scoped themes',
    '',
    '`<Theme>` scopes token overrides to its subtree, so multiple themed areas can',
    'coexist on the same page.',
    '',
    '```tsx',
    '<Theme',
    '  tokens={{',
    '    colors: {',
    "      bg: '#ffffff',",
    "      bgSubtle: 'gray-50',",
    "      primary: 'purple-500',",
    '    },',
    '  }}>',
    '  <Button label="Themed action" />',
    '</Theme>',
    '```',
  );

  section(
    '## CSS variable escape hatch',
    '',
    'For non-React surfaces or global CSS, set the underlying custom properties',
    'directly. These are the same variables generated by `<Theme>`.',
    '',
    '```css',
    ':root {',
    '  --silver-colors-primary: var(--silver-colors-teal-500);',
    '  --silver-colors-primary-hover: var(--silver-colors-teal-600);',
    '  --silver-colors-primary-active: var(--silver-colors-teal-700);',
    '  --silver-radii-component-md: 0.5rem;',
    '  --silver-fonts-body: Inter, system-ui, sans-serif;',
    '}',
    '```',
    '',
    'CSS variables can also be scoped to any container:',
    '',
    '```tsx',
    '<div',
    '  style={{',
    "    '--silver-colors-primary': 'var(--silver-colors-purple-500)',",
    '  }}>',
    '  <Button label="Save" />',
    '</div>',
    '```',
  );

  section(
    '## Per-instance overrides',
    '',
    'Every component accepts `className` and `style` props:',
    '',
    '```tsx',
    '<Button',
    '  className="danger-action"',
    '  label="Delete"',
    "  style={{'--silver-radii-component-md': '9999px'}}",
    '/>',
    '```',
  );

  section(
    '## Cascade layers',
    '',
    "All of silver-ui's CSS lives in one top-level cascade layer, `silver`, split",
    'into sublayers in this fixed order:',
    '',
    '```css',
    '@layer silver.reset, silver.base, silver.tokens, silver.recipes, silver.utilities;',
    '```',
    '',
    'Unlayered CSS beats any layered CSS, so your own unlayered rules override',
    'silver-ui. That includes global element resets such as `a { color: inherit }`:',
    'scope them to your own classes so they cannot restyle silver-ui components.',
    '',
    'If your app uses cascade layers too, rank `silver` among them with an order',
    "statement that loads before silver-ui's stylesheet. A layer's position is",
    'fixed the first time its name appears, and later layers win, so without one',
    '`silver` lands wherever it happens to be seen first. Imported before Tailwind',
    "CSS v4, for example, it ranks below Tailwind's `base` layer, whose preflight",
    "then strips silver-ui's padding and margins. With Tailwind, rank silver-ui",
    "between Tailwind's base styles and its utilities, so utility classes can still",
    'adjust silver-ui components:',
    '',
    '```css',
    '@layer theme, base, silver, components, utilities;',
    '',
    "@import 'tailwindcss';",
    "@import 'silver-ui/styles.css';",
    '```',
    '',
    'Import `silver-ui/styles.css` from this file, after the statement, rather than',
    'from JavaScript, so the statement is always seen first.',
  );

  section(
    '---',
    '',
    '## CSS variable reference',
    '',
    'All variables below are emitted by the Panda CSS build. The authoritative source',
    'is `panda.config.ts`. Variables marked with light/dark values respond',
    'automatically to theme mode.',
  );

  section(
    '### Base color scales',
    '',
    'These are the raw color palettes that semantic tokens reference. Override',
    'semantic tokens (below) rather than these unless you need to change the entire',
    'palette.',
    '',
    'Each scale has steps `50` through `900`.',
    '',
    ...PALETTES.flatMap(palette => [ref.scale(palette), '']),
  );

  section('---');

  section(
    '### Primary colors',
    '',
    'The main brand color used for buttons, links, focus rings, and selected states.',
    '',
    ref.colors('primary'),
  );

  section(
    '### Destructive colors',
    '',
    'Used for destructive actions (delete buttons, error confirmations).',
    '',
    ref.colors('destructive'),
  );

  section(
    '### Foreground colors',
    '',
    'Text and icon colors.',
    '',
    ref.colors('fg'),
  );

  section(
    '### Background colors',
    '',
    'Surface and container backgrounds.',
    '',
    ref.colors('bg'),
  );

  section('### Border colors', '', ref.colors('border'));

  section(
    '### Highlight colors',
    '',
    'Highlighted text, such as search matches.',
    '',
    ref.colors('highlight'),
  );

  section(
    '### Track colors',
    '',
    'Slider tracks, progress bars, and similar range indicators.',
    '',
    ref.colors('track'),
  );

  section(
    '### Overlay colors',
    '',
    'Backdrops for modals, drawers, and dialogs.',
    '',
    ref.colors('overlay'),
  );

  section(
    '### Skeleton colors',
    '',
    'Loading placeholder pulse animation.',
    '',
    ref.colors('skeleton'),
  );

  section(
    '### Status colors',
    '',
    'Used by Alert, Badge, Toast, Stepper, and form validation states.',
    '',
    ref.colors('status'),
  );

  section(
    '### Presence colors',
    '',
    'Online/offline/error indicators on avatars.',
    '',
    ref.colors('presence'),
  );

  section(
    '### Surface colors',
    '',
    'Tinted background surfaces used by Schedule events, tags, and badges.',
    'Each color has four sub-tokens: default (background), `fg` (text), `hover`, and',
    '`accent` (dot/indicator).',
    '',
    ref.colors('surface'),
  );

  section(
    '### Icon colors',
    '',
    'Semantic icon color tokens. Components like Icon use these, but they resolve to',
    'other semantic tokens so overriding the source token is usually sufficient.',
    '',
    ref.colors('icon'),
  );

  ref.assertColorsDocumented();

  section(
    '---',
    '',
    '### Typography',
    '',
    '#### Fonts',
    '',
    ref.values('fonts'),
    '',
    '#### Font sizes',
    '',
    ref.values('font-sizes', {
      exclude: ['font-sizes-component', 'font-sizes-icon'],
    }),
    '',
    '#### Font weights',
    '',
    ref.values('font-weights'),
    '',
    '#### Line heights',
    '',
    ref.values('line-heights'),
    '',
    '#### Letter spacings',
    '',
    ref.values('letter-spacings'),
  );

  section(
    '---',
    '',
    '### Component sizing',
    '',
    'Standardized sizes used across all interactive components (buttons, inputs,',
    'selects, etc.). Override these to change the size system globally.',
    '',
    '#### Heights',
    '',
    ref.values('sizes-component', {px: true}),
    '',
    '#### Icon sizes',
    '',
    ref.values('sizes-icon', {px: true}),
    '',
    '#### Horizontal padding',
    '',
    ref.values('spacing-component', {px: true}),
    '',
    '#### Component font sizes',
    '',
    ref.values('font-sizes-component', {px: true}),
    '',
    '#### Icon font sizes',
    '',
    ref.values('font-sizes-icon', {px: true}),
  );

  section(
    '---',
    '',
    '### Border radii',
    '',
    ref.values('radii', {exclude: ['radii-component']}),
    '',
    '#### Component radii',
    '',
    ref.values('radii-component'),
  );

  section('---', '', '### Border widths', '', ref.values('border-widths'));

  section(
    '---',
    '',
    '### Shadows',
    '',
    '#### Elevation',
    '',
    ref.values('shadows', {
      exclude: ['shadows-inset', 'shadows-overlay', 'shadows-focus'],
    }),
    '',
    '#### Inset',
    '',
    ref.values('shadows-inset'),
    '',
    '#### Overlay elevation',
    '',
    'Floating surfaces such as popovers, menus, and tooltips.',
    '',
    ref.values('shadows-overlay'),
    '',
    '#### Focus rings',
    '',
    ref.values('shadows-focus'),
  );

  section(
    '---',
    '',
    '### Focus offset',
    '',
    'Controls the gap between a focused element and its focus ring.',
    '',
    ref.values('spacing-focus-offset'),
  );

  section(
    '---',
    '',
    '### Motion',
    '',
    '#### Durations',
    '',
    ref.values('durations'),
    '',
    '#### Easings',
    '',
    ref.values('easings'),
  );

  section(
    '---',
    '',
    '### Spacing scale',
    '',
    'The full spacing scale used for margins, padding, and gaps. Only custom values',
    'from `panda.config.ts` are listed above in component sizing; the rest follow the',
    'default Panda CSS spacing scale (`--silver-spacing-0` through',
    '`--silver-spacing-96`).',
  );

  return lines.join('\n');
}

export interface GeneratedTheme {
  markdown: string;
  /**
   * Swatch file name → SVG source.
   */
  swatches: Map<string, string>;
}

/**
 * THEME.md and its swatches for a Panda token stylesheet, formatted.
 */
export async function generateTheme(css: string): Promise<GeneratedTheme> {
  const ref = new ReferenceBuilder(parseTokens(css));
  const markdown = await prettier.format(buildMarkdown(ref), {
    ...(await prettier.resolveConfig(THEME_PATH)),
    filepath: THEME_PATH,
  });
  const swatches = new Map(
    [...ref.hexes].sort().map(hex => [swatchFile(hex), createSvg(hex)]),
  );
  return {markdown, swatches};
}

async function main(): Promise<void> {
  const {markdown, swatches} = await generateTheme(readTokenCss());
  fs.mkdirSync(SWATCH_DIR, {recursive: true});
  let removed = 0;
  for (const file of fs.readdirSync(SWATCH_DIR)) {
    if (file.endsWith('.svg') && !swatches.has(file)) {
      fs.unlinkSync(path.join(SWATCH_DIR, file));
      removed++;
    }
  }
  for (const [file, svg] of swatches) {
    fs.writeFileSync(path.join(SWATCH_DIR, file), svg);
  }
  fs.writeFileSync(THEME_PATH, markdown);
  log(
    `Generated ${swatches.size} color swatches, removed ${removed} unused ` +
      'swatches, and THEME.md',
  );
}

// Write files only when run directly, not when imported by the test.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
