import {renderHook} from '@testing-library/react';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {useEntryError} from 'internal/useEntryError';

type Props = {error: {kind: string; text: string} | null; isFinished?: boolean};

function setUp(initialProps: Props) {
  const onAllowed = vi.fn();
  const onEntryErrorChange = vi.fn();
  const {rerender, unmount} = renderHook(
    (props: Props) => useEntryError({...props, onAllowed, onEntryErrorChange}),
    {initialProps, wrapper: StrictMode},
  );
  return {onAllowed, onEntryErrorChange, rerender, unmount};
}

describe('useEntryError', () => {
  it('reports each error once, then null', () => {
    const {onEntryErrorChange, rerender} = setUp({error: null});
    expect(onEntryErrorChange).not.toHaveBeenCalled();

    const calls = [
      {kind: 'a', text: '1'},
      {kind: 'a', text: '1'},
      {kind: 'a', text: '2'},
      {kind: 'b', text: '2'},
      null,
      null,
    ];
    calls.forEach(error => rerender({error}));
    expect(onEntryErrorChange.mock.calls).toEqual([
      [{kind: 'a', text: '1'}],
      [{kind: 'a', text: '2'}],
      [{kind: 'b', text: '2'}],
      [null],
    ]);
  });

  it('reports null on unmount only while there is an error', () => {
    const rejected = setUp({error: null});
    rejected.rerender({error: {kind: 'a', text: '1'}});
    rejected.unmount();
    expect(rejected.onEntryErrorChange).toHaveBeenLastCalledWith(null);

    const allowed = setUp({error: null});
    allowed.unmount();
    expect(allowed.onEntryErrorChange).not.toHaveBeenCalled();
  });

  it('says when a finished entry becomes allowed', () => {
    const {onAllowed, rerender} = setUp({error: null});
    rerender({error: {kind: 'a', text: '1'}, isFinished: true});
    expect(onAllowed).not.toHaveBeenCalled();
    rerender({error: null, isFinished: true});
    rerender({error: null, isFinished: true});
    expect(onAllowed).toHaveBeenCalledOnce();
  });
});
