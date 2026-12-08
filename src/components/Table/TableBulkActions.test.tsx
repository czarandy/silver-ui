import {act, render, renderHook, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Button} from 'components/Button';
import {Table} from 'components/Table/Table';
import {TableBulkActions} from 'components/Table/TableBulkActions';
import {
  useTableSelection,
  useTableSelectionState,
} from 'components/Table/plugins/selection';
import {Text} from 'components/Text';

// `useAnnounce` defers each message by one animation frame; drive the frame
// queue by hand so assertions land on an exact state.
let pendingFrames: (FrameRequestCallback | null)[] = [];

function flushFrames(): void {
  const frames = pendingFrames;
  pendingFrames = [];
  act(() => {
    for (const frame of frames) {
      frame?.(0);
    }
  });
}

beforeEach(() => {
  pendingFrames = [];
  vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(callback =>
    pendingFrames.push(callback),
  );
  vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(handle => {
    pendingFrames[handle - 1] = null;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

interface Row extends Record<string, unknown> {
  id: string;
  isLocked?: boolean;
  name: string;
}

const rows: Row[] = [
  {id: 'a', name: 'Alpha'},
  {id: 'b', name: 'Beta'},
  {id: 'c', isLocked: true, name: 'Gamma'},
];

// The announcer's polite region. Buttons carry their own (non-atomic) status
// regions for loading state, so pick the atomic one.
function getPoliteRegion(): HTMLElement {
  const regions = screen
    .getAllByRole('status')
    .filter(region => region.getAttribute('aria-atomic') === 'true');
  expect(regions).toHaveLength(1);
  return regions[0];
}

const noKeys: string[] = [];

function SelectableTable({
  data = rows,
  initialKeys = noKeys,
  onDelete,
}: {
  data?: Row[];
  initialKeys?: string[];
  onDelete?: (keys: Set<string>) => void;
}): React.JSX.Element {
  const [selectedKeys, setSelectedKeys] = useState(() => new Set(initialKeys));
  const selection = useTableSelectionState({
    data,
    getIsItemEnabled: item => item.isLocked !== true,
    idKey: 'id',
    selectedKeys,
    setSelectedKeys,
  });
  const selectionPlugin = useTableSelection(selection.selectionConfig);
  return (
    <>
      <TableBulkActions
        actions={
          <Button label="Delete" onClick={() => onDelete?.(selectedKeys)} />
        }
        onClearSelection={selection.clearSelection}
        selectedCount={selection.selectedCount}
      />
      <Table
        columns={[{header: 'Name', key: 'name'}]}
        data={data}
        idKey="id"
        plugins={{selectionPlugin}}
      />
    </>
  );
}

describe('TableBulkActions', () => {
  it('renders no toolbar while nothing is selected', () => {
    render(<TableBulkActions onClearSelection={() => {}} selectedCount={0} />);

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(getPoliteRegion()).toBeEmptyDOMElement();
  });

  it('shows the count, a clear button, and the actions in a labelled toolbar', () => {
    render(
      <TableBulkActions
        actions={<Button label="Archive" />}
        onClearSelection={() => {}}
        selectedCount={3}
      />,
    );

    const toolbar = screen.getByRole('toolbar', {name: 'Bulk actions'});
    expect(within(toolbar).getByText('3 selected')).toBeInTheDocument();
    expect(
      within(toolbar).getByRole('button', {name: 'Clear selection'}),
    ).toBeInTheDocument();
    expect(
      within(toolbar).getByRole('button', {name: 'Archive'}),
    ).toBeInTheDocument();
  });

  it('renders the count as supporting text, distinct from the clear button', () => {
    render(<TableBulkActions onClearSelection={() => {}} selectedCount={3} />);
    render(<Text type="supporting">reference</Text>);

    expect(screen.getByText('3 selected')).toHaveClass(
      screen.getByText('reference').className,
      {exact: true},
    );
  });

  it('does not announce the initial count', () => {
    render(<TableBulkActions onClearSelection={() => {}} selectedCount={2} />);
    flushFrames();

    expect(getPoliteRegion()).toBeEmptyDOMElement();
  });

  it('announces count changes politely, including clearing to zero', () => {
    const {rerender} = render(
      <TableBulkActions onClearSelection={() => {}} selectedCount={0} />,
    );
    const region = getPoliteRegion();
    expect(region).toHaveAttribute('aria-live', 'polite');

    rerender(
      <TableBulkActions onClearSelection={() => {}} selectedCount={2} />,
    );
    flushFrames();
    expect(region).toHaveTextContent('2 selected');

    rerender(
      <TableBulkActions onClearSelection={() => {}} selectedCount={0} />,
    );
    flushFrames();
    // The same live region persists while the toolbar is hidden.
    expect(getPoliteRegion()).toBe(region);
    expect(region).toHaveTextContent('0 selected');
  });

  it('does not re-announce when only the formatter identity changes', () => {
    const {rerender} = render(
      <TableBulkActions
        formatSelectedCount={count => `${count} rows`}
        onClearSelection={() => {}}
        selectedCount={1}
      />,
    );
    rerender(
      <TableBulkActions
        formatSelectedCount={count => `${count} rows`}
        onClearSelection={() => {}}
        selectedCount={1}
      />,
    );
    flushFrames();

    expect(getPoliteRegion()).toBeEmptyDOMElement();
  });

  it('uses custom labels and count formatting', () => {
    const {rerender} = render(
      <TableBulkActions
        clearLabel="Deselect"
        formatSelectedCount={count => `${count} row(s) chosen`}
        label="Row actions"
        onClearSelection={() => {}}
        selectedCount={1}
      />,
    );
    rerender(
      <TableBulkActions
        clearLabel="Deselect"
        formatSelectedCount={count => `${count} row(s) chosen`}
        label="Row actions"
        onClearSelection={() => {}}
        selectedCount={4}
      />,
    );
    flushFrames();

    const toolbar = screen.getByRole('toolbar', {name: 'Row actions'});
    expect(within(toolbar).getByText('4 row(s) chosen')).toBeInTheDocument();
    expect(
      within(toolbar).getByRole('button', {name: 'Deselect'}),
    ).toBeInTheDocument();
    expect(getPoliteRegion()).toHaveTextContent('4 row(s) chosen');
  });

  it('calls onClearSelection when the clear button is pressed', async () => {
    const onClearSelection = vi.fn();
    render(
      <TableBulkActions
        onClearSelection={onClearSelection}
        selectedCount={1}
      />,
    );

    await userEvent.click(
      screen.getByRole('button', {name: 'Clear selection'}),
    );

    expect(onClearSelection).toHaveBeenCalledTimes(1);
  });

  it('forwards className, style, data-testid, dividers, size, and ref', () => {
    let toolbarElement: HTMLDivElement | null = null;
    render(
      <TableBulkActions
        className="custom-bar"
        data-testid="bulk"
        dividers={['bottom']}
        onClearSelection={() => {}}
        ref={element => {
          toolbarElement = element;
        }}
        selectedCount={1}
        size="sm"
        style={{color: 'rgb(255, 0, 0)'}}
      />,
    );

    const toolbar = screen.getByTestId('bulk');
    expect(toolbar).toBe(toolbarElement);
    expect(toolbar).toHaveClass('custom-bar');
    expect(toolbar).toHaveStyle({color: 'rgb(255, 0, 0)'});
  });

  it('tracks table selection and clears it', async () => {
    render(<SelectableTable />);
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();

    const [alpha, beta] = screen.getAllByRole('checkbox', {name: 'Select row'});
    await userEvent.click(alpha);
    await userEvent.click(beta);
    flushFrames();

    const toolbar = screen.getByRole('toolbar', {name: 'Bulk actions'});
    expect(within(toolbar).getByText('2 selected')).toBeInTheDocument();
    expect(getPoliteRegion()).toHaveTextContent('2 selected');

    await userEvent.click(
      within(toolbar).getByRole('button', {name: 'Clear selection'}),
    );
    flushFrames();

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(getPoliteRegion()).toHaveTextContent('0 selected');
  });

  it('passes the current selection to caller actions', async () => {
    const onDelete = vi.fn();
    render(<SelectableTable initialKeys={['a', 'b']} onDelete={onDelete} />);

    await userEvent.click(screen.getByRole('button', {name: 'Delete'}));

    expect(onDelete).toHaveBeenCalledWith(new Set(['a', 'b']));
  });
});

describe('useTableSelectionState bulk helpers', () => {
  function renderSelectionState(initialKeys: string[]) {
    return renderHook(() => {
      const [selectedKeys, setSelectedKeys] = useState(
        () => new Set(initialKeys),
      );
      const selection = useTableSelectionState({
        data: rows,
        getIsItemEnabled: item => item.isLocked !== true,
        idKey: 'id',
        selectedKeys,
        setSelectedKeys,
      });
      return {selectedKeys, selection};
    });
  }

  it('counts every selected key, including keys outside data', () => {
    const {result} = renderSelectionState(['a', 'off-page']);

    expect(result.current.selection.selectedCount).toBe(2);
  });

  it('clears changeable and off-page keys but keeps locked rows selected', () => {
    const {result} = renderSelectionState(['a', 'c', 'off-page']);

    act(() => result.current.selection.clearSelection());

    expect(result.current.selectedKeys).toEqual(new Set(['c']));
    expect(result.current.selection.selectedCount).toBe(1);
  });

  it('clears to an empty selection when no selected row is locked', () => {
    const {result} = renderSelectionState(['a', 'b']);

    act(() => result.current.selection.clearSelection());

    expect(result.current.selectedKeys).toEqual(new Set());
    expect(result.current.selection.selectedCount).toBe(0);
  });
});
