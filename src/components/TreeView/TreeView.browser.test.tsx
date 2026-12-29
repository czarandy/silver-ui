import {act, fireEvent, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {TreeView} from 'components/TreeView/TreeView';
import type {TreeViewItemData} from 'components/TreeView/types';

const first = {id: 'first', label: 'First'};
const leaf = {id: 'leaf', label: 'Leaf'};
const branch = {
  children: [leaf],
  id: 'branch',
  isExpanded: true,
  label: 'Branch',
};
const root = {
  children: [branch],
  id: 'root',
  isExpanded: true,
  label: 'Root',
};
const last = {id: 'last', label: 'Last'};
const items: TreeViewItemData[] = [first, root];

async function pressKeys(keys: string): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- Native browser keyboard events update React state.
  await act(async () => {
    await userEvent.keyboard(keys);
  });
}

async function clickElement(element: Element): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- Native browser pointer events update React state.
  await act(async () => {
    await userEvent.click(element);
  });
}

// The element that draws a row's focus ring.
function getRowContent(name: string): Element | null {
  return screen
    .getByRole('treeitem', {name})
    .querySelector('.silver-tree-view-item');
}

function ArchiveButton(): React.JSX.Element {
  const [isArchived, setIsArchived] = useState(false);
  return isArchived ? (
    <span>Archived</span>
  ) : (
    <button onClick={() => setIsArchived(true)} type="button">
      Archive
    </button>
  );
}

describe('TreeView focus after item changes', () => {
  it('focuses the visible ancestor when nested rows collapse together', async () => {
    const {rerender} = render(<TreeView items={[...items, last]} />, {
      reactStrictMode: true,
    });

    await pressKeys('{Tab}{End}{ArrowUp}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();

    rerender(
      <TreeView
        items={[
          first,
          {
            ...root,
            children: [{...branch, isExpanded: false}],
            isExpanded: false,
          },
          last,
        ]}
      />,
    );

    const rootRow = screen.getByRole('treeitem', {name: 'Root'});
    expect(
      screen.queryByRole('treeitem', {name: 'Leaf'}),
    ).not.toBeInTheDocument();
    expect(rootRow).toHaveFocus();
    expect(rootRow).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('treeitem', {name: 'First'})).toHaveAttribute(
      'tabindex',
      '-1',
    );
  });

  it('focuses the nearest visible ancestor when a focused child is removed', async () => {
    const {rerender} = render(<TreeView items={[...items, last]} />);

    await pressKeys('{Tab}{End}{ArrowUp}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();

    rerender(
      <TreeView
        items={[first, {...root, children: [{...branch, children: []}]}, last]}
      />,
    );

    const branchRow = screen.getByRole('treeitem', {name: 'Branch'});
    expect(branchRow).toHaveFocus();
    expect(branchRow).toHaveAttribute('tabindex', '0');
  });

  it('preserves focus outside the tree when the previously focused row is removed', async () => {
    const {rerender} = render(
      <>
        <TreeView items={items} />
        <button type="button">After tree</button>
      </>,
    );

    await pressKeys('{Tab}{End}');
    const button = screen.getByRole('button', {name: 'After tree'});
    act(() => button.focus());
    expect(button).toHaveFocus();

    rerender(
      <>
        <TreeView items={[first]} />
        <button type="button">After tree</button>
      </>,
    );

    expect(button).toHaveFocus();
  });

  it.each(['button', 'link', 'end'] as const)(
    'restores focus when a row containing a focused %s disappears',
    kind => {
      const action =
        kind === 'button'
          ? {onClick: () => {}}
          : kind === 'link'
            ? {href: '#child'}
            : {endContent: <button type="button">Edit</button>};
      const {rerender} = render(
        <TreeView
          items={[first, {...branch, children: [{...leaf, ...action}]}]}
        />,
      );
      const control = screen.getByRole(kind === 'link' ? 'link' : 'button', {
        name: kind === 'end' ? 'Edit' : 'Leaf',
      });
      act(() => control.focus());
      expect(control).toHaveFocus();
      rerender(<TreeView items={[first, {...branch, children: []}]} />);
      expect(screen.getByRole('treeitem', {name: 'Branch'})).toHaveFocus();
    },
  );

  it('follows a moved leaf and skips its disabled parent on removal', async () => {
    const {rerender} = render(<TreeView items={items} />);
    await pressKeys('{Tab}{End}');
    rerender(<TreeView items={[first, {...root, children: [leaf]}]} />);
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
    rerender(
      <TreeView items={[first, {...root, isDisabled: true, children: []}]} />,
    );
    expect(screen.getByRole('treeitem', {name: 'First'})).toHaveFocus();
  });

  it('keeps navigation working after disabling the focused row', async () => {
    const {rerender} = render(<TreeView items={items} />);
    await pressKeys('{Tab}{End}');
    rerender(
      <TreeView
        items={[
          first,
          {
            ...root,
            children: [{...branch, children: [{...leaf, isDisabled: true}]}],
          },
        ]}
      />,
    );
    expect(screen.getByRole('treeitem', {name: 'Branch'})).toHaveFocus();
    await pressKeys('{ArrowUp}');
    expect(screen.getByRole('treeitem', {name: 'Root'})).toHaveFocus();
  });

  it('keeps focus on an earlier sibling that takes focus in the same commit', async () => {
    const view = (showUndo: boolean, treeItems: TreeViewItemData[]) => (
      <>
        {showUndo ? (
          <button
            ref={node => {
              node?.focus();
            }}
            type="button">
            Undo
          </button>
        ) : null}
        <TreeView items={treeItems} />
      </>
    );
    const {rerender} = render(view(false, items));
    await pressKeys('{Tab}{End}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
    const remaining = [first];
    rerender(view(true, remaining));
    expect(screen.getByRole('button', {name: 'Undo'})).toHaveFocus();

    rerender(view(false, remaining));
    expect(document.body).toHaveFocus();
    rerender(view(false, items));
    expect(document.body).toHaveFocus();
    expect(getRowContent('Leaf')).not.toHaveStyle({outlineStyle: 'solid'});
  });

  it('forgets the row when focus moves to a header control', () => {
    const button = <button type="button">Filter</button>;
    const {rerender} = render(<TreeView header={button} items={items} />);
    act(() => screen.getByRole('treeitem', {name: 'Leaf'}).focus());
    act(() => screen.getByRole('button', {name: 'Filter'}).focus());
    rerender(<TreeView header="Files" items={[first]} />);
    expect(document.body).toHaveFocus();
  });

  it('returns focus to a mounted row when its focused end content disappears', () => {
    const {rerender} = render(
      <TreeView
        items={[
          first,
          {...leaf, endContent: <button type="button">Edit</button>},
        ]}
      />,
    );
    const edit = screen.getByRole('button', {name: 'Edit'});
    act(() => edit.focus());
    expect(edit).toHaveFocus();
    rerender(
      <TreeView items={[first, {...leaf, endContent: <span>Saving</span>}]} />,
    );
    expect(screen.getByRole('treeitem', {name: /Leaf/})).toHaveFocus();
  });

  it('remembers the focused row across a window blur', async () => {
    const {rerender} = render(<TreeView items={items} />);
    await pressKeys('{Tab}{End}');
    const row = screen.getByRole('treeitem', {name: 'Leaf'});
    expect(row).toHaveFocus();
    fireEvent.focusOut(row, {relatedTarget: null});
    rerender(<TreeView items={[first, {...root, children: []}]} />);
    expect(screen.getByRole('treeitem', {name: 'Root'})).toHaveFocus();
  });

  it('does not skip the next sibling when the whole focused branch disappears', async () => {
    const next = {id: 'next', label: 'Next'};
    const {rerender} = render(<TreeView items={[first, branch, next, last]} />);
    await pressKeys('{Tab}{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
    rerender(<TreeView items={[first, next, last]} />);
    expect(screen.getByRole('treeitem', {name: 'Next'})).toHaveFocus();
  });

  it('focuses the nearest previous row when no later row survives', async () => {
    const second = {id: 'second', label: 'Second'};
    const {rerender} = render(<TreeView items={[first, second, branch]} />);
    await pressKeys('{Tab}{End}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
    rerender(<TreeView items={[first, second, last]} />);
    expect(screen.getByRole('treeitem', {name: 'Second'})).toHaveFocus();
  });

  it('focuses the first row when every item is replaced', async () => {
    const {rerender} = render(<TreeView items={[first, leaf]} />);
    await pressKeys('{Tab}{End}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
    const added = ['New 1', 'New 2'].map(label => ({id: label, label}));
    rerender(<TreeView items={added} />);
    expect(screen.getByRole('treeitem', {name: 'New 1'})).toHaveFocus();
  });

  it('keeps focus on an enabled control when its row is disabled', () => {
    const getItems = (isDisabled: boolean) => [
      first,
      {...leaf, endContent: <button type="button">Edit</button>, isDisabled},
    ];
    const {rerender} = render(<TreeView items={getItems(false)} />);
    const edit = screen.getByRole('button', {name: 'Edit'});
    act(() => edit.focus());
    rerender(<TreeView items={getItems(true)} />);
    expect(edit).toHaveFocus();
    rerender(<TreeView items={getItems(true)} />);
    expect(edit).toHaveFocus();
  });

  it('focuses the row when a focused control in it is disabled', async () => {
    const getItems = (disabled: boolean) => [
      first,
      {
        ...leaf,
        endContent: (
          <button disabled={disabled} type="button">
            Edit
          </button>
        ),
      },
    ];
    const {rerender} = render(<TreeView items={getItems(false)} />);
    act(() => screen.getByRole('button', {name: 'Edit'}).focus());
    rerender(<TreeView items={getItems(true)} />);
    expect(screen.getByRole('treeitem', {name: /Leaf/})).toHaveFocus();
    await pressKeys('{ArrowUp}');
    expect(screen.getByRole('treeitem', {name: 'First'})).toHaveFocus();
  });

  it('keeps focus on an aria-disabled control in an enabled row', () => {
    const getItems = (isDisabled: boolean) => [
      first,
      {
        ...leaf,
        endContent: (
          <button aria-disabled={isDisabled} type="button">
            Edit
          </button>
        ),
      },
    ];
    const {rerender} = render(<TreeView items={getItems(false)} />);
    const edit = screen.getByRole('button', {name: 'Edit'});
    act(() => edit.focus());
    rerender(<TreeView items={getItems(true)} />);
    expect(edit).toHaveFocus();
  });

  it('recovers repeatedly when the browser does not send focus events', async () => {
    const {rerender} = render(<TreeView items={[...items, last]} />);
    await pressKeys('{Tab}{End}{ArrowUp}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
    const stopEvent = (event: Event) => event.stopImmediatePropagation();
    window.addEventListener('focusin', stopEvent, true);
    try {
      rerender(
        <TreeView
          items={[
            first,
            {...root, children: [{...branch, children: []}]},
            last,
          ]}
        />,
      );
      expect(screen.getByRole('treeitem', {name: 'Branch'})).toHaveFocus();
      rerender(<TreeView items={[first, {...root, children: []}, last]} />);
      expect(screen.getByRole('treeitem', {name: 'Root'})).toHaveFocus();
    } finally {
      window.removeEventListener('focusin', stopEvent, true);
    }
  });

  it.each(['button', 'link'] as const)(
    'moves focus off a primary %s when its row is disabled',
    kind => {
      const action = kind === 'button' ? {onClick: () => {}} : {href: '#child'};
      const {rerender} = render(
        <TreeView items={[first, {...leaf, ...action}]} />,
      );
      const control = screen.getByRole(kind, {name: 'Leaf'});
      act(() => control.focus());
      expect(control).toHaveFocus();
      rerender(
        <TreeView items={[first, {...leaf, ...action, isDisabled: true}]} />,
      );
      expect(screen.getByRole('treeitem', {name: 'First'})).toHaveFocus();
    },
  );

  it('recovers from collapse through the branch toggle without moving focus first', async () => {
    render(<TreeView items={[first, {...branch, onClick: () => {}}]} />);
    await pressKeys('{Tab}{End}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
    fireEvent.click(
      screen.getByRole('button', {name: 'Toggle Branch children'}),
    );
    expect(screen.getByRole('treeitem', {name: 'Branch'})).toHaveFocus();
  });

  it('keeps the keyboard focus ring when the only row is re-enabled', async () => {
    const {rerender} = render(<TreeView items={[first]} />);
    await pressKeys('{Tab}');
    const row = screen.getByRole('treeitem');
    expect(row).toHaveFocus();
    rerender(<TreeView items={[{...first, isDisabled: true}]} />);
    rerender(<TreeView items={[first]} />);
    expect(row).toHaveFocus();
    expect(row).toHaveAttribute('tabindex', '0');
    expect(getRowContent('First')).toHaveStyle({outlineStyle: 'solid'});
  });

  it('moves focus when a different row becomes the only enabled item', async () => {
    const disabled = {...first, isDisabled: true};
    const {rerender} = render(<TreeView items={[first]} />);
    await pressKeys('{Tab}');
    rerender(<TreeView items={[disabled]} />);
    rerender(<TreeView items={[disabled, leaf]} />);
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
  });

  it('does not refocus a repopulated tree after its last row disappeared', async () => {
    const {rerender} = render(<TreeView items={[first]} />);
    await pressKeys('{Tab}');
    expect(screen.getByRole('treeitem')).toHaveFocus();
    rerender(<TreeView items={[]} />);
    rerender(<TreeView items={[first]} />);
    expect(document.body).toHaveFocus();
  });

  it('keeps the focus ring and recovery when the focused row is reordered', async () => {
    const {rerender} = render(<TreeView items={[first, leaf, last]} />);
    await pressKeys('{Tab}');
    rerender(<TreeView items={[leaf, last, first]} />);
    expect(screen.getByRole('treeitem', {name: 'First'})).toHaveFocus();
    expect(getRowContent('First')).toHaveStyle({outlineStyle: 'solid'});
    rerender(<TreeView items={[leaf, last]} />);
    expect(screen.getByRole('treeitem', {name: 'Last'})).toHaveFocus();
  });

  describe('when a focused control removes itself', () => {
    const archivable = {...leaf, endContent: <ArchiveButton />};
    const view = (treeItems: TreeViewItemData[]) => (
      <>
        <TreeView items={treeItems} />
        <input aria-label="Outside" />
        <p>Text</p>
      </>
    );
    const renderAndArchive = () => {
      const {rerender} = render(view([first, archivable]));
      const button = screen.getByRole('button', {name: 'Archive'});
      act(() => button.focus());
      fireEvent.click(button);
      expect(document.body).toHaveFocus();
      return {rerender};
    };

    it('recovers focus on the next update', () => {
      const {rerender} = renderAndArchive();
      rerender(view([first]));
      expect(screen.getByRole('treeitem', {name: 'First'})).toHaveFocus();
    });

    it('does not take focus back after the user clicks outside', async () => {
      const {rerender} = renderAndArchive();
      await clickElement(screen.getByText('Text'));
      rerender(view([first]));
      expect(document.body).toHaveFocus();
    });

    it('does not take focus back after the user leaves an outside field', () => {
      const {rerender} = renderAndArchive();
      const input = screen.getByRole('textbox', {name: 'Outside'});
      act(() => input.focus());
      act(() => input.blur());
      rerender(view([first]));
      expect(document.body).toHaveFocus();
    });
  });

  it('recovers after a press outside that leaves focus on the row', async () => {
    const view = (treeItems: TreeViewItemData[]) => (
      <>
        <TreeView items={treeItems} />
        <button onMouseDown={event => event.preventDefault()} type="button">
          Refresh
        </button>
      </>
    );
    const {rerender} = render(view(items));
    await pressKeys('{Tab}{End}');
    const row = screen.getByRole('treeitem', {name: 'Leaf'});
    await clickElement(screen.getByRole('button', {name: 'Refresh'}));
    expect(row).toHaveFocus();
    rerender(view([first]));
    expect(screen.getByRole('treeitem', {name: 'First'})).toHaveFocus();
  });
});
