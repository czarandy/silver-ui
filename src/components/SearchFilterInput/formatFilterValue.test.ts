import {describe, expect, it} from 'vitest';
import {formatFilterValue} from 'components/SearchFilterInput/formatFilterValue';

describe('filter label length', () => {
  it.each(['👍🏽', '👨‍👩‍👧‍👦', '🇰🇷', 'e\u0301', '한'])(
    'keeps %s intact at the truncation boundary',
    character => {
      expect(
        formatFilterValue(
          {type: 'string'},
          {type: 'string', value: character + 'ab'},
          2,
        ),
      ).toBe(character + '...');
    },
  );

  it('shows list entries that exactly fit the label', () => {
    expect(
      formatFilterValue(
        {type: 'string_list'},
        {type: 'string_list', value: ['🇰🇷', 'B']},
        4,
      ),
    ).toBe('🇰🇷, B');
  });
});
