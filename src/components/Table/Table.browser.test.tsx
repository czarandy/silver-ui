import {render, screen, within} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Card} from 'components/Card';
import {Table, type TableProps} from 'components/Table/Table';
import {pixel} from 'components/Table/columnUtils';
import {
  useTableSortable,
  type TableSortState,
} from 'components/Table/plugins/sortable';
import type {TableColumn, TableColumnAlign} from 'components/Table/types';
import type {SpacingToken} from 'internal/spacingTokens';

type SortState = 'unsorted' | 'ascending' | 'descending' | 'multi-sort';

interface Row extends Record<string, unknown> {
  amount: number;
  name: string;
}

function SortableTable({
  align,
  direction,
  state,
}: {
  align: TableColumnAlign | undefined;
  direction: 'ltr' | 'rtl';
  state: SortState;
}): React.JSX.Element {
  const columns: TableColumn<Row>[] = [
    {align, header: 'Amount', key: 'amount', sortable: true},
    {header: 'Name', key: 'name', sortable: true},
  ];
  const sort: TableSortState =
    state === 'unsorted'
      ? []
      : state === 'multi-sort'
        ? [
            {direction: 'ascending', sortKey: 'amount'},
            {direction: 'descending', sortKey: 'name'},
          ]
        : [{direction: state, sortKey: 'amount'}];
  const sortPlugin = useTableSortable<Row>({
    isMultiSortEnabled: true,
    onSortChange: () => {},
    sort,
  });

  return (
    <div dir={direction} style={{width: 480}}>
      <Table
        columns={columns}
        data={[{amount: 123, name: 'Ada'}]}
        plugins={{sortPlugin}}
      />
    </div>
  );
}

describe.each(['ltr', 'rtl'] as const)(
  'sortable header alignment in %s',
  direction => {
    describe.each([undefined, 'start', 'center', 'end'] as const)(
      'align=%s',
      align => {
        it.each(['unsorted', 'ascending', 'descending', 'multi-sort'] as const)(
          'aligns the label, icon and rank as a group when %s',
          state => {
            render(
              <SortableTable
                align={align}
                direction={direction}
                state={state}
              />,
            );

            const button = screen.getByRole('button', {
              name: /^Sort by Amount/,
            });
            const label = within(button)
              .getByText('Amount')
              .getBoundingClientRect();
            const icon = within(button).getByTestId('table-sort-icon-amount');
            const iconBox = icon.getBoundingClientRect();
            const boxes = [label, iconBox];
            if (state === 'multi-sort') {
              boxes.push(within(button).getByText('1').getBoundingClientRect());
            }
            const groupLeft = Math.min(...boxes.map(box => box.left));
            const groupRight = Math.max(...boxes.map(box => box.right));
            const buttonBox = button.getBoundingClientRect();

            // Leave enough free space for a misplaced group to be detectable.
            expect(buttonBox.width - (groupRight - groupLeft)).toBeGreaterThan(
              100,
            );
            const isLeftAligned =
              (align !== 'end' && direction === 'ltr') ||
              (align === 'end' && direction === 'rtl');
            const groupAnchor =
              align === 'center'
                ? (groupLeft + groupRight) / 2
                : isLeftAligned
                  ? groupLeft
                  : groupRight;
            const buttonAnchor =
              align === 'center'
                ? (buttonBox.left + buttonBox.right) / 2
                : isLeftAligned
                  ? buttonBox.left
                  : buttonBox.right;
            expect(Math.abs(groupAnchor - buttonAnchor)).toBeLessThan(1);

            // The icon follows the label in the logical inline direction.
            const iconGap =
              direction === 'ltr'
                ? iconBox.left - label.right
                : label.left - iconBox.right;
            expect(iconGap).toBeGreaterThan(0);
            expect(icon).toHaveAttribute(
              'data-table-sort-icon-state',
              state === 'unsorted' ? 'inactive' : 'active',
            );
          },
        );
      },
    );
  },
);

describe('Table edgeCompensation', () => {
  const columns: TableColumn<Row>[] = [
    {header: 'Name', key: 'name'},
    {align: 'end', header: 'Amount', key: 'amount'},
  ];

  function boxOf(element: HTMLElement): DOMRect {
    return element.getBoundingClientRect();
  }

  // The text itself, not the block that holds it.
  function textBoxOf(text: string): DOMRect {
    const range = document.createRange();
    range.selectNodeContents(screen.getByText(text));
    return range.getBoundingClientRect();
  }

  function renderTable(
    props: Partial<TableProps<Row>>,
    {padding}: {padding?: SpacingToken} = {},
  ): void {
    const content = (
      <>
        <p data-testid="heading" style={{margin: 0}}>
          Heading
        </p>
        <Table<Row>
          columns={columns}
          data={[{amount: 123, name: 'Ada'}]}
          {...props}
        />
      </>
    );
    render(
      <div style={{width: 400}}>
        {padding == null ? (
          <div style={{padding: 24}}>{content}</div>
        ) : (
          <Card data-testid="card" padding={padding}>
            {content}
          </Card>
        )}
      </div>,
    );
  }

  describe.each([
    {density: 'compact', inset: 8},
    {density: 'balanced', inset: 12},
    {density: 'spacious', inset: 16},
  ] as const)('density=$density', ({density, inset}) => {
    it.each([{padding: 4}, {padding: undefined}] as const)(
      'lines cell text up with the heading (Card padding: $padding)',
      ({padding}) => {
        renderTable({density, edgeCompensation: 'inline'}, {padding});

        const heading = boxOf(screen.getByTestId('heading'));
        for (const text of ['Name', 'Ada']) {
          expect(textBoxOf(text).left).toBeCloseTo(heading.left);
        }
        for (const text of ['Amount', '123']) {
          expect(textBoxOf(text).right).toBeCloseTo(heading.right);
        }
        // Rows, with their fills and dividers, extend on both sides.
        for (const row of screen.getAllByRole('row')) {
          expect(boxOf(row).left).toBeCloseTo(heading.left - inset);
          expect(boxOf(row).right).toBeCloseTo(heading.right + inset);
        }
        // The move does not make the table scroll.
        const region = screen.getByRole('group');
        expect(region.scrollWidth).toBe(region.clientWidth);
      },
    );
  });

  it.each([0, 1] as const)(
    'stops at the edge of a Card with padding %s',
    padding => {
      renderTable({edgeCompensation: 'inline'}, {padding});

      const card = screen.getByTestId('card');
      const inner = boxOf(card).left + card.clientLeft;
      const table = boxOf(screen.getByRole('table'));
      expect(table.left).toBeCloseTo(inner);
      expect(table.right).toBeCloseTo(inner + card.clientWidth);
    },
  );

  it('lines up the first column at scroll start and the last at scroll end', () => {
    renderTable(
      {
        columns: columns.map(column => ({...column, width: pixel(300)})),
        edgeCompensation: 'inline',
      },
      {padding: 4},
    );

    const heading = boxOf(screen.getByTestId('heading'));
    const region = screen.getByRole('group');
    expect(region.scrollWidth).toBeGreaterThan(region.clientWidth);
    expect(textBoxOf('Name').left).toBeCloseTo(heading.left);

    region.scrollLeft = region.scrollWidth;
    expect(textBoxOf('Amount').right).toBeCloseTo(heading.right, 0);
  });

  it('leaves the cell inset in place by default', () => {
    renderTable({}, {padding: 4});

    const heading = boxOf(screen.getByTestId('heading'));
    expect(boxOf(screen.getByRole('table')).left).toBeCloseTo(heading.left);
    expect(textBoxOf('Name').left).toBeCloseTo(heading.left + 12);
  });
});
