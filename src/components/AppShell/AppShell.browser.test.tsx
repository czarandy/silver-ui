import {render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {AppShell} from 'components/AppShell/AppShell';

const getHeaderHeight = () =>
  screen
    .getByTestId('shell')
    .style.getPropertyValue('--appshell-header-height');

describe('AppShell header height', () => {
  it('follows the header and height mode after the first render', async () => {
    const renderShell = (
      banner?: React.ReactNode,
      height: 'auto' | 'fill' = 'auto',
    ) => (
      <AppShell
        banner={banner}
        data-testid="shell"
        height={height}
        sideNav={<nav>Side nav</nav>}>
        Content
      </AppShell>
    );
    const {rerender} = render(renderShell());
    expect(getHeaderHeight()).toBe('');

    rerender(renderShell(<div style={{height: 40}}>Banner</div>));
    await waitFor(() =>
      expect(Number.parseFloat(getHeaderHeight())).toBeGreaterThanOrEqual(40),
    );

    rerender(renderShell(<div style={{height: 40}}>Banner</div>, 'fill'));
    expect(getHeaderHeight()).toBe('');
    rerender(renderShell(<div style={{height: 40}}>Banner</div>));
    await waitFor(() => expect(getHeaderHeight()).not.toBe(''));

    rerender(renderShell());
    expect(getHeaderHeight()).toBe('');
  });
});
