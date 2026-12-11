import {act, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';
import {userEvent as browserUser} from 'vitest/browser';
import {MultiSelect} from 'components/MultiSelect';
import {Select} from 'components/Select/Select';
import {Tooltip} from 'components/Tooltip';

// jsdom applies no stylesheet, so only a real browser can show that a disabled
// option still receives the pointer and that its tooltip opens on hover.
describe('disabled option tooltips', () => {
  it('shows a Select option tooltip on hover without selecting the option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Select
        label="Fruit"
        onChange={onChange}
        options={[
          {label: 'Apple', value: 'apple'},
          {
            isDisabled: true,
            label: 'Banana',
            tooltip: 'Out of season.',
            value: 'banana',
          },
        ]}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
    const option = screen.getByRole('option', {name: 'Banana'});
    expect(getComputedStyle(option).pointerEvents).not.toBe('none');

    await user.hover(option);
    const tooltip = screen.getByText('Out of season.');
    await waitFor(() => expect(tooltip).toBeVisible());

    await user.click(option);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox', {name: 'Fruit options'})).toBeVisible();
  });

  it('shows a tooltip rendered inside a disabled option by renderOption', async () => {
    const user = userEvent.setup();
    render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={[{isDisabled: true, label: 'Banana', value: 'banana'}]}
        renderOption={option => (
          <>
            {option.label}
            <Tooltip content="Out of season.">
              <span data-testid="reason">Why?</span>
            </Tooltip>
          </>
        )}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
    await user.hover(screen.getByTestId('reason'));
    const tooltip = screen.getByText('Out of season.');
    await waitFor(() => expect(tooltip).toBeVisible());
  });

  it('shows a MultiSelect option tooltip on hover without selecting the option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={[
          {label: 'Name', value: 'name'},
          {
            isDisabled: true,
            label: 'Email',
            tooltip: 'Email cannot be hidden.',
            value: 'email',
          },
        ]}
        value={[]}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Columns'}));
    const option = screen.getByRole('option', {name: 'Email'});
    expect(getComputedStyle(option).pointerEvents).not.toBe('none');

    await user.hover(option);
    const tooltip = screen.getByText('Email cannot be hidden.');
    await waitFor(() => expect(tooltip).toBeVisible());

    await user.click(option);
    expect(onChange).not.toHaveBeenCalled();
  });
});

// jsdom has no `:focus-visible` and applies no stylesheet, so only a real
// browser shows that the reason opens on keyboard focus and that the
// focusable trigger still reads as disabled.
describe('disabledReason', () => {
  it.each([
    [
      'Select',
      () => (
        <Select
          disabledReason="Only admins can change this."
          isDisabled
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value="Apple"
        />
      ),
    ],
    [
      'MultiSelect',
      () => (
        <MultiSelect
          disabledReason="Only admins can change this."
          isDisabled
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value={['Apple']}
        />
      ),
    ],
  ])(
    'shows the %s reason on keyboard focus and hover without opening',
    async (_name, renderField) => {
      const user = userEvent.setup();
      render(renderField());

      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      const tooltip = screen.getByText('Only admins can change this.');
      expect(getComputedStyle(trigger).cursor).toBe('not-allowed');

      await user.tab();
      expect(trigger).toHaveFocus();
      await waitFor(() => expect(tooltip).toBeVisible());

      await user.keyboard('{Escape}');
      await waitFor(() => expect(tooltip).not.toBeVisible());
      await user.tab();
      expect(trigger).not.toHaveFocus();

      await user.hover(trigger);
      await waitFor(() => expect(tooltip).toBeVisible());

      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    },
  );
});

describe('trigger focus', () => {
  it.each(['Select', 'MultiSelect'] as const)(
    'keeps %s operable by keyboard after clicking its chevron',
    async component => {
      const onChange = vi.fn();
      const props = {
        hasEntriesOnFocus: true,
        label: 'Fruit',
        onChange,
        options: ['Apple', 'Banana'],
      };
      render(
        <div tabIndex={-1}>
          {component === 'Select' ? (
            <Select {...props} value={null} />
          ) : (
            <MultiSelect {...props} value={[]} />
          )}
        </div>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      // eslint-disable-next-line testing-library/no-node-access -- the decorative chevron is outside the combobox button
      const chevron = trigger.nextElementSibling!;
      await act(async () => {
        await browserUser.click(chevron);
      });
      expect(
        screen.getByRole('listbox', {name: 'Fruit options'}),
      ).toBeVisible();
      expect(trigger).toHaveFocus();

      const apple = screen.getByRole('option', {name: 'Apple'});
      await act(async () => {
        await browserUser.keyboard('{ArrowDown}');
      });
      expect(trigger).toHaveAttribute('aria-activedescendant', apple.id);
      await act(async () => {
        await browserUser.keyboard('{Enter}');
        if (component === 'MultiSelect') {
          await browserUser.keyboard('{Escape}');
        }
      });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0][0]).toEqual(
        component === 'Select' ? 'Apple' : ['Apple'],
      );
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).toHaveFocus();
    },
  );

  it('restores focus after picking an option in a searchable Select opened from its padding', async () => {
    const onChange = vi.fn();
    render(
      <div tabIndex={-1}>
        <Select
          hasEntriesOnFocus
          hasSearch
          label="Fruit"
          onChange={onChange}
          options={['Apple', 'Banana']}
          value={null}
        />
      </div>,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    // eslint-disable-next-line testing-library/no-node-access -- measure the padding of the visual trigger
    const wrapper = trigger.parentElement!;
    const {height, left, top} = wrapper.getBoundingClientRect();
    const position = {x: 4, y: height / 2};
    expect(document.elementFromPoint(left + position.x, top + position.y)).toBe(
      wrapper,
    );
    await act(async () => {
      await browserUser.click(wrapper, {position});
    });
    expect(screen.getByLabelText('Search Fruit')).toHaveFocus();

    const banana = screen.getByRole('option', {name: 'Banana'});
    await act(async () => {
      await browserUser.click(banana);
    });
    expect(onChange).toHaveBeenCalledWith(
      'Banana',
      expect.objectContaining({value: 'Banana'}),
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });
});
