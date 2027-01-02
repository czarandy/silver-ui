import {render, screen} from '@testing-library/react';
import {expect, it} from 'vitest';
import {CheckboxGroup} from 'components/CheckboxGroup/CheckboxGroup';
import {CheckboxGroupItem} from 'components/CheckboxGroup/CheckboxGroupItem';
import {firstLineCenter, verticalCenter} from 'internal/testHelpers';

// jsdom has no layout, so it cannot show where the checkbox sits.
it('levels the checkbox with the first line of a wrapping label', () => {
  const text = 'A label long enough to wrap over several lines';
  render(
    <div style={{width: 200}}>
      <CheckboxGroup label="Choices" onChange={() => {}} value={[]}>
        <CheckboxGroupItem
          align="first-line"
          description="Description"
          label={text}
          value="first"
        />
      </CheckboxGroup>
    </div>,
  );
  const label = screen.getByText(text);
  expect(label.getBoundingClientRect().height).toBeGreaterThan(40);
  const control = verticalCenter(screen.getByRole('checkbox'));
  expect(Math.abs(control - firstLineCenter(label))).toBeLessThanOrEqual(1);
});
