import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {ComponentPropsWithRef} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {DropdownMenu} from 'components/DropdownMenu';
import {DropdownMenuItem} from 'components/DropdownMenu/DropdownMenuItem';
import {Item} from 'components/Item/Item';
import {LinkProvider} from 'components/Link';

function RouterLink({
  children,
  ref,
  to,
  ...props
}: ComponentPropsWithRef<'a'> & {to?: string}): React.JSX.Element {
  return (
    <a data-to={to} ref={ref} {...props}>
      {children}
    </a>
  );
}

describe('Item', () => {
  it('renders label and description', () => {
    render(<Item description="Supporting text" label="Settings" />);

    expect(screen.getByText('Settings')).toBeInTheDocument();
    expect(screen.getByText('Supporting text')).toBeInTheDocument();
  });

  it('renders startContent, endContent, leadingContent, trailingContent', () => {
    render(
      <Item
        data-testid="item"
        endContent={<span data-testid="end">T</span>}
        label="Project"
        leadingContent={<span data-testid="leading">1.</span>}
        startContent={<span data-testid="start">M</span>}
        trailingContent={<span data-testid="trailing">X</span>}
      />,
    );

    expect(screen.getByTestId('item')).toBeInTheDocument();
    expect(screen.getByTestId('leading')).toBeInTheDocument();
    expect(screen.getByTestId('start')).toBeInTheDocument();
    expect(screen.getByTestId('end')).toBeInTheDocument();
    expect(screen.getByTestId('trailing')).toBeInTheDocument();
  });

  it('renders leadingContent before startContent', () => {
    render(
      <Item
        data-testid="item"
        label="Project"
        leadingContent={<span>1.</span>}
        startContent={<span>M</span>}
      />,
    );

    expect(screen.getByTestId('item')).toHaveTextContent(/^1\.MProject/u);
  });

  it('renders trailingContent after the interactive content', () => {
    render(
      <Item
        data-testid="item"
        endContent={<span>E</span>}
        label="Project"
        onClick={() => {}}
        startContent={<span>S</span>}
        trailingContent={<span>T</span>}
      />,
    );

    // Slots render in start -> label -> end -> trailing order. End and trailing
    // content both sit outside the interactive area, which only owns the
    // primary action's own start content and text.
    expect(screen.getByTestId('item')).toHaveTextContent(/^SProjectET$/u);
    expect(screen.getByRole('button')).toHaveTextContent(/^SProject$/u);
  });

  it('fires onClick from the invisible button', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(<Item label="Clickable" onClick={onClick} />);

    const button = screen.getByRole('button', {name: 'Clickable'});
    expect(button.tagName).toBe('BUTTON');

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['button', undefined],
    ['link', '/docs'],
  ])('keeps a disabled %s action focusable but inert', async (_kind, href) => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Item href={href} isDisabled label="Disabled" onClick={onClick} />);

    // A disabled link renders as a button, so no URL is left to open.
    const action = screen.getByRole('button', {name: 'Disabled'});
    expect(action).toHaveAttribute('aria-disabled', 'true');
    expect(action).not.toHaveAttribute('href');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    await user.tab();
    expect(action).toHaveFocus();
    await user.keyboard('{Enter} ');
    await user.click(action);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('leaves slot controls operable when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onSlotClick = vi.fn();
    render(
      <Item
        data-testid="item"
        endContent={
          <button onClick={onSlotClick} type="button">
            End
          </button>
        }
        isDisabled
        label="Row"
        leadingContent={
          <button onClick={onSlotClick} type="button">
            Leading
          </button>
        }
        onClick={onClick}
        trailingContent={
          <button onClick={onSlotClick} type="button">
            Trailing
          </button>
        }
      />,
    );

    for (const name of ['Leading', 'End', 'Trailing']) {
      await user.click(screen.getByRole('button', {name}));
      await user.keyboard('{Enter}');
    }
    expect(onSlotClick).toHaveBeenCalledTimes(6);
    expect(onClick).not.toHaveBeenCalled();
    // On the root it would also mark the slot controls as disabled.
    expect(screen.getByTestId('item')).not.toHaveAttribute('aria-disabled');
  });

  it('renders href items as anchors', () => {
    render(<Item href="/docs" label="Docs" />);

    const link = screen.getByRole('link', {name: 'Docs'});
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/docs');
  });

  it('renders a link and adds safe rel for blank targets', () => {
    render(<Item href="/docs" label="Docs" target="_blank" />);

    expect(screen.getByRole('link', {name: 'Docs'})).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
  });

  it('passes href as to for custom link components', () => {
    render(
      <LinkProvider component={RouterLink}>
        <Item href="/settings" label="Settings" />
      </LinkProvider>,
    );

    expect(screen.getByRole('link', {name: 'Settings'})).toHaveAttribute(
      'data-to',
      '/settings',
    );
  });

  it('sets selected and disabled state attributes on the root', () => {
    render(
      <Item
        data-testid="item"
        isDisabled
        isSelected
        label="Selected"
        role="option"
      />,
    );

    expect(screen.getByTestId('item')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('item')).toHaveAttribute('aria-selected', 'true');
  });

  it('does not set aria-selected without a selectable role', () => {
    render(<Item data-testid="item" isSelected label="Selected" />);

    expect(screen.getByTestId('item')).not.toHaveAttribute('aria-selected');
  });

  it('applies selected styling', () => {
    render(
      <>
        <Item data-testid="default" label="Default" />
        <Item data-testid="selected" isSelected label="Selected" />
      </>,
    );

    expect(screen.getByTestId('selected')).not.toHaveAttribute(
      'class',
      screen.getByTestId('default').getAttribute('class') ?? '',
    );
    expect(screen.getByTestId('selected')).toHaveClass('silver-bg_bg.subtle');
    expect(screen.getByTestId('selected')).not.toHaveClass(
      'silver-bg_bg.selected',
    );
  });

  it('applies highlighted styling', () => {
    render(
      <>
        <Item data-testid="default" label="Default" />
        <Item data-testid="highlighted" isHighlighted label="Highlighted" />
      </>,
    );

    expect(screen.getByTestId('highlighted')).not.toHaveAttribute(
      'class',
      screen.getByTestId('default').getAttribute('class') ?? '',
    );
  });

  it('applies start alignment styling', () => {
    render(
      <>
        <Item data-testid="center" label="Center aligned" />
        <Item align="start" data-testid="start" label="Start aligned" />
      </>,
    );

    expect(screen.getByTestId('start')).not.toHaveAttribute(
      'class',
      screen.getByTestId('center').getAttribute('class') ?? '',
    );
  });

  it('defaults to padding 2', () => {
    render(<Item data-testid="item" label="Default padding" />);

    expect(screen.getByTestId('item')).toHaveClass('silver-p_2');
  });

  it('applies custom padding', () => {
    render(<Item data-testid="item" label="No padding" padding={0} />);

    expect(screen.getByTestId('item')).toHaveClass('silver-p_0');
  });

  it('passes explicit truncation line counts to text content', () => {
    render(
      <Item
        description="A long description"
        descriptionLines={3}
        label="A long label"
        labelLines={2}
      />,
    );

    expect(screen.getByText('A long label')).toHaveStyle(
      '-webkit-line-clamp: 2',
    );
    expect(screen.getByText('A long description')).toHaveStyle(
      '-webkit-line-clamp: 3',
    );
  });

  it('auto-truncates string label and description to one line', () => {
    render(<Item description="Description" label="Label" />);

    expect(screen.getByText('Label')).not.toHaveStyle('-webkit-line-clamp: 2');
    expect(screen.getByText('Description')).not.toHaveStyle(
      '-webkit-line-clamp: 2',
    );
    expect(screen.getByText('Label')).not.toHaveStyle('-webkit-line-clamp: 3');
  });

  it('forwards aria-current to the link element', () => {
    render(<Item aria-current="page" href="/home" label="Home" />);

    expect(screen.getByRole('link', {name: 'Home'})).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('forwards aria-current to the button element', () => {
    render(<Item aria-current="page" label="Home" onClick={() => {}} />);

    expect(screen.getByRole('button', {name: 'Home'})).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('fires onClick on link clicks', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(<Item href="/home" label="Home" onClick={onClick} />);

    await user.click(screen.getByRole('link', {name: 'Home'}));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does not double-fire when the inner interactive element is clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(<Item label="Clickable" onClick={onClick} />);

    await user.click(screen.getByRole('button', {name: 'Clickable'}));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does not fire the row action when a nested native control is clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onNestedClick = vi.fn();

    render(
      <Item
        label="Row"
        onClick={onClick}
        trailingContent={
          <button onClick={onNestedClick} type="button">
            Delete
          </button>
        }
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Delete'}));
    expect(onNestedClick).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not fire the row action when a nested custom interactive element is clicked', async () => {
    // The old implementation only matched native interactive tags, so a custom
    // control like role="button" would wrongly also trigger the row action.
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onNestedClick = vi.fn();

    render(
      <Item
        label="Row"
        onClick={onClick}
        trailingContent={
          <div
            onClick={onNestedClick}
            onKeyDown={() => {}}
            role="button"
            tabIndex={0}>
            Action
          </div>
        }
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Action'}));
    expect(onNestedClick).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders endContent outside its own interactive element', () => {
    // Nesting consumer controls inside the row's button is invalid HTML and
    // makes them fire the row action, so the end content is a sibling of it.
    render(
      <Item
        data-testid="item"
        endContent={<button data-testid="end" type="button" />}
        label="Row"
        onClick={() => {}}
      />,
    );

    const control = screen.getByRole('button', {name: 'Row'});
    expect(control).not.toContainElement(screen.getByTestId('end'));
    expect(screen.getByTestId('item')).toContainElement(
      screen.getByTestId('end'),
    );
  });

  it('does not fire the row action when a control in endContent is clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onNestedClick = vi.fn();

    render(
      <Item
        endContent={
          <button onClick={onNestedClick} type="button">
            Delete
          </button>
        }
        label="Row"
        onClick={onClick}
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Delete'}));
    expect(onNestedClick).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not fire the row action when a control in startContent is clicked', async () => {
    // Start content stays inside the row's own control, so the guard has to
    // live on that control's handler too.
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onNestedChange = vi.fn();

    render(
      <Item
        label="Row"
        onClick={onClick}
        startContent={
          <input
            aria-label="Select row"
            onChange={onNestedChange}
            type="checkbox"
          />
        }
      />,
    );

    await user.click(screen.getByRole('checkbox', {name: 'Select row'}));
    expect(onNestedChange).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not fire the row action for a control that portals its surface', async () => {
    // A portaled surface leaves the DOM subtree but React still bubbles its
    // synthetic events back through the item.
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onMenuItemClick = vi.fn();

    render(
      <Item
        endContent={
          <DropdownMenu button={{label: 'Actions'}}>
            <DropdownMenuItem label="Rename" onClick={onMenuItemClick} />
          </DropdownMenu>
        }
        label="Row"
        onClick={onClick}
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Actions'}));
    expect(onClick).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('menuitem', {hidden: true, name: 'Rename'}),
    );
    expect(onMenuItemClick).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('fires the row action when non-interactive content is clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Item label="Row" leadingContent={<span>Lead</span>} onClick={onClick} />,
    );

    await user.click(screen.getByText('Lead'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('renders the requested root element with the as prop', () => {
    render(
      <>
        <Item as="li" data-testid="li-item" label="List item" />
        <Item as="span" data-testid="span-item" label="Span item" />
      </>,
    );

    expect(screen.getByTestId('li-item').tagName).toBe('LI');
    expect(screen.getByTestId('span-item').tagName).toBe('SPAN');
  });

  it('applies className and style to the root element', () => {
    render(
      <Item
        className="custom-item"
        data-testid="item"
        label="Styled"
        style={{color: 'red'}}
      />,
    );

    expect(screen.getByTestId('item')).toHaveClass('custom-item');
    expect(screen.getByTestId('item')).toHaveStyle({
      color: 'rgb(255, 0, 0)',
    });
  });

  it('uses root click handling when role is provided', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Item
        data-testid="option"
        label="Option"
        onClick={onClick}
        role="option"
      />,
    );

    expect(screen.getByRole('option', {name: 'Option'})).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Option'}),
    ).not.toBeInTheDocument();

    await user.click(screen.getByTestId('option'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('uses linkComponent for link rendering', () => {
    render(
      <Item href="/settings" label="Settings" linkComponent={RouterLink} />,
    );

    expect(screen.getByRole('link', {name: 'Settings'})).toHaveAttribute(
      'data-to',
      '/settings',
    );
  });

  it('linkComponent overrides LinkProvider', () => {
    function ProviderLink({
      children,
      ref,
      ...props
    }: ComponentPropsWithRef<'a'>): React.JSX.Element {
      return (
        <a data-provider ref={ref} {...props}>
          {children}
        </a>
      );
    }

    render(
      <LinkProvider component={ProviderLink}>
        <Item href="/settings" label="Settings" linkComponent={RouterLink} />
      </LinkProvider>,
    );

    const link = screen.getByRole('link', {name: 'Settings'});
    expect(link).toHaveAttribute('data-to');
    expect(link).not.toHaveAttribute('data-provider');
  });

  it('fills its container by default', () => {
    render(<Item data-testid="item" label="Row" />);

    expect(screen.getByTestId('item')).toHaveStyle({width: '100%'});
  });

  it("still accepts the legacy 'auto' width", () => {
    render(<Item data-testid="item" label="Row" width="auto" />);

    expect(screen.getByTestId('item')).toHaveStyle({width: 'auto'});
  });

  it('accepts an explicit width', () => {
    render(<Item data-testid="item" label="Row" width={280} />);

    expect(screen.getByTestId('item')).toHaveStyle({width: '280px'});
  });
});
