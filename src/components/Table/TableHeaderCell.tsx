'use client';

import type {
  AriaAttributes,
  CSSProperties,
  HTMLAttributes,
  ReactNode,
  Ref,
  ThHTMLAttributes,
} from 'react';
import {tableRecipe} from 'components/Table/Table.recipe';
import {useTableContext} from 'components/Table/TableContext';
import {cx} from 'utils/cx';

export interface TableHeaderCellProps extends HTMLAttributes<HTMLTableCellElement> {
  /**
   * Custom data attributes applied to the th.
   */
  [dataAttribute: `data-${string}`]: boolean | number | string | undefined;
  /**
   * Indicates whether and how the column is sorted.
   */
  'aria-sort'?: AriaAttributes['aria-sort'];
  /**
   * Header cell content.
   */
  children?: ReactNode;
  /**
   * Additional CSS class names applied to the th.
   */
  className?: string;
  /**
   * Column key used by table plugins.
   */
  'data-column-key'?: string;
  /**
   * Test ID applied to the th.
   */
  'data-testid'?: string;
  /**
   * Ref forwarded to the th element.
   */
  ref?: Ref<HTMLTableCellElement>;
  /**
   * Scope of the header cell.
   * @default 'col'
   */
  scope?: ThHTMLAttributes<HTMLTableCellElement>['scope'];
  /**
   * Inline styles applied to the th.
   */
  style?: CSSProperties;
  /**
   * Native tooltip text applied to the th.
   */
  title?: string;
}

/**
 * Table header cell with density and divider styling from context.
 */
export function TableHeaderCell({
  children,
  className,
  'data-testid': dataTestId,
  ref,
  scope = 'col',
  style,
  ...htmlProps
}: TableHeaderCellProps): React.JSX.Element {
  const context = useTableContext();
  const classes = tableRecipe({
    density: context?.density,
    dividers: context?.dividers,
  });
  return (
    <th
      {...htmlProps}
      className={cx(classes.headerCell, className)}
      data-part="header-cell"
      data-testid={dataTestId}
      ref={ref}
      scope={scope}
      style={style}>
      {children}
    </th>
  );
}

TableHeaderCell.displayName = 'TableHeaderCell';
