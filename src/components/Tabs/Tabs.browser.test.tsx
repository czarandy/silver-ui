import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Home} from 'lucide-react';
import {describe, expect, it} from 'vitest';
import {userEvent as browserUserEvent} from 'vitest/browser';
import {Card} from 'components/Card';
import {Tab} from 'components/Tabs/Tab';
import {TabMenu} from 'components/Tabs/TabMenu';
import {Tabs, type TabsProps} from 'components/Tabs/Tabs';
import type {SpacingToken} from 'internal/spacingTokens';

// Real-layout tests for tabs wider than their container. jsdom has no layout,
// so it cannot show whether the row overflows, scrolls, or clips.

function renderInWidth(width: number): void {
  render(
    <div data-testid="container" style={{width, overflow: 'visible'}}>
      <Tabs hasDivider onChange={() => {}} value="upcoming">
        <Tab label="Upcoming (12)" value="upcoming" />
        <Tab label="Past" value="past" />
        <Tab label="Canceled" value="canceled" />
        <TabMenu
          label="More"
          options={[{label: 'Archived', value: 'archived'}]}
        />
      </Tabs>
    </div>,
  );
}

describe('Tabs wider than their container', () => {
  it('scroll inside the tab row instead of overflowing it', () => {
    renderInWidth(200);

    const tablist = screen.getByRole('tablist');
    const container = screen.getByTestId('container');
    expect(tablist.scrollWidth).toBeGreaterThan(tablist.clientWidth);
    expect(tablist.getBoundingClientRect().right).toBeLessThanOrEqual(
      container.getBoundingClientRect().right,
    );
    // Only sideways: the underline and divider fit without a vertical scroll.
    expect(tablist.scrollHeight).toBe(tablist.clientHeight);
  });

  it('keep the selected underline inside the row, where it is not clipped', () => {
    renderInWidth(200);

    const tablist = screen.getByRole('tablist').getBoundingClientRect();
    const selected = screen
      .getByRole('tab', {name: 'Upcoming (12)'})
      .getBoundingClientRect();
    expect(selected.bottom).toBeCloseTo(tablist.bottom, 0);
  });

  it('take the same space without a divider, the underline hanging below', () => {
    render(
      <div>
        <Tabs onChange={() => {}} value="past">
          <Tab label="Past" value="past" />
        </Tabs>
        <p>Next</p>
      </div>,
    );

    const tab = screen.getByRole('tab', {name: 'Past'}).getBoundingClientRect();
    const next = screen.getByText('Next').getBoundingClientRect();
    // As before the row could scroll: the underline overlaps what follows.
    expect(next.top - tab.top).toBeCloseTo(tab.height - 2, 0);
  });

  it('open a tab menu above the scrolling row rather than clipped by it', async () => {
    renderInWidth(200);

    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', {name: /More/}));
    const item = await screen.findByRole('menuitemradio', {name: 'Archived'});
    const box = item.getBoundingClientRect();
    expect(
      document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      ),
    ).toSatisfy(element => item.contains(element as Node));
  });
});

describe('Tabs edgeCompensation', () => {
  // Each tab's inline padding (spacing.3).
  const TAB_INSET = 12;

  function boxOf(element: HTMLElement): DOMRect {
    return element.getBoundingClientRect();
  }

  // The visible label text itself. The tab also renders a hidden bold copy
  // that reserves the width of the selected style.
  function labelOf(name: string): DOMRect {
    const range = document.createRange();
    range.selectNodeContents(screen.getAllByText(name)[0]);
    return range.getBoundingClientRect();
  }

  function renderTabs(
    props: Partial<TabsProps>,
    {padding, width = 400}: {padding?: SpacingToken; width?: number} = {},
  ): void {
    const content = (
      <>
        <p data-testid="heading" style={{margin: 0}}>
          Heading
        </p>
        <Tabs onChange={() => {}} value="overview" {...props}>
          <Tab label="Overview" value="overview" />
          <Tab label="Activity" value="activity" />
          <Tab label="Settings" value="settings" />
        </Tabs>
      </>
    );
    render(
      <div style={{width}}>
        {padding == null ? (
          <div style={{padding: 24}}>{content}</div>
        ) : (
          <Card data-testid="card" padding={padding}>
            {content}
          </Card>
        )}
      </div>,
    );
  }

  it.each([{padding: 4}, {padding: undefined}] as const)(
    'lines the first label up with the heading (Card padding: $padding)',
    ({padding}) => {
      renderTabs({edgeCompensation: 'inline'}, {padding});

      const heading = boxOf(screen.getByTestId('heading'));
      expect(labelOf('Overview').left).toBeCloseTo(heading.left);
      // The strip, with its hover fills and divider, extends on both sides.
      const strip = boxOf(screen.getByRole('tablist'));
      expect(strip.left).toBeCloseTo(heading.left - TAB_INSET);
      expect(strip.right).toBeCloseTo(heading.right + TAB_INSET);
    },
  );

  it('keeps the first label lined up while another tab is selected', () => {
    renderTabs({edgeCompensation: 'inline', value: 'activity'}, {padding: 4});

    expect(labelOf('Overview').left).toBeCloseTo(
      boxOf(screen.getByTestId('heading')).left,
    );
  });

  it('reaches out by the same amount at the end edge with layout="fill"', () => {
    renderTabs({edgeCompensation: 'inline', layout: 'fill'}, {padding: 4});

    const heading = boxOf(screen.getByTestId('heading'));
    expect(boxOf(screen.getByRole('tab', {name: 'Overview'})).left).toBeCloseTo(
      heading.left - TAB_INSET,
    );
    expect(
      boxOf(screen.getByRole('tab', {name: 'Settings'})).right,
    ).toBeCloseTo(heading.right + TAB_INSET);
  });

  it('keeps unselected labels centered in their tabs with layout="fill"', () => {
    renderTabs({edgeCompensation: 'inline', layout: 'fill'}, {padding: 4});

    const tab = boxOf(screen.getByRole('tab', {name: 'Settings'}));
    const label = labelOf('Settings');
    expect((label.left + label.right) / 2).toBeCloseTo(
      (tab.left + tab.right) / 2,
    );
  });

  it.each([0, 1] as const)(
    'stops at the edge of a Card with padding %s',
    padding => {
      renderTabs({edgeCompensation: 'inline', layout: 'fill'}, {padding});

      const card = screen.getByTestId('card');
      const inner = boxOf(card).left + card.clientLeft;
      const strip = boxOf(screen.getByRole('tablist'));
      expect(strip.left).toBeCloseTo(inner);
      expect(strip.right).toBeCloseTo(inner + card.clientWidth);
    },
  );

  it('lines up the first and selected last labels when the strip overflows', () => {
    renderTabs(
      {edgeCompensation: 'inline', value: 'settings'},
      {padding: 4, width: 200},
    );

    const heading = boxOf(screen.getByTestId('heading'));
    const strip = screen.getByRole('tablist');
    expect(strip.scrollWidth).toBeGreaterThan(strip.clientWidth);
    expect(labelOf('Overview').left).toBeCloseTo(heading.left);

    strip.scrollLeft = strip.scrollWidth;
    expect(labelOf('Settings').right).toBeCloseTo(heading.right, 0);
  });

  it('leaves the tab inset in place by default', () => {
    renderTabs({}, {padding: 4});

    const heading = boxOf(screen.getByTestId('heading'));
    expect(boxOf(screen.getByRole('tablist')).left).toBeCloseTo(heading.left);
    expect(labelOf('Overview').left).toBeCloseTo(heading.left + TAB_INSET);
  });
});

describe('Tab icon press target', () => {
  // A click can swap or remove the icon, which would leave document listeners
  // with a target that is no longer in the page (#1148).
  it('targets the tab when its icon is pressed', async () => {
    let target: EventTarget | null = null;
    document.addEventListener(
      'click',
      event => {
        target = event.target;
      },
      {once: true},
    );
    render(
      <Tabs onChange={() => {}} value="home">
        <Tab icon={Home} label="Home" value="home" />
      </Tabs>,
    );

    // The icon starts after the tab's 12px of inline padding.
    const tab = screen.getByRole('tab', {name: 'Home'});
    await browserUserEvent.click(tab, {
      position: {x: 20, y: tab.clientHeight / 2},
    });

    expect(target).toBe(tab);
  });
});
