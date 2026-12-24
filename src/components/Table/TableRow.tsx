'use client';

import type {CSSProperties, HTMLAttributes, ReactNode, Ref} from 'react';
import {tableRecipe} from 'components/Table/Table.recipe';
import {useTableContext} from 'components/Table/TableContext';
import {useTableSection} from 'internal/TableSectionContext';
import {cx} from 'utils/cx';

export interface TableRowProps extends HTMLAttributes<HTMLTableRowElement> {
  /**
   * Custom data attributes applied to the tr.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Cell elements rendered inside the row.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the tr.
   */
  className?: string;
  /**
   * Test ID applied to the tr.
   */
  'data-testid'?: string;
  /**
   * Ref forwarded to the tr element.
   */
  ref?: Ref<HTMLTableRowElement>;
  /**
   * Inline styles applied to the tr.
   */
  style?: CSSProperties;
}

/**
 * Table row with hover and striped styling from context. Header and footer
 * rows are not interactive, so they render without that styling even when the
 * surrounding table enables it.
 */
export function TableRow({
  children,
  className,
  'data-testid': dataTestId,
  ref,
  style,
  ...htmlProps
}: TableRowProps): React.JSX.Element {
  const context = useTableContext();
  const isBodyRow = useTableSection() === 'body';
  const classes = tableRecipe({
    isStriped: isBodyRow && context?.isStriped,
    hasHover: isBodyRow && context?.hasHover,
  });

  return (
    <tr
      {...htmlProps}
      className={cx(classes.row, className)}
      data-part="row"
      data-testid={dataTestId}
      ref={ref}
      style={style}>
      {children}
    </tr>
  );
}

TableRow.displayName = 'TableRow';
