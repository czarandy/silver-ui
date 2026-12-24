import {fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {ComponentPropsWithRef, MouseEvent} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {AppShellMobileContext} from 'components/AppShell/AppShellMobileContext';
import {SideNavItem} from 'components/SideNav/SideNavItem';
import {TopNavRenderContext} from 'components/TopNav/TopNavContext';
import {TopNavItem} from 'components/TopNav/TopNavItem';

function NewTabLink({
  children,
  ref,
  ...props
}: ComponentPropsWithRef<'a'>): React.JSX.Element {
  return (
    <a {...props} ref={ref} rel="noopener" target="_blank">
      {children}
    </a>
  );
}

function renderInDrawer(item: React.JSX.Element) {
  const closeMobileNav = vi.fn();
  render(
    <AppShellMobileContext
      value={{
        closeMobileNav,
        hasAutoToggle: true,
        isMobile: true,
        isMobileNavEnabled: true,
        isMobileNavOpen: true,
        openMobileNav: vi.fn(),
        toggleMobileNav: vi.fn(),
      }}>
      <TopNavRenderContext value="drawer">{item}</TopNavRenderContext>
    </AppShellMobileContext>,
  );
  return {closeMobileNav, link: screen.getByRole('link', {name: /Home/})};
}

describe.each([
  ['SideNavItem', SideNavItem],
  ['TopNavItem', TopNavItem],
])('%s in the mobile drawer', (_, NavItem) => {
  it('closes the drawer on a plain click', async () => {
    const user = userEvent.setup();
    const {closeMobileNav, link} = renderInDrawer(
      <NavItem href="#home" label="Home" />,
    );
    await user.click(link);
    expect(closeMobileNav).toHaveBeenCalledOnce();
  });

  it('closes the drawer on keyboard activation', async () => {
    const user = userEvent.setup();
    const {closeMobileNav} = renderInDrawer(
      <NavItem href="#home" label="Home" />,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(closeMobileNav).toHaveBeenCalledOnce();
  });

  it.each(['metaKey', 'ctrlKey', 'shiftKey', 'altKey'])(
    'calls onClick but keeps the drawer open on a %s click',
    modifier => {
      const onClick = vi.fn();
      const {closeMobileNav, link} = renderInDrawer(
        <NavItem href="#home" label="Home" onClick={onClick} />,
      );
      fireEvent.click(link, {[modifier]: true});
      expect(onClick).toHaveBeenCalledOnce();
      expect(closeMobileNav).not.toHaveBeenCalled();
    },
  );

  it('keeps the drawer open when onClick cancels the click', () => {
    const {closeMobileNav, link} = renderInDrawer(
      <NavItem
        href="#home"
        label="Home"
        onClick={(event: MouseEvent) => event.preventDefault()}
      />,
    );
    fireEvent.click(link);
    expect(closeMobileNav).not.toHaveBeenCalled();
  });

  it('keeps the drawer open when the link opens in a new tab', () => {
    const {closeMobileNav, link} = renderInDrawer(
      <NavItem as={NewTabLink} href="#home" label="Home" />,
    );
    fireEvent.click(link);
    expect(closeMobileNav).not.toHaveBeenCalled();
  });
});

describe('SideNavItem row in the mobile drawer', () => {
  it('keeps the drawer open on a click outside the link', () => {
    const {closeMobileNav} = renderInDrawer(
      <SideNavItem endContent={<span>New</span>} href="#home" label="Home" />,
    );
    fireEvent.click(screen.getByText('New'));
    expect(closeMobileNav).not.toHaveBeenCalled();
  });
});
