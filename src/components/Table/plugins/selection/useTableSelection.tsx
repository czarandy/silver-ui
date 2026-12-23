'use client';

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
  type RefCallback,
} from 'react';
import {CheckboxInput} from 'components/CheckboxInput';
import {pixel} from 'components/Table/columnUtils';
import {tableSelectionRecipe} from 'components/Table/plugins/selection/TableSelection.recipe';
import {rowControlCellClassName} from 'components/Table/rowClick';
import type {
  BodyCellRenderProps,
  BodyRowRenderProps,
  HeaderCellRenderProps,
  TableColumn,
  TablePlugin,
} from 'components/Table/types';
import useConstant from 'hooks/useConstant';
import {mergeRefs} from 'internal/mergeRefs';
import useLatest from 'internal/useLatest';
import {cx} from 'utils/cx';

export interface UseTableSelectionConfig<T extends Record<string, unknown>> {
  getIsAllSelected: () => boolean;
  getIsIndeterminate?: () => boolean;
  getIsItemEnabled?: (item: T) => boolean;
  getIsItemSelectable?: (item: T) => boolean;
  getIsItemSelected: (item: T) => boolean;
  onSelectAll: (event: {isAllSelected: boolean}) => void;
  onSelectItem: (event: {isSelected: boolean; item: T}) => void;
}

const styles = tableSelectionRecipe();

const SELECTION_COLUMN_KEY = '__table_selection';

interface SelectionStore<T extends Record<string, unknown>> {
  getConfig: () => UseTableSelectionConfig<T>;
  notify: () => void;
  subscribe: (listener: () => void) => () => void;
}

function createSelectionStore<T extends Record<string, unknown>>(configRef: {
  current: UseTableSelectionConfig<T>;
}): SelectionStore<T> {
  const listeners = new Set<() => void>();

  return {
    getConfig: () => configRef.current,
    notify: () => {
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function applyRowSelectionStyle(
  element: HTMLTableRowElement,
  isSelected: boolean,
): void {
  if (isSelected) {
    element.setAttribute('aria-selected', 'true');
  } else {
    element.removeAttribute('aria-selected');
  }
}

// Row transforms run as callback factories, not as React component renders.
// `aria-selected` is written to the DOM rather than returned in `htmlProps`
// because rows are memoized: a selection change does not re-render them.
function createSelectionRowRef<T extends Record<string, unknown>>(
  store: SelectionStore<T>,
  item: T,
  ref: BodyRowRenderProps['ref'],
): RefCallback<HTMLTableRowElement> {
  let unsubscribe: (() => void) | null = null;
  const selectionRef: RefCallback<HTMLTableRowElement> = element => {
    unsubscribe?.();
    unsubscribe = null;

    if (element == null) {
      return;
    }

    applyRowSelectionStyle(element, store.getConfig().getIsItemSelected(item));
    unsubscribe = store.subscribe(() => {
      if (!element.isConnected) {
        unsubscribe?.();
        unsubscribe = null;
        return;
      }
      applyRowSelectionStyle(
        element,
        store.getConfig().getIsItemSelected(item),
      );
    });
  };
  return ref == null ? selectionRef : mergeRefs(ref, selectionRef);
}

const ITEM_SELECTED = 1;
const ITEM_SELECTABLE = 2;
const ITEM_ENABLED = 4;

function getItemSelectionSnapshot<T extends Record<string, unknown>>(
  config: UseTableSelectionConfig<T>,
  item: T,
): number {
  const isSelected = config.getIsItemSelected(item);
  const isSelectable = config.getIsItemSelectable?.(item) ?? true;
  const isEnabled = config.getIsItemEnabled?.(item) ?? true;

  return (
    (isSelected ? ITEM_SELECTED : 0) |
    (isSelectable ? ITEM_SELECTABLE : 0) |
    (isEnabled ? ITEM_ENABLED : 0)
  );
}

const SELECT_NONE = 0;
const SELECT_INDETERMINATE = 1;
const SELECT_ALL = 2;

const SelectionStoreContext = createContext<SelectionStore<
  Record<string, unknown>
> | null>(null);
SelectionStoreContext.displayName = 'TableSelectionStoreContext';

function SelectAllCheckbox<T extends Record<string, unknown>>(): ReactNode {
  const store = use(SelectionStoreContext) as SelectionStore<T> | null;
  if (store == null) {
    return null;
  }

  return <SelectAllCheckboxInner store={store} />;
}

function SelectAllCheckboxInner<T extends Record<string, unknown>>({
  store,
}: {
  store: SelectionStore<T>;
}): ReactNode {
  const getSnapshot = useCallback(() => {
    const config = store.getConfig();
    if (config.getIsAllSelected()) {
      return SELECT_ALL;
    }
    return config.getIsIndeterminate?.() === true
      ? SELECT_INDETERMINATE
      : SELECT_NONE;
  }, [store]);
  const state = useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
  const isAllSelected = state === SELECT_ALL;

  return (
    <CheckboxInput
      isLabelHidden
      label="Select all rows"
      onChange={() => {
        store.getConfig().onSelectAll({
          isAllSelected: !isAllSelected,
        });
      }}
      size="sm"
      value={
        isAllSelected
          ? true
          : state === SELECT_INDETERMINATE
            ? 'indeterminate'
            : false
      }
      width="auto"
    />
  );
}

function SelectionCellContent<T extends Record<string, unknown>>({
  item,
}: {
  item: T;
}): ReactNode {
  const store = use(SelectionStoreContext) as SelectionStore<T> | null;
  if (store == null) {
    return null;
  }

  return <SelectionCellContentInner item={item} store={store} />;
}

function SelectionCellContentInner<T extends Record<string, unknown>>({
  item,
  store,
}: {
  item: T;
  store: SelectionStore<T>;
}): ReactNode {
  const getSnapshot = useCallback(
    () => getItemSelectionSnapshot(store.getConfig(), item),
    [item, store],
  );
  const state = useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
  const isSelected = (state & ITEM_SELECTED) !== 0;
  const isSelectable = (state & ITEM_SELECTABLE) !== 0;
  const isEnabled = (state & ITEM_ENABLED) !== 0;

  if (!isSelectable) {
    return null;
  }

  return (
    <CheckboxInput
      isDisabled={!isEnabled}
      isLabelHidden
      label="Select row"
      onChange={() => {
        store.getConfig().onSelectItem({isSelected: !isSelected, item});
      }}
      size="sm"
      value={isSelected}
      width="auto"
    />
  );
}

export function useTableSelection<T extends Record<string, unknown>>(
  config: UseTableSelectionConfig<T>,
): TablePlugin<T> {
  const configRef = useLatest(config);
  const store = useConstant(() => createSelectionStore(configRef));

  // Re-notify subscribers only when the selection config changes (new selected
  // keys, data, or predicates). `config` is memoized upstream by
  // `useTableSelectionState`, so unrelated parent re-renders skip the
  // notification and its downstream snapshot re-evaluations.
  useEffect(() => {
    store.notify();
  }, [config, store]);

  const selectionColumn = useMemo(
    (): TableColumn<T> => ({
      align: 'center',
      header: (
        <div className={styles.control}>
          <SelectAllCheckbox<T> />
        </div>
      ),
      key: SELECTION_COLUMN_KEY,
      renderCell: item => (
        <div className={styles.control}>
          <SelectionCellContent item={item} />
        </div>
      ),
      resizable: false,
      width: pixel(36),
    }),
    [],
  );

  return useMemo(
    (): TablePlugin<T> => ({
      transformTableContext(children: ReactNode): ReactNode {
        return (
          <SelectionStoreContext
            value={store as unknown as SelectionStore<Record<string, unknown>>}>
            {children}
          </SelectionStoreContext>
        );
      },
      transformBodyRow(props: BodyRowRenderProps, item: T): BodyRowRenderProps {
        return {
          ...props,
          ref: createSelectionRowRef(store, item, props.ref),
        };
      },
      transformBodyCell(
        props: BodyCellRenderProps,
        column: TableColumn<T>,
      ): BodyCellRenderProps {
        if (column.key !== SELECTION_COLUMN_KEY) {
          return props;
        }

        return {
          ...props,
          className: cx(props.className, styles.cell, rowControlCellClassName),
        };
      },
      transformHeaderCell(
        props: HeaderCellRenderProps,
        column: TableColumn<T>,
      ): HeaderCellRenderProps {
        if (column.key !== SELECTION_COLUMN_KEY) {
          return props;
        }

        return {
          ...props,
          className: cx(props.className, styles.cell),
        };
      },
      transformColumns(columns: TableColumn<T>[]): TableColumn<T>[] {
        return [selectionColumn, ...columns];
      },
    }),
    [selectionColumn, store],
  );
}
