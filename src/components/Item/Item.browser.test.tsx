import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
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
