import {describe, expect, it} from 'vitest';
import {alertRecipe} from 'components/Alert/Alert.recipe';
import {buttonRecipe} from 'components/Button/Button.recipe';
import {textRecipe} from 'components/Text/Text.recipe';
import {toastRecipe} from 'components/Toast/Toast.recipe';
import {
  inheritanceResetStyles,
  surfaceThemeProperties,
} from 'internal/inheritanceReset';

// cva and sva both keep their full definition (base, variants, compound
// variants) on `config` at runtime; Panda only types it for cva.
function getDefinition(recipe: object): string {
  return JSON.stringify(Reflect.get(recipe, 'config'));
}

function getMatches(source: string, pattern: RegExp): string[] {
  return [...new Set(Array.from(source.matchAll(pattern), match => match[1]))];
}

describe('inheritanceResetStyles', () => {
  it('resets every themeable property that Text and Button read', () => {
    // A themeable property is read with a fallback to the theme default;
    // token variables are read without one.
    const read = getMatches(
      getDefinition(textRecipe) + getDefinition(buttonRecipe),
      /var\((--silver-[\w-]+),/g,
    );

    expect(read.sort()).toEqual([...surfaceThemeProperties].sort());
  });

  it.each([
    ['Alert', alertRecipe],
    ['Toast', toastRecipe],
  ])('resets every custom property %s sets', (_, recipe) => {
    const set = getMatches(getDefinition(recipe), /"(--silver-[\w-]+)":/g);

    expect(set.length).toBeGreaterThan(0);
    expect(surfaceThemeProperties).toEqual(expect.arrayContaining(set));
  });

  it('resets each property to its theme default', () => {
    for (const property of surfaceThemeProperties) {
      expect(inheritanceResetStyles).toHaveProperty([property], 'initial');
    }
  });
});
