'use client';

import type {CSSProperties, ReactNode, Ref, TdHTMLAttributes} from 'react';
import {tableRecipe} from 'components/Table/Table.recipe';
import {useTableContext} from 'components/Table/TableContext';
import {cx} from 'utils/cx';

export interface TableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /**
   * Custom data attributes applied to the td.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Cell content.
   */
  children?: ReactNode;
  /**
   * Additional CSS class names applied to the td.
   */
  className?: string;
  /**
   * Number of columns the cell spans.
   */
  colSpan?: number;
  /**
   * Test ID applied to the td.
   */
  'data-testid'?: string;
  /**
   * Space-separated list of header cell IDs this cell relates to.
   */
  headers?: string;
  /**
   * Ref forwarded to the td element.
   */
  ref?: Ref<HTMLTableCellElement>;
  /**
   * Number of rows the cell spans.
   */
  rowSpan?: number;
  /**
   * Inline styles applied to the td.
   */
  style?: CSSProperties;
}

/**
 * Table data cell with density, alignment, and divider styling from context.
 */
export function TableCell({
  children,
  className,
  'data-testid': dataTestId,
  ref,
  style,
  ...htmlProps
}: TableCellProps): React.JSX.Element {
  const context = useTableContext();
  const classes = tableRecipe({
    density: context?.density,
    dividers: context?.dividers,
    textOverflow: context?.textOverflow,
    verticalAlign: context?.verticalAlign,
  });
  return (
    <td
      {...htmlProps}
      className={cx(classes.cell, className)}
      data-part="cell"
      data-testid={dataTestId}
      ref={ref}
      style={style}>
      {children}
    </td>
  );
}

TableCell.displayName = 'TableCell';
