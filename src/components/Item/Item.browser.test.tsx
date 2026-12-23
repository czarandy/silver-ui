import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Button} from 'components/Button';
import {Item} from 'components/Item/Item';
import type {LinkComponentProps} from 'components/Link/types';

// jsdom does not evaluate `:has()` or `:focus-visible`, so it cannot show
// which element draws the focus ring.

describe('Item keyboard focus', () => {
  it('recognizes wrapped links without class forwarding and leaves sibling controls alone', async () => {
    render(
      <Item
        data-testid="item"
        href="/go"
        label="Open"
        leadingContent={<Button label="Pin" />}
        linkComponent={({children, href}: LinkComponentProps) => (
          <span>
            <a href={href}>{children}</a>
          </span>
        )}
      />,
    );
    const row = screen.getByTestId('item');
    await userEvent.tab();
    expect(screen.getByRole('button', {name: 'Pin'})).toHaveFocus();
    expect(getComputedStyle(row).outlineStyle).toBe('none');
    await userEvent.tab();
    const link = screen.getByRole('link');
    expect(link).toHaveFocus();
    expect(getComputedStyle(link).outlineStyle).toBe('none');
    expect(getComputedStyle(row).outlineStyle).toBe('solid');
  });

  it('leaves the focus indicator on controls inside composite rows', async () => {
    render(
      <Item
        endContent={<Button label="Edit" />}
        label="Row"
        onClick={() => {}}
        role="row"
      />,
    );
    await userEvent.tab();
    const edit = screen.getByRole('button', {name: 'Edit'});
    expect(edit).toHaveFocus();
    expect(getComputedStyle(edit).outlineStyle).toBe('solid');
    expect(getComputedStyle(screen.getByRole('row')).outlineStyle).toBe('none');
  });

  it('only outlines the closest Item when a slot contains a nested action', async () => {
    render(
      <Item
        data-testid="outer"
        endContent={<Item data-testid="inner" href="/inner" label="Inner" />}
        label="Outer"
        onClick={() => {}}
      />,
    );
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole('link')).toHaveFocus();
    expect(getComputedStyle(screen.getByTestId('inner')).outlineStyle).toBe(
      'solid',
    );
    expect(getComputedStyle(screen.getByTestId('outer')).outlineStyle).toBe(
      'none',
    );
  });
});

// jsdom does not resolve inherited pointer-events, compounded opacity, or
// hover styles.

function effectiveOpacity(element: HTMLElement): number {
  let opacity = 1;
  for (
    let current: HTMLElement | null = element;
    current != null;
    current = current.parentElement
  ) {
    opacity *= Number(getComputedStyle(current).opacity);
  }
  return opacity;
}

describe('disabled Item', () => {
  it.each([
    ['interactive', 'end'],
    ['interactive', 'inline'],
    ['static', 'end'],
    ['static', 'inline'],
  ] as const)(
    'dims only its own content on an %s row with %s end content',
    (kind, endContentPosition) => {
      render(
        <Item
          description="Description"
          endContent={<span>End</span>}
          endContentPosition={endContentPosition}
          isDisabled
          label="Label"
          onClick={kind === 'interactive' ? () => {} : undefined}
          startContent={<span>Start</span>}
        />,
      );
      for (const text of ['Label', 'Description', 'Start']) {
        expect(effectiveOpacity(screen.getByText(text))).toBe(0.5);
      }
      expect(effectiveOpacity(screen.getByText('End'))).toBe(1);
    },
  );

  it('accepts mouse clicks on slot controls without a row hover state', async () => {
    const onClick = vi.fn();
    const onEdit = vi.fn();
    render(
      <Item
        data-testid="item"
        endContent={<Button label="Edit" onClick={onEdit} />}
        isDisabled
        label="Row"
        onClick={onClick}
      />,
    );
    const row = screen.getByTestId('item');
    const background = getComputedStyle(row).backgroundColor;

    await userEvent.click(screen.getByRole('button', {name: 'Edit'}));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
    expect(row.matches(':hover')).toBe(true);
    // The hover color would transition in, so check that none has started.
    expect(row.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(row).backgroundColor).toBe(background);
    expect(getComputedStyle(row).cursor).toBe('not-allowed');
  });

  it('outlines the row when its disabled action has keyboard focus', async () => {
    render(
      <Item data-testid="item" href="/go" isDisabled label="Unavailable" />,
    );
    await userEvent.tab();
    expect(screen.getByRole('button', {name: 'Unavailable'})).toHaveFocus();
    expect(getComputedStyle(screen.getByTestId('item')).outlineStyle).toBe(
      'solid',
    );
  });
});
