'use client';

import {
  Children,
  useId,
  useMemo,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {listRecipe} from 'components/List/List.recipe';
import {ListContext, type ListStyle} from 'components/List/ListContext';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {cx} from 'utils/cx';

export type {ListStyle};

export type ListEdgeCompensation = 'none' | 'inline';

type ListStyleVariables = CSSProperties & {'--list-marker-ch'?: number};

/**
 * Width of the widest marker in an ordered list, in `ch`: its digits (and
 * minus sign) plus one for the period.
 * Counts direct children only: items inside a fragment or wrapper component
 * count as one.
 */
function getMarkerCh(children: ReactNode, start: number): number {
  // eslint-disable-next-line @eslint-react/no-children-to-array -- only counts the items; unlike Children.count, it skips null and boolean children
  const end = start + Children.toArray(children).length - 1;
  return Math.max(String(start).length, String(end).length) + 1;
}

export interface ListProps {
  /**
   * List items.
   */
  children: ReactNode;
  /**
   * Additional CSS class names applied to the list element.
   */
  className?: string;
  /**
   * Test ID applied to the list element.
   */
  'data-testid'?: string;
  /**
   * Cancels the item inset on the list's inline edges so item text lines up
   * with content around the list, such as a heading inside a padded Card.
   * Each edge moves out by the item inset. Inside a Card the move is capped
   * at the Card's padding, so the list never reaches past the Card's edge;
   * outside a Card the container must leave room for it. Hover and selection
   * backgrounds keep their full size.
   * @default 'none'
   */
  edgeCompensation?: ListEdgeCompensation;
  /**
   * Whether to show dividers between list items.
   * @default false
   */
  hasDividers?: boolean;
  /**
   * Header content rendered above and associated with the list.
   */
  header?: ReactNode;
  /**
   * List marker style. `decimal` renders an ordered list.
   * @default 'none'
   */
  listStyle?: ListStyle;
  /**
   * Ref forwarded to the list element.
   */
  ref?: Ref<HTMLUListElement | HTMLOListElement>;
  /**
   * Starting number for ordered lists.
   * @default 1
   */
  start?: number;
  /**
   * Inline styles applied to the list element.
   */
  style?: CSSProperties;
}

/**
 * Semantic vertical list container with optional dividers, markers, and header.
 */
export function List({
  children,
  className,
  'data-testid': dataTestId,
  edgeCompensation = 'none',
  hasDividers = false,
  header,
  listStyle = 'none',
  ref,
  start,
  style,
}: ListProps): React.JSX.Element {
  const headerId = useId();
  const isOrdered = listStyle === 'decimal';
  const hasCounter = isOrdered;
  const Component = isOrdered ? 'ol' : 'ul';
  const counterReset =
    hasCounter && start != null && start !== 1
      ? `silver-list ${start - 1}`
      : undefined;
  const listStyles: ListStyleVariables = {
    counterReset,
    '--list-marker-ch': isOrdered
      ? getMarkerCh(children, start ?? 1)
      : undefined,
    ...style,
  };
  const contextValue = useMemo(
    () => ({hasDividers, listStyle}),
    [hasDividers, listStyle],
  );

  const classes = listRecipe({
    hasDividers,
    hasCounter,
    hasMarkers: listStyle !== 'none',
    edgeCompensation,
  });

  const listElement = (
    <Component
      aria-labelledby={isNonEmptyReactNode(header) ? headerId : undefined}
      className={cx(classes.list, className)}
      data-testid={dataTestId}
      ref={ref as Ref<HTMLUListElement & HTMLOListElement>}
      role={listStyle === 'none' && !isOrdered ? 'list' : undefined}
      start={isOrdered ? start : undefined}
      style={listStyles}>
      {children}
    </Component>
  );

  return (
    <ListContext value={contextValue}>
      {!isNonEmptyReactNode(header) ? (
        listElement
      ) : (
        <div className={classes.root}>
          <div className={classes.header} id={headerId}>
            {header}
          </div>
          {listElement}
        </div>
      )}
    </ListContext>
  );
}

List.displayName = 'List';
