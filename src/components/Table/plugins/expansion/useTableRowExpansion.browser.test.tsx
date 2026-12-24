import {render, screen} from '@testing-library/react';
import {useMemo} from 'react';
import {expect, it} from 'vitest';
import {Table} from 'components/Table/Table';
import {useTableRowExpansion} from 'components/Table/plugins/expansion/useTableRowExpansion';
import type {TableColumn} from 'components/Table/types';

interface Row extends Record<string, unknown> {
  id: string;
}

const rows: Row[] = [{id: 'docs'}, {id: 'readme'}];
const columns: TableColumn<Row>[] = [{header: 'ID', key: 'id'}];

function ExpandableTable({expandableId}: {expandableId: string}) {
  const expansion = useTableRowExpansion<Row>({
    expandedKeys: new Set(),
    getDepth: () => 0,
    getIsRowExpandable: item => item.id === expandableId,
    getRowKey: item => item.id,
    hasRowClickExpansion: true,
    onToggleRow: () => {},
  });
  const plugins = useMemo(() => ({expansion}), [expansion]);
  return <Table columns={columns} data={rows} idKey="id" plugins={plugins} />;
}

it('shows a pointer only on expandable rows, as expandability changes', () => {
  const getCursor = (name: string) => {
    // eslint-disable-next-line testing-library/no-node-access -- the cursor is set on the row
    const row = screen.getByRole('cell', {name}).closest('tr');
    return getComputedStyle(row as HTMLElement).cursor;
  };
  const {rerender} = render(<ExpandableTable expandableId="docs" />);
  expect(getCursor('docs')).toBe('pointer');
  expect(getCursor('readme')).toBe('auto');

  rerender(<ExpandableTable expandableId="readme" />);
  expect(getCursor('docs')).toBe('auto');
  expect(getCursor('readme')).toBe('pointer');
});
