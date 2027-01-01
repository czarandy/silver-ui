import {act, fireEvent, renderHook, waitFor} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {useHoldDuringPress} from 'internal/useHoldDuringPress';

function setUp() {
  return renderHook(({value}) => useHoldDuringPress(value), {
    initialProps: {value: 'old'},
  });
}

describe('useHoldDuringPress', () => {
  it('changes right away when nothing is pressed', () => {
    const {rerender, result} = setUp();
    act(() => result.current[1]());
    rerender({value: 'new'});
    expect(result.current[0]).toBe('new');
  });

  // A press that starts a drag ends without a mouseup.
  it.each(['mouseUp', 'dragEnd'] as const)(
    'keeps the first value until after %s',
    async endEvent => {
      const {rerender, result} = setUp();
      fireEvent.mouseDown(document.body);
      act(() => result.current[1]());
      rerender({value: 'new'});
      act(() => result.current[1]());
      rerender({value: 'newer'});
      expect(result.current[0]).toBe('old');

      fireEvent[endEvent](document.body);
      expect(result.current[0]).toBe('old');
      await waitFor(() => expect(result.current[0]).toBe('newer'));
    },
  );
});
