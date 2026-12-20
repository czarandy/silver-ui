import {act, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {DateInput} from 'components/DateInput/DateInput';
import {DateRangeInput} from 'components/DateRangeInput/DateRangeInput';
import {NumberInput} from 'components/NumberInput/NumberInput';
import {TimeInput} from 'components/TimeInput/TimeInput';
import {plainDateCreate} from 'internal/plainDate';
import {Temporal} from 'internal/temporal';

const start = plainDateCreate(2026, 5, 10);
const range = {start, end: plainDateCreate(2026, 5, 12)};
const time = Temporal.PlainTime.from('09:00');
const error = {type: 'error'} as const;
const props = {label: 'Value', hasClear: true, onChange: () => {}} as const;

describe('InputEndContent', () => {
  it.each(['TimeInput', 'DateInput', 'DateRangeInput'])(
    'keeps Clear in place when a status appears in %s',
    name => {
      function field(status?: typeof error) {
        if (name === 'TimeInput') {
          return <TimeInput {...props} status={status} value={time} />;
        }
        if (name === 'DateInput') {
          return <DateInput {...props} status={status} value={start} />;
        }
        return <DateRangeInput {...props} status={status} value={range} />;
      }
      const {rerender} = render(field());
      const clear = () =>
        screen
          .getByRole('button', {name: 'Clear Value'})
          .getBoundingClientRect();
      const before = clear();
      expect(before.width).toBeGreaterThan(0);
      rerender(field(error));
      expect(clear().left).toBeCloseTo(before.left);
    },
  );

  it.each(['NumberInput', 'TimeInput', 'DateRangeInput'])(
    'returns focus to %s after pressing Enter on Clear',
    async name => {
      function Example() {
        const [empty, setEmpty] = useState(false);
        const shared = {
          ...props,
          onChange: (value: unknown) => setEmpty(value === null),
        };
        if (name === 'NumberInput') {
          return (
            <NumberInput {...shared} units="kg" value={empty ? null : 42} />
          );
        }
        if (name === 'TimeInput') {
          return (
            <TimeInput {...shared} status={error} value={empty ? null : time} />
          );
        }
        return (
          <DateRangeInput
            {...shared}
            status={error}
            value={empty ? null : range}
          />
        );
      }
      render(<Example />);
      const clear = screen.getByRole('button', {name: 'Clear Value'});
      act(() => clear.focus());
      expect(clear).toHaveFocus();
      // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keyboard events update React state.
      await act(async () => {
        await userEvent.keyboard('{Enter}');
      });
      expect(clear).not.toBeVisible();
      expect(screen.getByLabelText('Value')).toHaveFocus();
    },
  );
});
