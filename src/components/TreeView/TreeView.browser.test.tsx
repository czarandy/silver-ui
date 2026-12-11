import {act, render, screen} from '@testing-library/react';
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
