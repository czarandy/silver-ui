import {render, screen} from '@testing-library/react';
import {createRef} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {Splitter, SplitterPane} from 'components/Splitter';

// Resizing needs real layout, so it is covered in Splitter.browser.test.tsx.
describe('Splitter', () => {
  it('renders a labelled handle between each pair of panes', () => {
    render(
      <Splitter>
        <SplitterPane label="Files">One</SplitterPane>
        <SplitterPane>Two</SplitterPane>
        <SplitterPane label="Unused">Three</SplitterPane>
      </Splitter>,
    );

    const handles = screen.getAllByRole('separator');
    expect(handles).toHaveLength(2);
    expect(handles[0]).toHaveAccessibleName('Resize Files');
    expect(handles[1]).toHaveAccessibleName('Resize');
    expect(handles[0]).toHaveAttribute('tabindex', '0');
  });

  it('sets the handle orientation across the pane orientation', () => {
    const panes = [
      <SplitterPane key="a">One</SplitterPane>,
      <SplitterPane key="b">Two</SplitterPane>,
    ];
    const {rerender} = render(<Splitter>{panes}</Splitter>);
    expect(screen.getByRole('separator')).toHaveAttribute(
      'aria-orientation',
      'vertical',
    );
    rerender(<Splitter orientation="vertical">{panes}</Splitter>);
    expect(screen.getByRole('separator')).toHaveAttribute(
      'aria-orientation',
      'horizontal',
    );
  });

  it('skips empty children and supports panes from wrapper components', () => {
    function Sidebar() {
      return <SplitterPane label="Sidebar">Sidebar</SplitterPane>;
    }
    const renderSplitter = (hasDetails: boolean) => (
      <Splitter>
        <Sidebar />
        <SplitterPane label="Content">Content</SplitterPane>
        {hasDetails ? <SplitterPane>Details</SplitterPane> : null}
      </Splitter>
    );
    const {rerender} = render(renderSplitter(false));
    expect(screen.getAllByRole('separator')).toHaveLength(1);
    rerender(renderSplitter(true));
    expect(screen.getAllByRole('separator')).toHaveLength(2);
  });

  it('forwards refs, class names, styles, and test IDs', () => {
    const rootRef = createRef<HTMLDivElement>();
    const paneRef = createRef<HTMLDivElement>();
    render(
      <Splitter
        className="root"
        data-testid="root"
        ref={rootRef}
        style={{color: 'red'}}>
        <SplitterPane
          className="pane"
          data-testid="pane"
          ref={paneRef}
          style={{color: 'blue'}}>
          One
        </SplitterPane>
      </Splitter>,
    );
    const root = screen.getByTestId('root');
    expect(rootRef.current).toBe(root);
    expect(root).toHaveClass('root');
    expect(root).toHaveStyle({color: 'rgb(255, 0, 0)'});
    const pane = screen.getByTestId('pane');
    expect(paneRef.current).toBe(pane);
    expect(pane).toHaveClass('pane');
    expect(pane).toHaveStyle({color: 'rgb(0, 0, 255)'});
  });

  it('throws when a pane is rendered outside a splitter', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<SplitterPane />)).toThrow(
      'SplitterPane must be used within a Splitter.',
    );
  });
});
