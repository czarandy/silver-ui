import {expect, it} from 'vitest';
import {capitalize} from 'components/Table/columnUtils';

it('uppercases an initial Deseret letter outside the BMP', () => {
  expect(capitalize('𐐨bc')).toBe('𐐀bc');
});
