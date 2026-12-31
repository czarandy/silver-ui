import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import useResizeHandle from 'internal/useResizeHandle';

const session = {
  cancel: vi.fn(),
  commit: vi.fn(),
  maxDelta: 300,
  minDelta: -200,
  resize: vi.fn(),
};

function Handle({axis}: {axis: 'x' | 'y'}): React.JSX.Element {
  const props = useResizeHandle({axis, onResizeStart: () => session});
  return <div {...props} data-testid="handle" />;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useResizeHandle', () => {
  it('reports deltas along its axis', () => {
    render(<Handle axis="y" />);
    const handle = screen.getByTestId('handle');
    fireEvent.pointerDown(handle, {clientX: 5, clientY: 100});
    fireEvent.pointerMove(window, {clientX: 50, clientY: 130});
    fireEvent.pointerUp(window, {clientX: 50, clientY: 140});
    fireEvent.pointerMove(window, {clientX: 50, clientY: 500});
    expect(session.resize.mock.calls).toEqual([[30]]);
    expect(session.commit.mock.calls).toEqual([[40]]);
  });

  it('ignores secondary buttons and other pointers', () => {
    render(<Handle axis="x" />);
    const handle = screen.getByTestId('handle');
    fireEvent.pointerDown(handle, {button: 2, clientX: 0});
    fireEvent.pointerMove(window, {clientX: 30});
    expect(session.resize).not.toHaveBeenCalled();

    fireEvent.pointerDown(handle, {clientX: 0, pointerId: 1});
    fireEvent.pointerMove(window, {clientX: 30, pointerId: 2});
    fireEvent.pointerUp(window, {clientX: 30, pointerId: 2});
    fireEvent.pointerCancel(window, {pointerId: 2});
    expect(session.resize).not.toHaveBeenCalled();
    expect(session.commit).not.toHaveBeenCalled();
    expect(session.cancel).not.toHaveBeenCalled();
  });

  it('commits key presses, leaving cross-axis arrows alone', () => {
    render(<Handle axis="y" />);
    const handle = screen.getByTestId('handle');
    for (const init of [
      {key: 'ArrowUp'},
      {key: 'ArrowDown', shiftKey: true},
      {key: 'Home'},
      {key: 'End'},
    ]) {
      expect(fireEvent.keyDown(handle, init)).toBe(false);
    }
    expect(fireEvent.keyDown(handle, {key: 'ArrowLeft'})).toBe(true);
    expect(session.commit.mock.calls).toEqual([[-10], [50], [-200], [300]]);
  });
});
