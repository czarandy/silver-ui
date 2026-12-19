import {act, fireEvent, render, screen} from '@testing-library/react';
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
const items: TreeViewItemData[] = [first, root];

async function pressKeys(keys: string): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- Native browser keyboard events update React state.
  await act(async () => {
    await userEvent.keyboard(keys);
  });
}

describe('TreeView focus after item changes', () => {
  it('focuses the visible ancestor when nested rows collapse together', async () => {
    const {rerender} = render(<TreeView items={items} />, {
      reactStrictMode: true,
    });

    await pressKeys('{Tab}{End}');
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
    const {rerender} = render(<TreeView items={items} />);

    await pressKeys('{Tab}{End}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();

    rerender(
      <TreeView
        items={[first, {...root, children: [{...branch, children: []}]}]}
      />,
    );

    const branchRow = screen.getByRole('treeitem', {name: 'Branch'});
    expect(branchRow).toHaveFocus();
    expect(branchRow).toHaveAttribute('tabindex', '0');
  });

  it('focuses the remaining tab stop when the entire branch is removed', async () => {
    const {rerender} = render(<TreeView items={items} />);

    await pressKeys('{Tab}{End}');
    expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();

    rerender(<TreeView items={[first]} />);

    const firstRow = screen.getByRole('treeitem', {name: 'First'});
    expect(firstRow).toHaveFocus();
    expect(firstRow).toHaveAttribute('tabindex', '0');
  });

  it('preserves focus outside the tree when the previously focused row is removed', async () => {
    const {rerender} = render(
      <>
        <TreeView items={items} />
        <button type="button">After tree</button>
      </>,
    );

    await pressKeys('{Tab}{End}{Tab}');
    const button = screen.getByRole('button', {name: 'After tree'});
    expect(button).toHaveFocus();

    rerender(
      <>
        <TreeView items={[first]} />
        <button type="button">After tree</button>
      </>,
    );

    expect(button).toHaveFocus();
  });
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
    control.focus();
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
it('does not steal focus from a new sibling or after emptying the tree', async () => {
  const {rerender} = render(<TreeView items={items} />);
  await pressKeys('{Tab}{End}');
  rerender(
    <>
      <TreeView items={[first]} />
      <button
        ref={node => {
          node?.focus();
        }}
        type="button">
        Undo
      </button>
    </>,
  );
  expect(screen.getByRole('button', {name: 'Undo'})).toHaveFocus();
  rerender(<TreeView items={[]} />);
  rerender(<TreeView items={items} />);
  expect(document.body).toHaveFocus();
});

it('recovers from collapse through the branch toggle without moving focus first', async () => {
  render(<TreeView items={[first, {...branch, onClick: () => {}}]} />);
  await pressKeys('{Tab}{End}');
  expect(screen.getByRole('treeitem', {name: 'Leaf'})).toHaveFocus();
  fireEvent.click(screen.getByRole('button', {name: 'Toggle Branch children'}));
  expect(screen.getByRole('treeitem', {name: 'Branch'})).toHaveFocus();
});
it('does not refocus a repopulated tree after its last row disappeared', async () => {
  const {rerender} = render(<TreeView items={[first]} />);
  await pressKeys('{Tab}');
  expect(screen.getByRole('treeitem')).toHaveFocus();
  rerender(<TreeView items={[]} />);
  rerender(<TreeView items={[first]} />);
  expect(document.body).toHaveFocus();
});
