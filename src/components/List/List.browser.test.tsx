import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Card} from 'components/Card';
import {List, type ListEdgeCompensation} from 'components/List/List';
import {ListItem} from 'components/List/ListItem';
import type {SpacingToken} from 'internal/spacingTokens';

// Real-layout tests for edge compensation. jsdom has no layout, so it cannot
// show where the list's items land relative to the content around them.

// Item's default inline padding (spacing.2).
const ITEM_INSET = 8;

function renderInCard(
  padding: SpacingToken,
  edgeCompensation?: ListEdgeCompensation,
): void {
  render(
    <div style={{width: 400}}>
      <Card data-testid="card" padding={padding}>
        <p data-testid="heading" style={{margin: 0}}>
          Heading
        </p>
        <List data-testid="list" edgeCompensation={edgeCompensation}>
          <ListItem data-testid="First" label="First" />
          <ListItem data-testid="Second" isSelected label="Second" />
        </List>
      </Card>
    </div>,
  );
}

function boxOf(element: HTMLElement): DOMRect {
  return element.getBoundingClientRect();
}

// The card's padding box: the area inside its border.
function cardInner(): {left: number; right: number} {
  const card = screen.getByTestId('card');
  const box = boxOf(card);
  return {
    left: box.left + card.clientLeft,
    right: box.left + card.clientLeft + card.clientWidth,
  };
}

function itemOf(label: string): HTMLElement {
  return screen.getByTestId(label);
}

describe('List edgeCompensation', () => {
  it('lines item text up with the heading in a padded Card', () => {
    renderInCard(4, 'inline');

    const heading = boxOf(screen.getByTestId('heading'));
    expect(boxOf(screen.getByText('First')).left).toBeCloseTo(heading.left);
    expect(boxOf(screen.getByText('Second')).left).toBeCloseTo(heading.left);
  });

  it('keeps the full item background, extended into the card padding', () => {
    renderInCard(4, 'inline');

    const heading = boxOf(screen.getByTestId('heading'));
    const selected = boxOf(itemOf('Second'));
    expect(selected.left).toBeCloseTo(heading.left - ITEM_INSET);
    expect(selected.right).toBeCloseTo(heading.right + ITEM_INSET);
  });

  it('cancels only the card padding when it is smaller than the inset', () => {
    renderInCard(1, 'inline');

    const inner = cardInner();
    const item = boxOf(itemOf('Second'));
    // The item reaches the card's padding edge on both sides and no further.
    expect(item.left).toBeCloseTo(inner.left);
    expect(item.right).toBeCloseTo(inner.right);
  });

  it('stays in place in a Card without padding', () => {
    renderInCard(0, 'inline');

    const inner = cardInner();
    const item = boxOf(itemOf('Second'));
    expect(item.left).toBeCloseTo(inner.left);
    expect(item.right).toBeCloseTo(inner.right);
  });

  it('lines item text up with the heading outside a Card', () => {
    render(
      <div data-testid="container" style={{padding: 24, width: 400}}>
        <p data-testid="heading" style={{margin: 0}}>
          Heading
        </p>
        <List edgeCompensation="inline">
          <ListItem data-testid="First" label="First" />
        </List>
      </div>,
    );

    const container = boxOf(screen.getByTestId('container'));
    const heading = boxOf(screen.getByTestId('heading'));
    expect(boxOf(screen.getByText('First')).left).toBeCloseTo(heading.left);
    // The item takes the full inset of the container's padding on both sides.
    const item = boxOf(itemOf('First'));
    expect(item.left).toBeCloseTo(container.left + 24 - ITEM_INSET);
    expect(item.right).toBeCloseTo(container.right - 24 + ITEM_INSET);
  });

  it('leaves the item inset in place by default', () => {
    renderInCard(4);

    const heading = boxOf(screen.getByTestId('heading'));
    expect(boxOf(screen.getByText('First')).left).toBeCloseTo(
      heading.left + ITEM_INSET,
    );
    expect(boxOf(itemOf('Second')).left).toBeCloseTo(heading.left);
  });

  it('keeps the header aligned with the item text', () => {
    render(
      <div style={{width: 400}}>
        <Card padding={4}>
          <List edgeCompensation="inline" header="Settings">
            <ListItem label="First" />
          </List>
        </Card>
      </div>,
    );

    expect(boxOf(screen.getByText('First')).left).toBeCloseTo(
      boxOf(screen.getByText('Settings')).left,
    );
  });
});
