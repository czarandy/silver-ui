import {act, render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Button} from 'components/Button';
import {DropdownMenu} from 'components/DropdownMenu';
import {Popover} from 'components/Popover';
import {Toolbar} from 'components/Toolbar';
import {assertNonNull} from 'internal/testHelpers';

function isHintOpen(): boolean {
  return assertNonNull(
    document.querySelector('[popover][aria-hidden="true"]'),
    'hint layer should always be rendered',
  ).matches(':popover-open');
}

function focusButton(name: string): void {
  act(() => screen.getByRole('button', {name}).focus());
}

// jsdom implements neither the top layer nor what browsers do with focus when
// the focused element is removed.
describe('useKeyboardHint in a Toolbar', () => {
  it('dismisses the hint when focus moves into a menu', async () => {
    render(
      <Toolbar
        label="Tools"
        startContent={
          <DropdownMenu
            button={{label: 'More'}}
            items={[{label: 'Rename', onClick: () => {}}]}
          />
        }
      />,
    );
    focusButton('More');
    expect(isHintOpen()).toBe(true);

    await userEvent.keyboard('{Enter}');

    await waitFor(() =>
      expect(screen.getByRole('menuitem', {name: 'Rename'})).toHaveFocus(),
    );
    expect(isHintOpen()).toBe(false);
  });

  it('dismisses the hint when the focused item is removed', async () => {
    function DeleteButton(): React.JSX.Element | null {
      const [isDeleted, setIsDeleted] = useState(false);
      return isDeleted ? null : (
        <Button label="Delete" onClick={() => setIsDeleted(true)} />
      );
    }
    render(<Toolbar label="Tools" startContent={<DeleteButton />} />);
    focusButton('Delete');
    expect(isHintOpen()).toBe(true);

    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(isHintOpen()).toBe(false));
    expect(
      screen.queryByRole('button', {name: 'Delete'}),
    ).not.toBeInTheDocument();
  });

  it('does not show the hint when a field in an open popover regains focus', async () => {
    render(
      <Toolbar
        label="Tools"
        startContent={
          <Popover content={<input aria-label="Name" />} label="Filter">
            <Button label="Filter" />
          </Popover>
        }
      />,
    );
    await userEvent.click(screen.getByRole('button', {name: 'Filter'}));
    const input = await screen.findByRole('textbox', {name: 'Name'});

    act(() => input.blur());
    act(() => input.focus());

    expect(input).toHaveFocus();
    expect(isHintOpen()).toBe(false);
  });
});
