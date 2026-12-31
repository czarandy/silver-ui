import {act, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';
import {userEvent as browserUser} from 'vitest/browser';
import {MultiSelect} from 'components/MultiSelect';
import {Select} from 'components/Select/Select';
import {SelectOption} from 'components/Select/SelectOption';
import {Tooltip} from 'components/Tooltip';
import {assertNonNull} from 'internal/testHelpers';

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
        component === 'Select' ? (
          <Select {...props} value={null} />
        ) : (
          <MultiSelect {...props} value={[]} />
        ),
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

      expect(trigger.matches(':focus-visible')).toBe(false);
      const apple = screen.getByRole('option', {name: 'Apple'});
      const banana = screen.getByRole('option', {name: 'Banana'});
      expect(trigger).toHaveAttribute('aria-activedescendant', apple.id);
      await act(async () => {
        await browserUser.keyboard('{ArrowDown}');
      });
      expect(trigger).toHaveAttribute('aria-activedescendant', banana.id);
      await act(async () => {
        await browserUser.keyboard('{Enter}');
        if (component === 'MultiSelect') {
          await browserUser.keyboard('{Escape}');
        }
      });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0][0]).toEqual(
        component === 'Select' ? 'Banana' : ['Banana'],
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
    await waitFor(() =>
      expect(screen.getByLabelText('Search Fruit')).toHaveFocus(),
    );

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

describe('focus on dismiss', () => {
  const common = {
    label: 'Fruit',
    options: ['Apple', 'Banana'],
    onChange: vi.fn(),
  };
  async function click(...args: Parameters<typeof browserUser.click>) {
    await act(async () => {
      await browserUser.click(...args);
    });
  }
  async function press(keys: string) {
    await act(async () => {
      await browserUser.keyboard(keys);
    });
  }
  async function clickChevron(label = 'Fruit') {
    const trigger = screen.getByRole('combobox', {name: label});
    // eslint-disable-next-line testing-library/no-node-access -- the chevron is a decorative sibling
    await click(trigger.nextElementSibling!);
    await waitFor(() =>
      expect(screen.getByLabelText('Search ' + label)).toHaveFocus(),
    );
    return trigger;
  }
  describe.each(['Select', 'MultiSelect'])('%s', kind => {
    it.each(['textbox', 'button'])(
      'leaves focus on an outside %s',
      async role => {
        render(
          <div style={{display: 'flex', gap: 40}}>
            {kind === 'Select' ? (
              <Select {...common} hasSearch value={null} />
            ) : (
              <MultiSelect {...common} hasSearch value={[]} />
            )}
            {role === 'textbox' ? (
              <input aria-label="Next" />
            ) : (
              // WebKit does not focus native buttons on mouse press by default.
              <button
                onMouseDown={event => {
                  event.preventDefault();
                  event.currentTarget.focus();
                }}
                type="button">
                Next
              </button>
            )}
          </div>,
        );
        const trigger = await clickChevron();
        const other = screen.getByRole(role, {name: 'Next'});
        await click(other);
        await waitFor(() =>
          expect(trigger).toHaveAttribute('aria-expanded', 'false'),
        );
        expect(other).toHaveFocus();
      },
    );
    it('opens again on focus after a click on the page', async () => {
      const props = {...common, hasEntriesOnFocus: true};
      render(
        <div>
          {kind === 'Select' ? (
            <Select {...props} value={null} />
          ) : (
            <MultiSelect {...props} value={[]} />
          )}
          <p style={{marginTop: 300}}>Blank</p>
        </div>,
      );
      const trigger = screen.getByRole('combobox');
      await click(trigger);
      await waitFor(() =>
        expect(trigger).toHaveAttribute('aria-expanded', 'true'),
      );
      await click(screen.getByText('Blank'), {delay: 100});
      await waitFor(() =>
        expect(trigger).toHaveAttribute('aria-expanded', 'false'),
      );
      // Focus-to-open is re-armed a frame after the close.
      await new Promise(resolve => requestAnimationFrame(resolve));

      act(() => trigger.focus());
      await waitFor(() =>
        expect(trigger).toHaveAttribute('aria-expanded', 'true'),
      );
    });
    it.each([true, false])(
      'opens again on focus after light dismiss with search=%s',
      async hasSearch => {
        const props = {...common, hasEntriesOnFocus: true, hasSearch};
        render(
          <div style={{display: 'flex', gap: 40}}>
            <input aria-label="Before" />
            {kind === 'Select' ? (
              <Select {...props} value={null} />
            ) : (
              <MultiSelect {...props} value={[]} />
            )}
          </div>,
        );
        const trigger = screen.getByRole('combobox');
        await click(trigger);
        await waitFor(() =>
          expect(trigger).toHaveAttribute('aria-expanded', 'true'),
        );
        const keyboardTarget = () =>
          hasSearch ? screen.getByLabelText('Search Fruit') : trigger;
        await waitFor(() => expect(keyboardTarget()).toHaveFocus());
        // A prior Escape disarms focus opening until focus leaves the field.
        await press('{Escape}');
        await waitFor(() => expect(trigger).toHaveFocus());
        await new Promise(resolve => requestAnimationFrame(resolve));
        await click(trigger);
        await waitFor(() =>
          expect(trigger).toHaveAttribute('aria-expanded', 'true'),
        );
        await waitFor(() => expect(keyboardTarget()).toHaveFocus());
        const before = screen.getByRole('textbox', {name: 'Before'});
        await click(before, {delay: 100});
        await waitFor(() =>
          expect(trigger).toHaveAttribute('aria-expanded', 'false'),
        );
        expect(before).toHaveFocus();
        // Let the native dismissal guard expire before the next gesture.
        await new Promise(resolve => requestAnimationFrame(resolve));
        // Focus directly: WebKit on macOS skips buttons when tabbing.
        act(() => trigger.focus());
        await waitFor(() =>
          expect(trigger).toHaveAttribute('aria-expanded', 'true'),
        );
      },
    );
    it.each(['mouse', 'keyboard'])(
      'returns focus without opening on %s clear',
      async method => {
        render(
          kind === 'Select' ? (
            <Select {...common} hasClear hasEntriesOnFocus value="Apple" />
          ) : (
            <MultiSelect
              {...common}
              hasClear
              hasEntriesOnFocus
              value={['Apple']}
            />
          ),
        );
        const clear = screen.getByRole('button', {name: 'Clear Fruit'});
        if (method === 'mouse') {
          await click(clear, {delay: 100});
        } else {
          act(() => clear.focus());
          await press('{Enter}');
        }
        expect(screen.getByRole('combobox')).toHaveAttribute(
          'aria-expanded',
          'false',
        );
        expect(screen.getByRole('combobox')).toHaveFocus();
      },
    );
  });
  it('keeps focus in a second Select and restores it on Escape', async () => {
    render(
      <div style={{display: 'flex', gap: 40}}>
        <Select {...common} hasSearch value={null} />
        <Select {...common} hasSearch label="Other" value={null} />
      </div>,
    );
    const first = await clickChevron();
    const second = await clickChevron('Other');
    expect(first).toHaveAttribute('aria-expanded', 'false');
    await press('{Escape}');
    await waitFor(() => expect(second).toHaveFocus());
  });
  it('opens once when the label forwards a click', async () => {
    render(<Select {...common} hasEntriesOnFocus value={null} />);
    await click(screen.getByText('Fruit'));
    expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });
  it('keeps arrow navigation on the MultiSelect trigger after Select all', async () => {
    render(<MultiSelect {...common} hasSelectAll value={[]} />);
    const trigger = screen.getByRole('combobox');
    await click(trigger);
    await click(screen.getByRole('option', {name: 'Select all'}));
    expect(trigger).toHaveFocus();
    await press('{ArrowDown}');
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', {name: 'Banana'}).id,
    );
  });
  it('keeps the MultiSelect keyboard target after clicking an option', async () => {
    render(<MultiSelect {...common} value={[]} />);
    const input = screen.getByRole('combobox');
    await click(input);
    await click(screen.getByRole('option', {name: 'Apple'}));
    await press('{ArrowDown}');
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', {name: 'Banana'}).id,
    );
  });
});

describe.each(['Select', 'MultiSelect'])('%s highlight on open', kind => {
  const options = Array.from({length: 60}, (_, index) => `Option ${index + 1}`);

  function renderField(value: string | null, onChange = vi.fn()): void {
    const common = {label: 'Field', onChange, options};
    render(
      kind === 'Select' ? (
        <Select {...common} value={value} />
      ) : (
        <MultiSelect {...common} value={value == null ? [] : [value]} />
      ),
    );
  }

  it('does not commit while the Enter that opened the list is held', async () => {
    const onChange = vi.fn();
    renderField(null, onChange);
    const trigger = screen.getByRole('combobox', {name: 'Field'});
    act(() => trigger.focus());
    await act(async () => {
      await browserUser.keyboard('{Enter>4/}');
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(onChange).not.toHaveBeenCalled();

    await act(async () => {
      await browserUser.keyboard('{Enter}');
    });
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('scrolls the selected option into view', async () => {
    renderField('Option 50');
    const trigger = screen.getByRole('combobox', {name: 'Field'});
    await act(async () => {
      await browserUser.click(trigger);
    });
    const list = screen.getByRole('listbox').getBoundingClientRect();
    const option = screen
      .getByRole('option', {name: 'Option 50'})
      .getBoundingClientRect();
    expect(option.top).toBeGreaterThanOrEqual(list.top - 1);
    expect(option.bottom).toBeLessThanOrEqual(list.bottom + 1);
  });
});

describe('option tooltips leave the option above clickable', () => {
  const options = [
    {label: 'Apple', value: 'apple'},
    {label: 'Banana', tooltip: 'Out of season.', value: 'banana'},
  ];

  async function clickAppleFromBananaTooltip(
    getAnchor: () => Element,
  ): Promise<void> {
    await act(async () => {
      await browserUser.click(screen.getByRole('combobox', {name: 'Fruit'}));
      await browserUser.hover(getAnchor());
    });
    await waitFor(() =>
      expect(screen.getByText('Out of season.')).toBeVisible(),
    );
    // Move straight up from the tooltip's anchor to the lower part of the option
    // above; the click fails if the open tooltip covers it there.
    const apple = screen.getByRole('option', {name: 'Apple'});
    const appleRect = apple.getBoundingClientRect();
    const anchorRect = getAnchor().getBoundingClientRect();
    await act(async () => {
      await browserUser.click(apple, {
        position: {
          x: anchorRect.left + anchorRect.width / 2 - appleRect.left,
          y: appleRect.height * 0.75,
        },
        timeout: 2000,
      });
    });
  }

  it('in Select', async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Fruit"
        onChange={onChange}
        options={options}
        value={null}
      />,
    );

    await clickAppleFromBananaTooltip(() =>
      screen.getByRole('option', {name: 'Banana'}),
    );

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toBe('apple');
  });

  it('in Select, for a SelectOption labelTooltip', async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Fruit"
        onChange={onChange}
        options={options.map(({label, value}) => ({label, value}))}
        renderOption={option => (
          <SelectOption
            label={option.label}
            labelTooltip={
              option.value === 'banana' ? 'Out of season.' : undefined
            }
          />
        )}
        value={null}
      />,
    );

    await clickAppleFromBananaTooltip(() =>
      // eslint-disable-next-line testing-library/no-node-access -- the tooltip icon has no role or name
      assertNonNull(document.querySelector('[role="option"] svg')),
    );

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toBe('apple');
  });

  it('in MultiSelect', async () => {
    const onChange = vi.fn();
    render(
      <MultiSelect
        label="Fruit"
        onChange={onChange}
        options={options}
        value={[]}
      />,
    );

    await clickAppleFromBananaTooltip(() =>
      screen.getByRole('option', {name: 'Banana'}),
    );

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toEqual(['apple']);
  });
});
