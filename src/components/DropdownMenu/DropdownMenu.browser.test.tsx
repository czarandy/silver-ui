import {act, render, screen, waitFor} from '@testing-library/react';
import {Settings} from 'lucide-react';
import {useState} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {page, userEvent as browserUser} from 'vitest/browser';
import {Avatar} from 'components/Avatar';
import type {ButtonSize} from 'components/Button';

import {Divider} from 'components/Divider';
import {DropdownMenu} from 'components/DropdownMenu/DropdownMenu';
import {DropdownMenuItem} from 'components/DropdownMenu/DropdownMenuItem';
import type {DropdownMenuOption} from 'components/DropdownMenu/types';

async function press(keys: string): Promise<void> {
  await act(async () => {
    await browserUser.keyboard(keys);
  });
}

async function click(
  element: Element,
  options?: Parameters<typeof browserUser.click>[1],
): Promise<void> {
  await act(async () => {
    await browserUser.click(element, options);
  });
}

async function openWithKeyboard(
  items: ReadonlyArray<DropdownMenuOption>,
  menuMaxHeight?: number | string,
): Promise<void> {
  render(
    <DropdownMenu
      button={{label: 'Actions'}}
      items={items}
      menuMaxHeight={menuMaxHeight}
    />,
  );
  screen.getByRole('button', {name: 'Actions'}).focus();
  await press('{Enter}');
  await screen.findByRole('menu');
}
it('opens on the first enabled item and lets navigation reach disabled items', async () => {
  await openWithKeyboard([
    {
      isDisabled: true,
      label: 'Archive',
      tooltip: 'Only owners can archive',
    },
    {label: 'Copy'},
    {isDisabled: true, label: 'Pin', selectionMode: 'checkbox'},
    {isDisabled: true, label: 'Sort', selectionMode: 'radio'},
  ]);
  const copy = screen.getByRole('menuitem', {name: 'Copy'});
  const pin = screen.getByRole('menuitemcheckbox', {name: 'Pin'});
  const sort = screen.getByRole('menuitemradio', {name: 'Sort'});
  const archive = screen.getByRole('menuitem', {name: 'Archive'});

  await waitFor(() => expect(copy).toHaveFocus());
  await press('{ArrowDown}');
  expect(pin).toHaveFocus();
  await press('{End}');
  expect(sort).toHaveFocus();
  await press('{Home}');
  expect(archive).toHaveFocus();
  await press('{ArrowUp}');
  expect(sort).toHaveFocus();
});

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
  await click(remove, {force: true});
  expect(onClick).not.toHaveBeenCalled();
  expect(screen.getByRole('menu')).toBeVisible();
});

it('lets ArrowDown enter an all-disabled menu without autofocus', async () => {
  render(
    <DropdownMenu
      button={{label: 'Actions'}}
      hasAutoFocus={false}
      items={[{label: 'Archive', isDisabled: true, tooltip: 'Owners only'}]}
    />,
  );
  const trigger = screen.getByRole('button', {name: 'Actions'});
  trigger.focus();
  await press('{Enter}');
  await screen.findByRole('menu');
  expect(trigger).toHaveFocus();
  await press('{ArrowDown}');
  const item = screen.getByRole('menuitem');
  expect(item).toHaveFocus();
  expect(getComputedStyle(item).opacity).toBe('1');
  await screen.findByRole('tooltip');
});

// Real-layout tests for the checkable-item gutter. jsdom evaluates neither
// `:has()` nor layout, so it cannot show whether labels line up.

function labelLeft(text: string): number {
  return screen.getByText(text).getBoundingClientRect().left;
}

async function openMenu(size: ButtonSize): Promise<void> {
  render(
    <DropdownMenu button={{label: 'Options', size}}>
      <DropdownMenuItem
        isSelected
        label="Checked toggle"
        selectionMode="checkbox"
      />
      <DropdownMenuItem label="Unchecked toggle" selectionMode="checkbox" />
      <DropdownMenuItem isSelected label="Radio choice" selectionMode="radio" />
      <Divider />
      <DropdownMenuItem label="Plain action" />
      <DropdownMenuItem icon={Settings} label="Icon action" />
    </DropdownMenu>,
  );
  await click(screen.getByRole('button', {name: 'Options'}));
  await screen.findByRole('menuitem', {name: 'Plain action'});
}

describe('DropdownMenu checkable items', () => {
  it.each<ButtonSize>(['sm', 'md', 'lg'])(
    'line up every label in a %s menu, checked or not',
    async size => {
      await openMenu(size);

      const left = labelLeft('Checked toggle');
      expect(labelLeft('Unchecked toggle')).toBeCloseTo(left, 0);
      expect(labelLeft('Radio choice')).toBeCloseTo(left, 0);
      expect(labelLeft('Plain action')).toBeCloseTo(left, 0);
    },
  );

  it('space a compound Divider like the data-driven one', async () => {
    await openMenu('md');

    const separator = screen.getByRole('separator');
    const above = screen
      .getByRole('menuitemradio', {name: 'Radio choice'})
      .getBoundingClientRect();
    const below = screen
      .getByRole('menuitem', {name: 'Plain action'})
      .getBoundingClientRect();
    const box = separator.getBoundingClientRect();
    // `my: 1` plus the list's `gap: 0.5` on each side.
    expect(box.top - above.bottom).toBeCloseTo(6, 0);
    expect(below.top - box.bottom).toBeCloseTo(6, 0);
  });

  it('leave plain items unindented when the menu has no checkable items', async () => {
    render(
      <DropdownMenu button={{label: 'Actions'}}>
        <DropdownMenuItem label="Edit" />
        <DropdownMenuItem icon={Settings} label="Settings" />
      </DropdownMenu>,
    );
    await click(screen.getByRole('button', {name: 'Actions'}));
    const edit = await screen.findByRole('menuitem', {name: 'Edit'});

    expect(labelLeft('Edit') - edit.getBoundingClientRect().left).toBeCloseTo(
      8,
      0,
    );
  });
});

describe('DropdownMenu start content', () => {
  it.each<ButtonSize>(['sm', 'md', 'lg'])(
    'fit an xsmall Avatar in a %s menu row, centered on the label',
    async size => {
      render(
        <DropdownMenu button={{label: 'Assign to', size}}>
          <DropdownMenuItem icon={Settings} label="Icon action" />
          <DropdownMenuItem
            label="Ada Lovelace"
            startContent={
              <Avatar data-testid="avatar" name="Ada Lovelace" size="xsmall" />
            }
          />
          <DropdownMenuItem
            isSelected
            label="Grace Hopper"
            selectionMode="radio"
            startContent={<Avatar name="Grace Hopper" size="xsmall" />}
          />
        </DropdownMenu>,
      );
      await click(screen.getByRole('button', {name: 'Assign to'}));
      const avatarItem = await screen.findByRole('menuitem', {
        name: 'Ada Lovelace',
      });
      const iconItem = screen.getByRole('menuitem', {name: 'Icon action'});

      expect(avatarItem.getBoundingClientRect().height).toBeCloseTo(
        iconItem.getBoundingClientRect().height,
        0,
      );
      const avatar = screen.getByTestId('avatar').getBoundingClientRect();
      const label = screen.getByText('Ada Lovelace').getBoundingClientRect();
      expect(avatar.top + avatar.height / 2).toBeCloseTo(
        label.top + label.height / 2,
        0,
      );
      // A checkable item's indicator gutter keeps both labels in one column.
      expect(labelLeft('Grace Hopper')).toBeCloseTo(
        labelLeft('Ada Lovelace'),
        0,
      );
    },
  );
});

it('skips hidden items when opening, navigating and searching', async () => {
  render(
    <DropdownMenu button={{label: 'Show'}}>
      <button hidden role="menuitem" type="button">
        Hidden
      </button>
      <DropdownMenuItem label="First" />
      <button
        aria-disabled="true"
        role="menuitem"
        style={{display: 'none'}}
        type="button">
        Second hidden
      </button>
      <DropdownMenuItem label="Second" />
    </DropdownMenu>,
  );
  screen.getByRole('button', {name: 'Show'}).focus();
  await press('{Enter}');
  await waitFor(() =>
    expect(screen.getByRole('menuitem', {name: 'First'})).toHaveFocus(),
  );
  await press('{ArrowDown}');
  expect(screen.getByRole('menuitem', {name: 'Second'})).toHaveFocus();
  await press('{Home}s');
  expect(screen.getByRole('menuitem', {name: 'Second'})).toHaveFocus();
});

it('toggles from a custom trigger and returns focus to it', async () => {
  render(
    <DropdownMenu
      items={[{label: 'Profile'}, {label: 'Sign out'}]}
      trigger={props => (
        <div {...props} role="button" tabIndex={0}>
          Ada Lovelace
        </div>
      )}
    />,
  );
  const trigger = screen.getByRole('button', {name: 'Ada Lovelace'});

  trigger.focus();
  await press(' ');
  const menu = await screen.findByRole('menu', {name: 'Ada Lovelace'});
  expect(menu.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    trigger.getBoundingClientRect().bottom,
  );
  await waitFor(() =>
    expect(screen.getByRole('menuitem', {name: 'Profile'})).toHaveFocus(),
  );
  await press('{Escape}');
  expect(menu).not.toBeVisible();
  expect(trigger).toHaveFocus();

  await click(trigger);
  expect(menu).toBeVisible();
  // Light dismiss closes the menu first; the same click must not reopen it.
  await click(trigger);
  expect(menu).not.toBeVisible();
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

describe.each(['uncontrolled', 'controlled'])('onOpenChange while %s', mode => {
  function Example({
    onOpenChange,
  }: {
    onOpenChange: (isOpen: boolean) => void;
  }): React.JSX.Element {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <DropdownMenu
          button={{label: 'Actions'}}
          isMenuOpen={mode === 'controlled' ? isOpen : undefined}
          items={[{label: 'Edit'}]}
          onOpenChange={isNextOpen => {
            setIsOpen(isNextOpen);
            onOpenChange(isNextOpen);
          }}
        />
        <p style={{marginTop: 200}}>Outside</p>
      </>
    );
  }

  it.each<[string, () => Promise<void>]>([
    ['item selection', async () => click(screen.getByRole('menuitem'))],
    ['Escape', async () => press('{Escape}')],
    ['Tab', async () => press('{Tab}')],
    ['an outside click', async () => click(screen.getByText('Outside'))],
    [
      'a trigger click',
      async () => click(screen.getByRole('button', {name: 'Actions'})),
    ],
  ])('reports opening, and closing by %s, once each', async (_, close) => {
    const onOpenChange = vi.fn();
    render(<Example onOpenChange={onOpenChange} />);

    await click(screen.getByRole('button', {name: 'Actions'}));
    await waitFor(() => expect(screen.getByRole('menuitem')).toHaveFocus());
    expect(onOpenChange.mock.calls).toEqual([[true]]);

    await close();
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
    );
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });
});

it('leaves the item above clickable while an item tooltip is open', async () => {
  const onClick = vi.fn();
  await openWithKeyboard([
    {label: 'Copy', onClick},
    {label: 'Archive', tooltip: 'Owners only'},
  ]);

  await act(async () => {
    await browserUser.hover(screen.getByRole('menuitem', {name: 'Archive'}));
  });
  await screen.findByRole('tooltip');

  // Fails if the open tooltip covers the item.
  await click(screen.getByRole('menuitem', {name: 'Copy'}), {timeout: 2000});

  expect(onClick).toHaveBeenCalledTimes(1);
});

describe('menuMaxHeight', () => {
  const manyItems = Array.from({length: 60}, (_, index) => ({
    label: `Item ${index + 1}`,
  }));

  afterEach(async () => page.viewport(1280, 720));

  it.each<[number | string | undefined, number]>([
    [undefined, 320],
    [200, 200],
    ['25rem', 400],
  ])('caps the list for %s at %ipx', async (menuMaxHeight, expected) => {
    await openWithKeyboard(manyItems, menuMaxHeight);

    // `clientHeight` leaves out the surface border.
    expect(screen.getByRole('menu').clientHeight).toBe(expected);
  });

  it.each<[number | string | undefined, number]>([
    [5000, 720],
    [undefined, 256],
  ])(
    'keeps a cap of %s inside a %ipx viewport',
    async (menuMaxHeight, height) => {
      await page.viewport(1280, height);
      await openWithKeyboard(manyItems, menuMaxHeight);

      const box = screen.getByRole('menu').getBoundingClientRect();
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
      await press('{End}');
      const lastItem = screen.getByRole('menuitem', {name: 'Item 60'});
      expect(lastItem).toHaveFocus();
      expect(lastItem.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        box.bottom,
      );
    },
  );
});
