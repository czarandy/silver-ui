import {act, render, screen, waitFor} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {userEvent as browserUser} from 'vitest/browser';
import {ContextMenu} from 'components/ContextMenu';
import type {DropdownMenuOption} from 'components/DropdownMenu/types';
async function press(keys: string): Promise<void> {
  await act(async () => {
    await browserUser.keyboard(keys);
  });
}

async function openWithKeyboard(
  items: ReadonlyArray<DropdownMenuOption>,
  menuMaxHeight?: number | string,
): Promise<void> {
  render(
    <ContextMenu items={items} menuMaxHeight={menuMaxHeight}>
      <button type="button">Actions</button>
    </ContextMenu>,
  );
  screen.getByText('Actions').focus();
  await press('{Shift>}{F10}{/Shift}');
  await screen.findByRole('menu');
}
it('lets typeahead reach a disabled item and reveal its tooltip', async () => {
  await openWithKeyboard([
    {label: 'Copy'},
    {
      isDisabled: true,
      label: 'Archive',
      tooltip: 'Only owners can archive',
    },
  ]);
  const copy = screen.getByRole('menuitem', {name: 'Copy'});
  const archive = screen.getByRole('menuitem', {name: 'Archive'});

  await waitFor(() => expect(copy).toHaveFocus());
  await press('a');
  expect(archive).toHaveFocus();
  expect(archive).toHaveAttribute('aria-disabled', 'true');
  expect(archive).toHaveAccessibleDescription('Only owners can archive');
  await screen.findByRole('tooltip');
});

it('focuses the first item when the menu has no enabled items', async () => {
  await openWithKeyboard([
    {isDisabled: true, label: 'Archive'},
    {isDisabled: true, label: 'Remove'},
  ]);

  const archive = screen.getByRole('menuitem', {name: 'Archive'});
  await waitFor(() => expect(archive).toHaveFocus());
});

it('ignores Enter, Space and pointer activation on a focused disabled item', async () => {
  const onClick = vi.fn();
  await openWithKeyboard([
    {label: 'Copy'},
    {isDisabled: true, label: 'Remove', onClick},
  ]);
  const copy = screen.getByRole('menuitem', {name: 'Copy'});
  const remove = screen.getByRole('menuitem', {name: 'Remove'});

  await waitFor(() => expect(copy).toHaveFocus());
  await press('{ArrowDown}');
  expect(remove).toHaveFocus();
  await press('{Enter} ');
  await browserUser.click(remove, {force: true});
  expect(onClick).not.toHaveBeenCalled();
  expect(screen.getByRole('menu')).toBeVisible();
});

it('caps the menu at menuMaxHeight', async () => {
  await openWithKeyboard(
    Array.from({length: 20}, (_, index) => ({label: `Item ${index + 1}`})),
    200,
  );

  expect(screen.getByRole('menu').clientHeight).toBe(200);
});
