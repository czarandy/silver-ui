import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Button} from 'components/Button';
import {List} from 'components/List/List';
import {ListItem} from 'components/List/ListItem';
import {firstLineCenter, verticalCenter} from 'internal/testHelpers';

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

describe('ListItem keyboard focus', () => {
  it.each([
    ['button', {onClick: () => {}}],
    ['link', {href: '/questionnaire'}],
  ] as const)(
    'moves the outline from the row %s to the end-content button',
    async (role, actionProps) => {
      render(
        <List>
          <ListItem
            {...actionProps}
            endContent={<Button label="Continue form" />}
            label={LABEL}
          />
        </List>,
      );

      const row = screen.getByRole('listitem');
      const rowAction = screen.getByRole(role, {name: LABEL});
      const endAction = screen.getByRole('button', {name: 'Continue form'});

      await userEvent.tab();
      expect(rowAction).toHaveFocus();
      expect(getComputedStyle(rowAction).outlineStyle).toBe('none');
      expect(getComputedStyle(row).outlineStyle).toBe('solid');

      await userEvent.tab();
      expect(endAction).toHaveFocus();
      expect(getComputedStyle(endAction).outlineStyle).toBe('solid');
      expect(getComputedStyle(row).outlineStyle).toBe('none');
    },
  );
});

describe('ListItem align="first-line"', () => {
  it.each(['none', 'disc', 'decimal'] as const)(
    'levels slots with the first line of a wrapping label in a %s list',
    listStyle => {
      render(
        <div style={{width: 300}}>
          <List listStyle={listStyle}>
            <ListItem
              align="first-line"
              endContent={
                <span data-testid="end" style={{width: 8, height: 8}} />
              }
              label={LABEL}
              labelLines={0}
              startContent={
                <span data-testid="start" style={{width: 8, height: 8}} />
              }
            />
          </List>
        </div>,
      );

      const label = screen.getByText(LABEL);
      expect(boxOf(label).height).toBeGreaterThan(40);
      const line = firstLineCenter(label);
      for (const name of ['start', 'end']) {
        const center = verticalCenter(screen.getByTestId(name));
        expect(Math.abs(center - line)).toBeLessThanOrEqual(1);
      }
    },
  );
});
