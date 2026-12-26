import {dirname, resolve} from 'path';
import {fileURLToPath} from 'url';
import {playwright} from '@vitest/browser-playwright';
import {defineConfig} from 'vitest/config';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      components: resolve(__dirname, 'src/components'),
      hooks: resolve(__dirname, 'src/hooks'),
      internal: resolve(__dirname, 'src/internal'),
      relay: resolve(__dirname, 'src/relay'),
      // Resolve the published package specifier to library source so the site
      // tests run without a prior library build (CI does not build dist).
      'silver-ui': resolve(__dirname, 'src/index.ts'),
      'styled-system': resolve(__dirname, 'styled-system'),
      themes: resolve(__dirname, 'src/themes'),
      utils: resolve(__dirname, 'src/utils'),
    },
  },
  test: {
    testTimeout: 20000,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          globals: true,
          environment: 'jsdom',
          setupFiles: ['./src/test-setup.ts'],
          include: [
            'src/**/*.test.{ts,tsx}',
            'site/src/**/*.test.{ts,tsx}',
            'site/scripts/**/*.test.ts',
            'eslint/**/*.test.{js,ts}',
            'scripts/**/*.test.{js,mjs,ts}',
          ],
          exclude: ['**/node_modules/**', 'src/**/*.browser.test.{ts,tsx}'],
          css: true,
        },
      },
      {
        // Layout-dependent behavior that jsdom cannot compute runs in real
        // Chromium. Suites where WebKit behavior has differed also run there.
        // TreeView focus tests run in Chromium, Firefox and WebKit.
        extends: true,
        // Pre-bundle up front: dependencies discovered mid-run make Vite
        // reload the page, which can load a second copy of React.
        optimizeDeps: {
          include: [
            '@js-temporal/polyfill',
            '@storybook/react',
            '@testing-library/react',
            'lucide-react',
            'react',
            'react-dom',
            'react-dom/client',
            'react/jsx-dev-runtime',
            'react/jsx-runtime',
          ],
        },
        test: {
          name: 'browser',
          globals: true,
          include: ['src/**/*.browser.test.{ts,tsx}'],
          setupFiles: ['./vitest.browser-setup.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [
              {browser: 'chromium'},
              {
                browser: 'firefox',
                name: 'browser-firefox',
                include: ['src/components/TreeView/TreeView.browser.test.tsx'],
              },
              {
                browser: 'webkit',
                name: 'browser-webkit',
                include: [
                  'src/components/TreeView/TreeView.browser.test.tsx',
                  'src/components/CheckboxInput/CheckboxInput.browser.test.tsx',
                  'src/components/Switch/Switch.browser.test.tsx',
                  'src/components/Text/Text.browser.test.tsx',
                  'src/components/Select/Select.browser.test.tsx',
                  'src/components/Link/Link.browser.test.tsx',
                  'src/components/Pagination/Pagination.browser.test.tsx',
                  'src/components/RadioGroup/RadioGroup.browser.test.tsx',
                  'src/components/Field/InputEndContent.browser.test.tsx',
                  'src/components/TextInput/TextInput.browser.test.tsx',
                  'src/components/NumberInput/NumberInput.browser.test.tsx',
                  'src/components/Stepper/Stepper.browser.test.tsx',
                  'src/hooks/useClipboard.browser.test.tsx',
                ],
              },
            ],
            viewport: {width: 1280, height: 720},
            screenshotFailures: false,
          },
        },
      },
    ],
  },
});
