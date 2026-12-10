import {act, render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Alert} from 'components/Alert/Alert';
import {Button} from 'components/Button';
import {Layout, LayoutHeader} from 'components/Layout';
import {Popover} from 'components/Popover/Popover';
import {Text} from 'components/Text';

describe('Popover accessible name', () => {
  it.each([
    {hasCloseButton: true, label: undefined},
    {hasCloseButton: false, label: ''},
  ])(
    'uses the layout heading with hasCloseButton=$hasCloseButton',
    async props => {
      render(
        <Popover
          {...props}
          content={
            <Layout
              header={<LayoutHeader title="Project details" />}
              height="auto"
            />
          }>
          <Button label="Open project details" />
        </Popover>,
      );

      const trigger = screen.getByRole('button', {
        name: 'Open project details',
      });
      // eslint-disable-next-line testing-library/no-unnecessary-act -- Vitest browser events do not wrap React updates in act
      await act(async () => {
        await userEvent.click(trigger);
      });

      const dialog = await screen.findByRole('dialog', {
        name: 'Project details',
      });
      const heading = screen.getByRole('heading', {name: 'Project details'});
      expect(dialog).toHaveAttribute('aria-labelledby', heading.id);
      expect(screen.queryAllByRole('button', {name: /^close$/i})).toHaveLength(
        Number(props.hasCloseButton),
      );
    },
  );

  it('updates the title reference when the heading mounts or unmounts', async () => {
    const {rerender} = render(<Popover content={<p>Activity</p>} isOpen />, {
      reactStrictMode: true,
    });
    const dialog = await screen.findByRole('dialog');
    expect(dialog).not.toHaveAttribute('aria-labelledby');

    rerender(
      <Popover content={<LayoutHeader title="Project details" />} isOpen />,
    );
    expect(dialog).toHaveAccessibleName('Project details');

    rerender(<Popover content={<p>Activity</p>} isOpen />);
    expect(dialog).not.toHaveAttribute('aria-labelledby');
    expect(dialog).toHaveAccessibleName('');
  });

  it('keeps an explicit label ahead of the heading', async () => {
    render(
      <Popover
        content={<LayoutHeader title="Project details" />}
        isOpen
        label="Project activity"
      />,
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Project activity',
    });
    expect(dialog).not.toHaveAttribute('aria-labelledby');
  });

  it('does not use the layout heading to label a menu', async () => {
    render(
      <Popover
        content={<LayoutHeader title="Project details" />}
        isOpen
        label="Project actions"
        role="menu"
      />,
    );

    const menu = await screen.findByRole('menu', {name: 'Project actions'});
    expect(menu).not.toHaveAttribute('aria-labelledby');
  });
});

describe('Popover inheritance reset', () => {
  it('does not inherit Alert text or button colors', () => {
    render(
      <>
        <div>
          <Text>Theme text</Text>
          <Button label="Theme primary action" variant="primary" />
        </div>

        <Alert
          endContent={
            <Popover
              content={
                <>
                  <Text>Popover text</Text>
                  <Button label="Popover primary action" variant="primary" />
                </>
              }
              isOpen
              label="Actions">
              <Button label="Open actions" />
            </Popover>
          }
          status="error"
          title="Something went wrong"
        />
      </>,
    );

    const themeText = screen.getByText('Theme text');
    const popoverText = screen.getByText('Popover text');

    const themeButton = screen.getByRole('button', {
      name: 'Theme primary action',
    });
    const popoverButton = screen.getByRole('button', {
      name: 'Popover primary action',
    });

    expect(getComputedStyle(popoverText).color).toBe(
      getComputedStyle(themeText).color,
    );

    expect(getComputedStyle(popoverButton).backgroundColor).toBe(
      getComputedStyle(themeButton).backgroundColor,
    );
  });
});
