import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {createRef, useState} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {badgeRecipe} from 'components/Badge/Badge.recipe';
import {
  BadgeSelect,
  type BadgeSelectProps,
} from 'components/BadgeSelect/BadgeSelect';

const options: BadgeSelectProps['options'] = [
  {value: 'todo', label: 'To do'},
  {value: 'in-progress', label: 'In progress', color: 'info'},
  {
    type: 'section',
    title: 'Closed',
    options: [{value: 'done', label: 'Done', color: 'success'}],
  },
];

const baseProps = {label: 'Task status', onChange: () => {}, options};

function getTrigger(): HTMLElement {
  return screen.getByRole('combobox', {name: 'Task status'});
}

function getBadge(): HTMLElement {
  return getTrigger().parentElement!;
}

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value(this: HTMLElement) {
      this.setAttribute('popover-open', '');
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
    configurable: true,
    value(this: HTMLElement) {
      this.removeAttribute('popover-open');
    },
  });
});

describe('BadgeSelect', () => {
  it.each([
    ['todo', 'To do', 'neutral'],
    ['in-progress', 'In progress', 'info'],
    ['done', 'Done', 'success'],
    [null, 'Set status', 'neutral'],
  ] as const)(
    'shows the label and color for value %s',
    (value, text, color) => {
      render(
        <BadgeSelect {...baseProps} placeholder="Set status" value={value} />,
      );

      expect(getTrigger()).toHaveTextContent(text);
      expect(getBadge()).toHaveClass(badgeRecipe({color}).root!);
    },
  );

  it('follows a value changed by the parent', () => {
    const {rerender} = render(<BadgeSelect {...baseProps} value="todo" />);
    rerender(<BadgeSelect {...baseProps} value="done" />);

    expect(getTrigger()).toHaveTextContent('Done');
    expect(getBadge()).toHaveClass(badgeRecipe({color: 'success'}).root!);
    expect(getBadge()).not.toHaveClass(badgeRecipe({color: 'neutral'}).root!);
  });

  it('marks the current option and lists every option as a labelled badge', async () => {
    const user = userEvent.setup();
    render(<BadgeSelect {...baseProps} value="in-progress" />);
    await user.click(getTrigger());

    expect(
      screen
        .getAllByRole('option', {hidden: true})
        .map(option => option.textContent),
    ).toEqual(['To do', 'In progress', 'Done']);
    // eslint-disable-next-line testing-library/no-node-access -- the badge root is the parent of its label
    expect(screen.getByText('Done').parentElement).toHaveClass(
      badgeRecipe({color: 'success'}).root!,
    );
    expect(
      screen.getByRole('option', {hidden: true, selected: true}),
    ).toHaveTextContent('In progress');
  });

  it('calls onChange with the value and option, leaving value to the parent', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<BadgeSelect {...baseProps} onChange={onChange} value="todo" />);
    await user.click(getTrigger());
    await user.click(screen.getByText('Done'));

    expect(onChange).toHaveBeenCalledExactlyOnceWith('done', {
      value: 'done',
      label: 'Done',
      color: 'success',
    });
    expect(getTrigger()).toHaveTextContent('To do');
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('can be changed with the keyboard', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState<string | null>('todo');
      return <BadgeSelect {...baseProps} onChange={setValue} value={value} />;
    }
    render(<Harness />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    expect(getTrigger()).toHaveTextContent('In progress');
    expect(getTrigger()).toHaveFocus();
  });

  it('dismisses on Escape without changing the value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<BadgeSelect {...baseProps} onChange={onChange} value="todo" />);
    await user.click(getTrigger());
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{ArrowDown}{Escape}');

    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
    expect(getTrigger()).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not open when disabled', async () => {
    const user = userEvent.setup();
    render(<BadgeSelect {...baseProps} isDisabled value="todo" />);
    expect(getTrigger()).toBeDisabled();
    await user.click(getBadge());
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('forwards className, style, data attributes, and ref', () => {
    const ref = createRef<HTMLButtonElement>();
    const {container} = render(
      <BadgeSelect
        {...baseProps}
        className="custom"
        data-testid="status"
        data-tracking-id="abc"
        ref={ref}
        style={{margin: 4}}
        value="todo"
      />,
    );

    // eslint-disable-next-line testing-library/no-node-access -- the field root has no role
    expect(container.firstElementChild).toHaveClass('custom');
    // eslint-disable-next-line testing-library/no-node-access -- the field root has no role
    expect(container.firstElementChild).toHaveStyle({margin: '4px'});
    expect(ref.current).toBe(screen.getByTestId('status'));
    expect(ref.current).toHaveAttribute('data-tracking-id', 'abc');
  });
});
