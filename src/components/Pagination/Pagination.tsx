'use client';

import type {CSSProperties, MouseEvent, Ref} from 'react';
import {useCallback, useMemo, useRef} from 'react';
import {Button} from 'components/Button';
import type {ButtonProps, ButtonSize} from 'components/Button';
import {Text} from 'components/Text';
import {LogicalChevronEnd, LogicalChevronStart} from 'internal/LogicalChevron';
import {useResolvedSize} from 'internal/SizeContext';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export type PaginationVariant = 'pages' | 'count' | 'compact' | 'none';

interface PaginationBaseProps {
  /**
   * Additional CSS class names applied to the navigation root.
   */
  className?: string;
  /**
   * Test ID applied to the navigation root.
   */
  'data-testid'?: string;
  /**
   * Returns the URL of a page. When set, the page, previous, and next controls
   * render as links through the component provided by `LinkProvider`, or a
   * plain `<a>` tag. `pageSize` is `undefined` when the `pageSize` prop is not
   * set.
   */
  getPageHref?: (page: number, pageSize: number | undefined) => string;
  /**
   * Whether another page exists when the total page count is unknown.
   */
  hasMore?: boolean;
  /**
   * Whether the pagination controls are disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Accessible label for the navigation landmark.
   * @default 'Pagination'
   */
  label?: string;
  /**
   * Called when the page changes. With `getPageHref`, the link performs the
   * navigation, so use this only for state or analytics and do not navigate
   * here. It is not called for modified clicks, such as Cmd/Ctrl-click, which
   * leave the current page in place.
   */
  onChange: (page: number) => void;
  /**
   * Current page number, starting at 1.
   */
  page: number;
  /**
   * Number of items per page.
   * @default 10
   */
  pageSize?: number;
  /**
   * Ref forwarded to the navigation root.
   */
  ref?: Ref<HTMLElement>;
  /**
   * Number of page buttons to show on each side of the current page.
   * @default 1
   */
  siblingCount?: number;
  /**
   * Control size.
   * @default 'md'
   */
  size?: ButtonSize;
  /**
   * Inline styles applied to the navigation root.
   */
  style?: CSSProperties;
  /**
   * Display variant.
   * @default 'pages'
   */
  variant?: PaginationVariant;
}

export type PaginationProps = PaginationBaseProps &
  (
    | {totalItems: number; totalPages?: never}
    | {totalItems?: never; totalPages: number}
    | {totalItems?: never; totalPages?: never}
  );

const styles = {
  root: css({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '4',
  }),
  controls: css({
    display: 'flex',
    alignItems: 'center',
    gap: '1',
  }),
  ellipsis: css({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'fg.muted',
    fontFamily: 'body',
    fontSize: 'sm',
    userSelect: 'none',
  }),
  infoText: css({
    display: 'flex',
    alignItems: 'center',
    whiteSpace: 'nowrap',
  }),
  activePage: css({
    bg: 'bg.hover',
    fontWeight: 'medium',
  }),
} as const;

function generatePageRange(
  currentPage: number,
  totalPages: number,
  siblingCount: number,
): (number | '...')[] {
  const totalSlots = 5 + 2 * siblingCount;

  if (totalPages <= totalSlots) {
    return Array.from({length: totalPages}, (_, index) => index + 1);
  }

  const leftSiblingIndex = Math.max(currentPage - siblingCount, 1);
  const rightSiblingIndex = Math.min(currentPage + siblingCount, totalPages);
  const showLeftEllipsis = leftSiblingIndex > 2;
  const showRightEllipsis = rightSiblingIndex < totalPages - 1;

  if (!showLeftEllipsis && showRightEllipsis) {
    const leftRange = 3 + 2 * siblingCount;
    return [
      ...Array.from({length: leftRange}, (_, index) => index + 1),
      '...',
      totalPages,
    ];
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    const rightRange = 3 + 2 * siblingCount;
    return [
      1,
      '...',
      ...Array.from(
        {length: rightRange},
        (_, index) => totalPages - rightRange + index + 1,
      ),
    ];
  }

  return [
    1,
    '...',
    ...Array.from(
      {length: rightSiblingIndex - leftSiblingIndex + 1},
      (_, index) => leftSiblingIndex + index,
    ),
    '...',
    totalPages,
  ];
}

/**
 * Whether the browser handles the click by opening the link elsewhere (a new
 * tab, a new window, or a download) instead of navigating the current page.
 */
function isModifiedClick(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/**
 * Returns a ref that moves focus to the new element when a focused element is
 * replaced, as when a link becomes a disabled button.
 */
function useKeepFocusRef(): (element: HTMLElement | null) => void {
  const elementRef = useRef<HTMLElement | null>(null);
  const hadFocusRef = useRef(false);

  return useCallback((element: HTMLElement | null) => {
    if (element == null) {
      // React detaches refs before removing the element, so it still has focus.
      hadFocusRef.current = elementRef.current?.matches(':focus') ?? false;
    } else if (hadFocusRef.current) {
      hadFocusRef.current = false;
      element.focus({preventScroll: true});
    }
    elementRef.current = element;
  }, []);
}

/**
 * A pagination control in link mode. Disabled controls render as focusable
 * `aria-disabled` buttons rather than links without an `href`, which router
 * link components do not reliably support.
 */
function PaginationLink({
  onClick,
  ...props
}: ButtonProps & {href: string | undefined}): React.JSX.Element {
  const ref = useKeepFocusRef();

  return (
    <Button
      // `onChange` can re-render before the browser follows the clicked link, so
      // replace the link rather than change the `href` it is about to follow.
      key={props.href}
      {...props}
      isFocusableWhenDisabled
      onClick={event => {
        if (!isModifiedClick(event)) {
          onClick?.(event);
        }
      }}
      ref={ref}
    />
  );
}

/**
 * Page navigation controls with multiple display variants
 * (numbered pages, count summary, compact label, or none).
 */
export function Pagination({
  className,
  'data-testid': dataTestId,
  getPageHref,
  hasMore,
  isDisabled = false,
  label = 'Pagination',
  onChange,
  page: pageFromProps,
  pageSize: pageSizeFromProps,
  ref,
  siblingCount: siblingCountFromProps = 1,
  size: sizeProp,
  style,
  totalItems,
  totalPages: totalPagesProp,
  variant = 'pages',
}: PaginationProps): React.JSX.Element | null {
  const size = useResolvedSize(sizeProp);
  const siblingCount = Math.max(0, siblingCountFromProps);
  const pageSize = Math.max(1, pageSizeFromProps ?? 10);
  const computedTotalPages =
    totalPagesProp ??
    (totalItems != null ? Math.ceil(totalItems / pageSize) : undefined);
  const page = Math.max(
    1,
    computedTotalPages != null
      ? Math.min(pageFromProps, computedTotalPages)
      : pageFromProps,
  );
  const hasPrevious = page > 1;
  const hasNext =
    computedTotalPages != null ? page < computedTotalPages : (hasMore ?? false);

  const pageRange = useMemo(
    () =>
      computedTotalPages != null
        ? generatePageRange(page, computedTotalPages, siblingCount)
        : [],
    [page, computedTotalPages, siblingCount],
  );

  if (totalItems != null && totalItems <= 0) {
    return null;
  }

  if (computedTotalPages != null && computedTotalPages <= 0) {
    return null;
  }

  const handlePageChange = (newPage: number) => {
    if (isDisabled) {
      return;
    }

    onChange(newPage);
  };

  const Control = getPageHref == null ? Button : PaginationLink;
  const getHref = (targetPage: number, isControlDisabled: boolean) =>
    isControlDisabled
      ? undefined
      : getPageHref?.(targetPage, pageSizeFromProps);
  const isPreviousDisabled = isDisabled || !hasPrevious;
  const isNextDisabled = isDisabled || !hasNext;

  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd =
    totalItems == null
      ? page * pageSize
      : Math.min(page * pageSize, totalItems);

  const renderIndicator = () => {
    switch (variant) {
      case 'pages': {
        if (computedTotalPages == null) {
          return null;
        }

        return pageRange.map((item, index) => {
          if (item === '...') {
            return (
              <span
                aria-hidden="true"
                className={styles.ellipsis}
                key={`ellipsis-${pageRange[index - 1]}-${pageRange[index + 1]}`}>
                ...
              </span>
            );
          }

          const isActive = item === page;
          return (
            <Control
              aria-current={isActive ? 'page' : undefined}
              aria-label={
                isActive ? `Page ${item}, current page` : `Go to page ${item}`
              }
              className={isActive ? styles.activePage : undefined}
              href={getHref(item, isDisabled)}
              isDisabled={isDisabled}
              key={item}
              label={String(item)}
              onClick={isActive ? undefined : () => handlePageChange(item)}
              size={size}
              variant="ghost"
            />
          );
        });
      }

      case 'count':
        return totalItems == null ? null : (
          <span aria-live="polite" className={styles.infoText}>
            <Text color="primary" size="sm" type="body">
              {`${rangeStart}-${rangeEnd} of ${totalItems}`}
            </Text>
          </span>
        );

      case 'compact':
        return computedTotalPages == null ? null : (
          <span aria-live="polite" className={styles.infoText}>
            <Text color="primary" size="sm" type="body">
              {`Page ${page} of ${computedTotalPages}`}
            </Text>
          </span>
        );

      case 'none':
      default:
        return null;
    }
  };

  return (
    <nav
      aria-label={label}
      className={cx(styles.root, className)}
      data-testid={dataTestId}
      ref={ref}
      style={style}>
      <div className={styles.controls}>
        <Control
          href={getHref(page - 1, isPreviousDisabled)}
          icon={LogicalChevronStart}
          isDisabled={isPreviousDisabled}
          isIconOnly
          label="Go to previous page"
          onClick={() => handlePageChange(page - 1)}
          size={size}
          variant="ghost"
        />
        {renderIndicator()}
        <Control
          href={getHref(page + 1, isNextDisabled)}
          icon={LogicalChevronEnd}
          isDisabled={isNextDisabled}
          isIconOnly
          label="Go to next page"
          onClick={() => handlePageChange(page + 1)}
          size={size}
          variant="ghost"
        />
      </div>
    </nav>
  );
}

Pagination.displayName = 'Pagination';
