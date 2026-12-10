import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Button} from 'components/Button';
import {LinkProvider} from 'components/Link';
import type {LinkComponentProps} from 'components/Link/types';
import {List} from 'components/List/List';
import {ListItem} from 'components/List/ListItem';

// Real-layout tests for the end content. jsdom has no layout, so it cannot
// show whether the end content fits beside the label or moves under it.

const LABEL = 'Progress Questionnaire for returning clients';

function renderInWidth(width: number): void {
  render(
    <div style={{width}}>
      <List>
        <ListItem
          description="Optional"
          endContent={<Button label="Continue form" variant="primary" />}
          label={LABEL}
        />
      </List>
    </div>,
  );
}

function boxOf(element: HTMLElement): DOMRect {
  return element.getBoundingClientRect();
}

describe('ListItem end content', () => {
  it('sits beside the label when the item is wide enough', () => {
    renderInWidth(900);

    const label = boxOf(screen.getByText(LABEL));
    const action = boxOf(screen.getByRole('button', {name: 'Continue form'}));
    expect(action.left).toBeGreaterThan(label.right);
    expect(action.top).toBeLessThan(label.bottom);
  });

  it('moves to its own line at the trailing edge when the item is narrow', () => {
    renderInWidth(300);

    const label = boxOf(screen.getByText(LABEL));
    const description = boxOf(screen.getByText('Optional'));
    const action = boxOf(screen.getByRole('button', {name: 'Continue form'}));
    // The label keeps the row's width instead of being squeezed beside the
    // action.
    expect(label.width).toBeGreaterThan(200);
    expect(action.top).toBeGreaterThanOrEqual(description.bottom);
    expect(action.right).toBeLessThanOrEqual(300);
  });

  it('shows as many label lines as labelLines allows', () => {
    render(
      <div style={{width: 200}}>
        <List>
          <ListItem label={LABEL} />
          <ListItem label={`${LABEL} again`} labelLines={2} />
        </List>
      </div>,
    );

    const oneLine = boxOf(screen.getByText(LABEL)).height;
    expect(boxOf(screen.getByText(`${LABEL} again`)).height).toBeGreaterThan(
      oneLine * 1.5,
    );
  });
});

function CustomLink({
  children,
  className,
  href,
}: LinkComponentProps): React.JSX.Element {
  // Include links in the tab order with WebKit's default keyboard settings.
  return (
    <a className={className} href={href} tabIndex={0}>
      {children}
    </a>
  );
}

describe('ListItem keyboard focus', () => {
  it.each([
    ['button', {onClick: () => {}}],
    ['link', {href: '/questionnaire'}],
  ] as const)(
    'moves the outline from the row %s to the end-content button',
    async (role, actionProps) => {
      render(
        <LinkProvider component={CustomLink}>
          <List>
            <ListItem
              {...actionProps}
              endContent={<Button label="Continue form" />}
              label={LABEL}
            />
          </List>
        </LinkProvider>,
      );

      const row = screen.getByRole('listitem');
      const rowAction = screen.getByRole(role, {name: LABEL});
      const endAction = screen.getByRole('button', {name: 'Continue form'});

      await userEvent.tab();
      expect(rowAction).toHaveFocus();
      expect(getComputedStyle(row).outlineStyle).toBe('solid');

      await userEvent.tab();
      expect(endAction).toHaveFocus();
      expect(getComputedStyle(endAction).outlineStyle).toBe('solid');
      expect(getComputedStyle(row).outlineStyle).toBe('none');
    },
  );
});
