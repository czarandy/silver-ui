// Setup for the `browser` Vitest project: loads the library styles, which
// the layout-dependent tests need.
import './src/index.css';
import './src/internal/installTemporalPolyfill';
import {beforeAll} from 'vitest';
import {userEvent} from 'vitest/browser';

// Test files share a page, so the pointer can start where the last file left it
// and hover what this one renders. Move it to the far corner instead.
beforeAll(async () => {
  await userEvent.hover(document.documentElement, {
    position: {x: window.innerWidth - 1, y: window.innerHeight - 1},
  });
});
