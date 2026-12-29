import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Home} from 'lucide-react';
import {beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AppShell} from 'components/AppShell/AppShell';
import {appShellRecipe} from 'components/AppShell/AppShell.recipe';
import {layoutRegionRecipe} from 'components/Layout/Layout.recipe';
import {SideNav, SideNavItem, SideNavSection} from 'components/SideNav';
import {TopNav, TopNavHeading, TopNavItem} from 'components/TopNav';

function createMatchMedia(matches: boolean) {
  return vi.fn().mockImplementation((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

/**
 * Stubs matchMedia with a viewport that can cross the breakpoint.
 */
function stubViewport(isInitiallyMobile: boolean): {
  setIsMobile: (isMobile: boolean) => void;
} {
  let isMobile = isInitiallyMobile;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (media: string) => ({
    addEventListener: (_type: string, listener: () => void) =>
      listeners.add(listener),
    get matches() {
      return isMobile;
    },
    media,
    removeEventListener: (_type: string, listener: () => void) =>
      listeners.delete(listener),
  }));
  return {
    setIsMobile: nextIsMobile => {
      isMobile = nextIsMobile;
      act(() => {
        for (const listener of listeners) {
          listener();
        }
      });
    },
  };
}

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
});

beforeEach(() => {
  vi.stubGlobal('matchMedia', createMatchMedia(false));
});

const sideNav = (
  <SideNav>
    <SideNavSection title="Main">
      <SideNavItem href="/home" icon={Home} label="Home" />
    </SideNavSection>
  </SideNav>
);

const topNav = (
  <TopNav heading={<TopNavHeading heading="Silver" />} label="Main navigation">
    <TopNavItem href="/docs" label="Docs" />
  </TopNav>
);

describe('AppShell', () => {
  it('renders children in a main landmark with a skip link', () => {
    render(
      <AppShell>
        <div>Content</div>
      </AppShell>,
    );

    expect(screen.getByRole('main')).toHaveTextContent('Content');
    const mainId = screen.getByRole('main').id;
    expect(mainId).not.toBe('');
    expect(screen.getByTestId('skip-to-content')).toHaveAttribute(
      'href',
      `#${mainId}`,
    );
  });

  it('renders top nav, side nav, and banner slots', () => {
    render(
      <AppShell banner={<div>Banner</div>} sideNav={sideNav} topNav={topNav}>
        <div>Content</div>
      </AppShell>,
    );

    expect(screen.getByText('Banner')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', {name: 'Main navigation'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', {name: 'Side navigation'}),
    ).toBeInTheDocument();
  });

  it('renders banner before top nav in the DOM', () => {
    render(
      <AppShell banner={<div data-testid="banner">Banner</div>} topNav={topNav}>
        <div>Content</div>
      </AppShell>,
    );

    const banner = screen.getByTestId('banner');
    const nav = screen.getByRole('navigation', {name: 'Main navigation'});
    expect(
      banner.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows mobile navigation affordances below the breakpoint', () => {
    vi.stubGlobal('matchMedia', createMatchMedia(true));

    render(
      <AppShell sideNav={sideNav}>
        <div>Content</div>
      </AppShell>,
    );

    expect(
      screen.getByRole('button', {name: 'Open navigation'}),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', {hidden: true})).toBeInTheDocument();
  });

  it('applies the height variant class', () => {
    render(
      <AppShell data-testid="shell" height="auto">
        <div>Content</div>
      </AppShell>,
    );

    expect(screen.getByTestId('shell')).toHaveClass(
      appShellRecipe({height: 'auto'}).root ?? '',
    );
  });

  it('applies the variant class', () => {
    render(
      <AppShell data-testid="shell" variant="section">
        <div>Content</div>
      </AppShell>,
    );

    expect(screen.getByTestId('shell')).toHaveClass(
      appShellRecipe({variant: 'section'}).root ?? '',
    );
  });

  it('applies variant="section" with dividers', () => {
    render(
      <AppShell
        data-testid="shell"
        sideNav={sideNav}
        topNav={topNav}
        variant="section">
        <div>Content</div>
      </AppShell>,
    );

    expect(screen.getByTestId('shell')).toHaveClass(
      appShellRecipe({variant: 'section'}).root ?? '',
    );
  });

  it('applies a top nav bottom border for variant="section"', () => {
    render(
      <AppShell topNav={topNav} variant="section">
        <div>Content</div>
      </AppShell>,
    );

    const nav = screen.getByRole('navigation', {name: 'Main navigation'});
    // eslint-disable-next-line testing-library/no-node-access -- verifying the shell-owned wrapper around the header slot gets the divider class
    expect(nav.closest('header')?.parentElement).toHaveClass(
      appShellRecipe({headerDivider: true}).header ?? '',
    );
  });

  it('does not show mobile nav when isMobileNavDisabled is true', () => {
    vi.stubGlobal('matchMedia', createMatchMedia(true));

    render(
      <AppShell isMobileNavDisabled sideNav={sideNav}>
        <div>Content</div>
      </AppShell>,
    );

    expect(
      screen.queryByRole('button', {name: 'Open navigation'}),
    ).not.toBeInTheDocument();
  });

  it('applies className, style, and data-testid', () => {
    render(
      <AppShell
        className="custom-shell"
        data-testid="shell"
        style={{color: 'red'}}>
        <div>Content</div>
      </AppShell>,
    );

    const shell = screen.getByTestId('shell');
    expect(shell).toHaveClass('custom-shell');
    expect(shell).toHaveStyle({color: 'rgb(255, 0, 0)'});
  });

  it('forwards ref to the root element', () => {
    const ref = vi.fn<(element: HTMLDivElement | null) => void>();

    render(
      <AppShell ref={ref}>
        <div>Content</div>
      </AppShell>,
    );

    expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement));
  });

  it('hides inline side nav below the breakpoint', () => {
    vi.stubGlobal('matchMedia', createMatchMedia(true));

    render(
      <AppShell sideNav={sideNav} topNav={topNav}>
        <div>Content</div>
      </AppShell>,
    );

    expect(
      screen.queryByRole('navigation', {name: 'Side navigation'}),
    ).not.toBeInTheDocument();
  });

  it('shows inline side nav above the breakpoint', () => {
    vi.stubGlobal('matchMedia', createMatchMedia(false));

    render(
      <AppShell sideNav={sideNav} topNav={topNav}>
        <div>Content</div>
      </AppShell>,
    );

    expect(
      screen.getByRole('navigation', {name: 'Side navigation'}),
    ).toBeInTheDocument();
  });

  it('opens the drawer when the toggle is clicked', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('matchMedia', createMatchMedia(true));

    render(
      <AppShell sideNav={sideNav}>
        <div>Content</div>
      </AppShell>,
    );

    await user.click(screen.getByRole('button', {name: 'Open navigation'}));

    const dialog = screen.getByRole('dialog', {hidden: true});
    expect(dialog).toHaveAttribute('open');
  });

  it('closes the drawer when the close button is clicked', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('matchMedia', createMatchMedia(true));

    render(
      <AppShell sideNav={sideNav}>
        <div>Content</div>
      </AppShell>,
    );

    await user.click(screen.getByRole('button', {name: 'Open navigation'}));
    const dialog = screen.getByRole('dialog', {hidden: true});
    expect(dialog).toHaveAttribute('open');

    await user.click(screen.getByRole('button', {name: 'Close navigation'}));
    expect(dialog).not.toHaveAttribute('open');
  });

  it('renders drawer content with both topNav and sideNav below the breakpoint', () => {
    vi.stubGlobal('matchMedia', createMatchMedia(true));

    render(
      <AppShell sideNav={sideNav} topNav={topNav}>
        <div>Content</div>
      </AppShell>,
    );

    expect(screen.getByRole('dialog', {hidden: true})).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', {name: 'Main navigation'}),
    ).toBeInTheDocument();
  });

  it('does not generate mobile nav when mobileBreakpoint is none', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query !== '(max-width: 0px)',
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );

    render(
      <AppShell mobileBreakpoint="none" sideNav={sideNav}>
        <div>Content</div>
      </AppShell>,
    );

    expect(
      screen.queryByRole('button', {name: 'Open navigation'}),
    ).not.toBeInTheDocument();
  });

  it('still renders side nav inline when isMobileNavDisabled and below breakpoint', () => {
    vi.stubGlobal('matchMedia', createMatchMedia(true));

    render(
      <AppShell isMobileNavDisabled sideNav={sideNav} topNav={topNav}>
        <div>Content</div>
      </AppShell>,
    );

    expect(
      screen.queryByRole('button', {name: 'Open navigation'}),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Content');
  });

  it('applies contentPadding to the main content area', () => {
    render(
      <AppShell contentPadding={6}>
        <div>Content</div>
      </AppShell>,
    );

    expect(screen.getByRole('main')).toHaveClass(
      layoutRegionRecipe({padding: 6}),
    );
  });

  it('keeps the main padding under a top nav without dividers', () => {
    render(
      <AppShell contentPadding={6} topNav={topNav}>
        <div>Content</div>
      </AppShell>,
    );

    // The default variant has no dividers, which collapses a LayoutContent's
    // padding against an adjacent header. Main is its own surface, so its
    // padding is an inset from its own edge and must survive.
    const main = screen.getByRole('main');
    expect(main).not.toHaveClass('silver-pbs_0');
    expect(main).not.toHaveClass('silver-pbe_0');
  });

  it.each([
    {name: 'with items', nav: topNav},
    {
      name: 'with only a heading',
      nav: (
        <TopNav
          heading={<TopNavHeading heading="Silver" />}
          label="Main navigation"
        />
      ),
    },
  ])(
    'keeps the side nav in the drawer after shrinking to mobile, top nav $name',
    async ({nav}) => {
      const {setIsMobile} = stubViewport(false);
      render(
        <AppShell sideNav={sideNav} topNav={nav}>
          Content
        </AppShell>,
      );

      setIsMobile(true);
      await userEvent.click(screen.getByRole('button', {name: /navigation/i}));

      expect(
        within(screen.getByRole('dialog')).getByRole('link', {name: 'Home'}),
      ).toBeInTheDocument();
    },
  );

  it('keeps the elevated content after growing from mobile to desktop', () => {
    const {setIsMobile} = stubViewport(false);
    render(
      <AppShell sideNav={sideNav} topNav={topNav}>
        Content
      </AppShell>,
    );
    const desktopClassName = screen.getByRole('main').className;

    setIsMobile(true);
    expect(screen.getByRole('main')).not.toHaveClass(desktopClassName, {
      exact: true,
    });
    setIsMobile(false);
    expect(screen.getByRole('main')).toHaveClass(desktopClassName, {
      exact: true,
    });
  });

  it('follows the side nav being added and removed on mobile', async () => {
    stubViewport(true);
    const example = (hasSideNav: boolean) => (
      <AppShell
        sideNav={hasSideNav ? sideNav : undefined}
        topNav={
          <TopNav
            heading={<TopNavHeading heading="Silver" />}
            label="Main navigation"
          />
        }>
        Content
      </AppShell>
    );
    const {rerender} = render(example(false));
    expect(
      screen.queryByRole('button', {name: /navigation/i}),
    ).not.toBeInTheDocument();

    rerender(example(true));
    await userEvent.click(screen.getByRole('button', {name: /navigation/i}));
    expect(
      within(screen.getByRole('dialog')).getByRole('link', {name: 'Home'}),
    ).toBeInTheDocument();

    rerender(example(false));
    expect(
      screen.queryByRole('button', {name: /navigation/i}),
    ).not.toBeInTheDocument();
  });
});
