import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {useState, type ReactNode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Layout, LayoutHeader} from 'components/Layout';
import {
  Splitter,
  SplitterPane,
  type SplitterProps,
  type SplitterSize,
} from 'components/Splitter';

function renderSplitter(
  children: ReactNode,
  props: Partial<SplitterProps> = {},
) {
  const frame = (width: number) => (
    <div data-testid="frame" style={{height: 400, width}}>
      <Splitter {...props}>{children}</Splitter>
    </div>
  );
  const {rerender} = render(frame(1000));
  return {
    resizeFrame: (width: number) => {
      rerender(frame(width));
    },
  };
}

function width(testId: string): number {
  return screen.getByTestId(testId).getBoundingClientRect().width;
}

function height(testId: string): number {
  return screen.getByTestId(testId).getBoundingClientRect().height;
}

function drag(
  handle: HTMLElement,
  delta: number,
  end: 'pointerUp' | 'pointerCancel' = 'pointerUp',
) {
  // Synthetic pointers cannot be captured.
  handle.setPointerCapture = () => {};
  const at = (offset: number) => ({
    clientX: 500 + offset,
    clientY: 500 + offset,
    pointerId: 1,
  });
  fireEvent.pointerDown(handle, at(0));
  fireEvent.pointerMove(window, at(delta / 2));
  fireEvent.pointerMove(window, at(delta));
  fireEvent[end](window, at(delta));
}

describe('Splitter layout', () => {
  it('resizes with a real mouse drag', async () => {
    renderSplitter([
      <SplitterPane data-testid="a" defaultSize={240} key="a" label="A" />,
      <SplitterPane data-testid="b" key="b" />,
    ]);
    expect(width('a')).toBe(240);
    expect(width('b')).toBe(759);

    // Drops at the center of the second pane.
    await userEvent.dragAndDrop(
      screen.getByRole('separator'),
      screen.getByTestId('b'),
    );
    expect(width('a')).toBeGreaterThan(600);
    expect(width('a') + width('b')).toBe(999);
    expect(screen.getByRole('separator')).toHaveFocus();
  });

  it('keeps sizes when a handle is pressed without moving', async () => {
    const onSizeChange = vi.fn();
    renderSplitter([
      <SplitterPane defaultSize={500} key="a" onSizeChange={onSizeChange} />,
      <SplitterPane key="b" minSize={200} />,
      <SplitterPane defaultSize={500} key="c" onSizeChange={onSizeChange} />,
    ]);
    const [handle] = screen.getAllByRole('separator');
    drag(handle, 0);
    await userEvent.click(handle);
    expect(onSizeChange).not.toHaveBeenCalled();
  });

  it('renders no handle after the last pane, including in fragments', () => {
    const renderPanes = (hasDetails: boolean) => (
      <Splitter>
        <SplitterPane label="A" />
        <>
          <SplitterPane label="B" />
          {hasDetails ? <SplitterPane label="C" /> : null}
        </>
      </Splitter>
    );
    const {rerender} = render(renderPanes(false));
    expect(screen.getAllByRole('separator')).toHaveLength(1);
    rerender(renderPanes(true));
    expect(screen.getAllByRole('separator')).toHaveLength(2);
    expect(
      screen.getByRole('separator', {name: 'Resize B'}),
    ).toBeInTheDocument();
  });

  it('keeps the reported position current', async () => {
    const renderPanes = (
      frameWidth: number,
      {hasMiddle = true, minSize = 0} = {},
    ) => (
      <div style={{height: 100, width: frameWidth}}>
        <Splitter>
          <SplitterPane defaultSize={200} label="A" minSize={minSize} />
          {hasMiddle ? <SplitterPane defaultSize={200} label="B" /> : null}
          <SplitterPane />
        </Splitter>
      </div>
    );
    const {rerender} = render(renderPanes(1000));
    const handle = screen.getByRole('separator', {name: 'Resize A'});
    const expectPosition = async (min: number, now: number, max: number) => {
      await waitFor(() => {
        expect([
          handle.getAttribute('aria-valuemin'),
          handle.getAttribute('aria-valuenow'),
          handle.getAttribute('aria-valuemax'),
        ]).toEqual([String(min), String(now), String(max)]);
      });
    };
    await expectPosition(0, 20, 40);
    rerender(renderPanes(500));
    await expectPosition(0, 40, 80);
    rerender(renderPanes(500, {minSize: 100}));
    await expectPosition(20, 40, 80);
    rerender(renderPanes(500, {hasMiddle: false, minSize: 100}));
    await expectPosition(20, 40, 100);
    rerender(renderPanes(1000, {hasMiddle: false, minSize: 100}));
    await expectPosition(10, 20, 100);
  });

  it('clamps to the limits of both neighbors', () => {
    renderSplitter([
      <SplitterPane
        data-testid="a"
        defaultSize={240}
        key="a"
        maxSize={800}
        minSize={100}
      />,
      <SplitterPane data-testid="b" key="b" minSize="40%" />,
    ]);
    const handle = screen.getByRole('separator');
    drag(handle, -500);
    expect(width('a')).toBe(100);
    drag(handle, 900);
    expect(width('b')).toBeCloseTo(400, 0);
  });

  it('keeps a pixel pane fixed and a percentage pane proportional', () => {
    const {resizeFrame} = renderSplitter([
      <SplitterPane data-testid="a" defaultSize={200} key="a" />,
      <SplitterPane data-testid="b" key="b" />,
      <SplitterPane data-testid="c" defaultSize="30%" key="c" />,
    ]);
    const [first, second] = screen.getAllByRole('separator');
    drag(first, 50);
    drag(second, 100);
    expect(width('a')).toBe(250);
    expect(width('c')).toBeCloseTo(200, 0);

    resizeFrame(800);
    expect(width('a')).toBe(250);
    expect(width('c')).toBeCloseTo(160, 0);
  });

  it('leaves other panes alone when none of them has a size', () => {
    renderSplitter(
      ['a', 'b', 'c'].map(id => <SplitterPane data-testid={id} key={id} />),
    );
    const before = width('c');
    drag(screen.getAllByRole('separator')[0], 100);
    expect(width('c')).toBeCloseTo(before, 0);
    expect(width('a')).toBeCloseTo(before + 100, 0);
    expect(width('b')).toBeCloseTo(before - 100, 0);
  });

  it('follows the pointer while panes are squeezed below their size', () => {
    renderSplitter([
      <SplitterPane data-testid="a" defaultSize={500} key="a" />,
      <SplitterPane data-testid="b" key="b" minSize={200} />,
      <SplitterPane data-testid="c" defaultSize={500} key="c" />,
    ]);
    const before = {a: width('a'), c: width('c')};
    expect(before.a).toBeLessThan(500);
    drag(screen.getAllByRole('separator')[0], -100);
    expect(width('a')).toBeCloseTo(before.a - 100, 0);
    expect(width('c')).toBeCloseTo(before.c, 0);
  });

  it('fills the splitter when every pane has a size', () => {
    renderSplitter([
      <SplitterPane data-testid="a" defaultSize={200} key="a" />,
      <SplitterPane data-testid="b" defaultSize={200} key="b" />,
    ]);
    expect(width('b')).toBe(799);
    drag(screen.getByRole('separator'), 100);
    expect(width('a')).toBe(300);
    expect(width('b')).toBe(699);
  });

  it('restores the sizes when the drag is cancelled', () => {
    const onSizeChange = vi.fn();
    renderSplitter([
      <SplitterPane
        data-testid="a"
        defaultSize={240}
        key="a"
        onSizeChange={onSizeChange}
      />,
      <SplitterPane key="b" />,
    ]);
    drag(screen.getByRole('separator'), 100, 'pointerCancel');
    expect(width('a')).toBe(240);
    expect(onSizeChange.mock.calls).toEqual([[290], [340], [240]]);
  });

  it('resizes with the keyboard and reports the position', async () => {
    renderSplitter([
      <SplitterPane
        data-testid="a"
        defaultSize={300}
        key="a"
        maxSize="60%"
        minSize={100}
      />,
      <SplitterPane key="b" />,
    ]);
    const handle = screen.getByRole('separator');
    await waitFor(() => {
      expect(handle).toHaveAttribute('aria-valuenow', '30');
    });
    expect(handle).toHaveAttribute('aria-valuemin', '10');
    expect(handle).toHaveAttribute('aria-valuemax', '60');

    handle.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(width('a')).toBe(310);
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(width('a')).toBe(260);
    await userEvent.keyboard('{ArrowDown}');
    expect(width('a')).toBe(260);
    await userEvent.keyboard('{Home}');
    expect(width('a')).toBe(100);
    await userEvent.keyboard('{End}');
    expect(width('a')).toBe(600);
    await waitFor(() => {
      expect(handle).toHaveAttribute('aria-valuenow', '60');
    });
  });

  it('stacks and resizes vertical panes', async () => {
    renderSplitter(
      [
        <SplitterPane data-testid="a" key="a" minSize={50} />,
        <SplitterPane data-testid="b" defaultSize="25%" key="b" />,
      ],
      {orientation: 'vertical'},
    );
    expect(height('b')).toBe(100);
    expect(width('a')).toBe(1000);
    const handle = screen.getByRole('separator');
    drag(handle, -40);
    expect(height('b')).toBeCloseTo(140, 0);
    handle.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(height('b')).toBeCloseTo(130, 0);
  });

  it('is controlled by size, keeping its unit', () => {
    const onSizeChange = vi.fn();
    function Controlled() {
      const [size, setSize] = useState<SplitterSize>('50%');
      return (
        <div style={{height: 100, width: 1000}}>
          <Splitter>
            <SplitterPane
              data-testid="a"
              onSizeChange={next => {
                onSizeChange(next);
                setSize(next);
              }}
              size={size}
            />
            <SplitterPane />
          </Splitter>
        </div>
      );
    }
    render(<Controlled />);
    drag(screen.getByRole('separator'), 100);
    expect(onSizeChange).toHaveBeenLastCalledWith('60%');
    expect(width('a')).toBe(600);
  });

  it('does not move when a controlled size is held', () => {
    renderSplitter([
      <SplitterPane data-testid="a" key="a" size={300} />,
      <SplitterPane key="b" />,
    ]);
    drag(screen.getByRole('separator'), 100);
    expect(width('a')).toBe(300);
  });

  it('resizes the right splitter when nested', () => {
    renderSplitter([
      <SplitterPane data-testid="outer" defaultSize={200} key="a" label="A" />,
      <SplitterPane key="b">
        <Splitter orientation="vertical">
          <SplitterPane data-testid="inner" defaultSize={100} label="B" />
          <SplitterPane />
        </Splitter>
      </SplitterPane>,
    ]);
    drag(screen.getByRole('separator', {name: 'Resize B'}), 50);
    expect(height('inner')).toBe(150);
    expect(width('outer')).toBe(200);
    drag(screen.getByRole('separator', {name: 'Resize A'}), 50);
    expect(height('inner')).toBe(150);
    expect(width('outer')).toBe(250);
  });

  it('fills the content region of a Layout and scrolls inside the panes', () => {
    render(
      <div style={{height: 400, width: 1000}}>
        <Layout
          content={
            <Splitter data-testid="splitter">
              <SplitterPane data-testid="a">
                <div style={{height: 2000}} />
              </SplitterPane>
              <SplitterPane />
            </Splitter>
          }
          header={<LayoutHeader data-testid="header" title="Title" />}
        />
      </div>,
    );
    expect(width('splitter')).toBe(1000);
    expect(height('splitter')).toBeCloseTo(400 - height('header'), 0);
    expect(height('a')).toBe(height('splitter'));
  });
});
