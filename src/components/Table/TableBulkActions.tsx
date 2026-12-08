'use client';

import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {Button} from 'components/Button';
import {Text} from 'components/Text';
import {
  Toolbar,
  type ToolbarDividerSide,
  type ToolbarSize,
} from 'components/Toolbar';
import useAnnounce from 'hooks/useAnnounce';
import useLatest from 'internal/useLatest';

export interface TableBulkActionsProps {
  /**
   * Actions that apply to the selected rows, shown at the end of the bar.
   */
  actions?: ReactNode;
  /**
   * Additional CSS class names applied to the toolbar.
   */
  className?: string;
  /**
   * Label of the button that clears the selection.
   * @default 'Clear selection'
   */
  clearLabel?: string;
  /**
   * Test ID applied to the toolbar.
   */
  'data-testid'?: string;
  /**
   * Which sides of the toolbar get a hairline divider border.
   */
  dividers?: ReadonlyArray<ToolbarDividerSide>;
  /**
   * Formats the selected count, both for the visible text and for the
   * screen reader announcement made when the count changes.
   * @default count => `${count} selected`
   */
  formatSelectedCount?: (count: number) => string;
  /**
   * Accessible label for the toolbar.
   * @default 'Bulk actions'
   */
  label?: string;
  /**
   * Called when the clear button is pressed. Wire it to
   * `useTableSelectionState`'s `clearSelection`.
   */
  onClearSelection: () => void;
  /**
   * Ref forwarded to the toolbar element.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Number of selected rows. The bar is shown only while this is above zero.
   * Wire it to `useTableSelectionState`'s `selectedCount`.
   */
  selectedCount: number;
  /**
   * Toolbar size, inherited by the clear button and supported sizeable
   * actions.
   * @default The enclosing Toolbar size, otherwise 'md'
   */
  size?: ToolbarSize;
  /**
   * Inline styles applied to the toolbar.
   */
  style?: CSSProperties;
}

const defaultFormatSelectedCount = (count: number): string =>
  `${count} selected`;

/**
 * Selection-aware bulk-actions bar for a Table. While any row is selected it
 * shows a Toolbar with the selected count, a clear button, and the caller's
 * actions; with nothing selected it renders no toolbar.
 *
 * Count changes are announced politely to screen readers through a live
 * region that stays mounted while the bar is hidden, so clearing the
 * selection is announced too.
 *
 * ```tsx
 * const selection = useTableSelectionState({...});
 * const selectionPlugin = useTableSelection(selection.selectionConfig);
 *
 * <TableBulkActions
 *   actions={<Button label="Delete" onClick={deleteSelected} />}
 *   onClearSelection={selection.clearSelection}
 *   selectedCount={selection.selectedCount}
 * />
 * <Table plugins={{selectionPlugin}} ... />
 * ```
 */
export function TableBulkActions({
  actions,
  className,
  clearLabel = 'Clear selection',
  'data-testid': dataTestId,
  dividers,
  formatSelectedCount = defaultFormatSelectedCount,
  label = 'Bulk actions',
  onClearSelection,
  ref,
  selectedCount,
  size,
  style,
}: TableBulkActionsProps): React.JSX.Element {
  const {announce, announcer} = useAnnounce();
  const previousCountRef = useRef(selectedCount);
  // Read through a ref so a new formatter identity with an unchanged count
  // does not re-announce.
  const formatRef = useLatest(formatSelectedCount);

  useEffect(() => {
    if (previousCountRef.current === selectedCount) {
      return;
    }
    previousCountRef.current = selectedCount;
    announce(formatRef.current(selectedCount));
  }, [announce, formatRef, selectedCount]);

  return (
    <>
      {selectedCount > 0 ? (
        <Toolbar
          className={className}
          data-testid={dataTestId}
          dividers={dividers}
          endContent={actions}
          label={label}
          ref={ref}
          size={size}
          startContent={
            <>
              <Text type="supporting">
                {formatSelectedCount(selectedCount)}
              </Text>
              <Button
                label={clearLabel}
                onClick={onClearSelection}
                variant="ghost"
              />
            </>
          }
          style={style}
        />
      ) : null}
      {announcer}
    </>
  );
}

TableBulkActions.displayName = 'TableBulkActions';
