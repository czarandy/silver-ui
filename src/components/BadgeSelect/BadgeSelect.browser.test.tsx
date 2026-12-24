import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it} from 'vitest';
import {userEvent as browserUser} from 'vitest/browser';
import {Badge} from 'components/Badge';
import {BadgeSelect} from 'components/BadgeSelect/BadgeSelect';
import {VStack} from 'components/Stack';

const LABEL = 'A very long status label, going on';
const options = [{value: 'a', label: LABEL, color: 'success'}] as const;

function getSurface(): HTMLElement {
  return screen.getByRole('combobox', {name: 'Status'}).parentElement!;
}

// jsdom has no layout engine and applies no stylesheet, so only a real browser
// shows that the trigger matches a Badge instead of an input.
describe('BadgeSelect appearance', () => {
  it.each(['sm', 'md', 'lg'] as const)(
    'matches a %s Badge and stays content-sized in a stretched layout',
    size => {
      render(
        <VStack style={{width: 600}}>
          <Badge
            color="success"
            data-testid="badge"
            label={LABEL}
            size={size}
          />
          <BadgeSelect
            label="Status"
            onChange={() => {}}
            options={options}
            size={size}
            value="a"
          />
        </VStack>,
      );

      const badge = screen.getByTestId('badge');
      const surface = getSurface();
      const trigger = screen.getByRole('combobox', {name: 'Status'});
      expect(surface.offsetHeight).toBe(badge.offsetHeight);
      expect(surface.offsetWidth).toBeLessThan(badge.offsetWidth + 40);
      const {backgroundColor, borderRadius} = getComputedStyle(badge);
      expect(getComputedStyle(surface)).toMatchObject({
        backgroundColor,
        borderRadius,
      });
      const {color, fontSize, fontWeight} = getComputedStyle(badge);
      expect(getComputedStyle(trigger)).toMatchObject({
        color,
        fontSize,
        fontWeight,
      });
      // eslint-disable-next-line testing-library/no-node-access -- the decorative chevron follows the combobox
      expect(getComputedStyle(trigger.nextElementSibling!).color).toBe(color);
    },
  );

  it('hides the chevron when read-only and dims when disabled', () => {
    const props = {label: 'Status', onChange: () => {}, options, value: 'a'};
    const {rerender} = render(<BadgeSelect {...props} isReadOnly />);
    // eslint-disable-next-line testing-library/no-node-access -- the decorative chevron is the last child of the surface
    expect(getSurface().lastElementChild).not.toBeVisible();
    expect(getComputedStyle(getSurface()).opacity).toBe('1');

    rerender(<BadgeSelect {...props} isDisabled />);
    // eslint-disable-next-line testing-library/no-node-access -- the decorative chevron is the last child of the surface
    expect(getSurface().lastElementChild).toBeVisible();
    expect(getComputedStyle(getSurface()).opacity).toBe('0.55');
  });

  it('shows a focus ring for keyboard focus but not for a mouse press', async () => {
    render(
      <BadgeSelect
        label="Status"
        onChange={() => {}}
        options={options}
        value="a"
      />,
    );
    const trigger = screen.getByRole('combobox', {name: 'Status'});

    await userEvent.tab();
    expect(trigger).toHaveFocus();
    expect(getComputedStyle(getSurface()).outlineStyle).toBe('solid');

    act(() => trigger.blur());
    await act(async () => {
      await browserUser.click(trigger);
    });
    expect(trigger).toHaveFocus();
    expect(getComputedStyle(getSurface()).outlineStyle).toBe('none');
  });

  it('truncates its label rather than overflowing a narrow container', () => {
    render(
      <div style={{width: 120}}>
        <BadgeSelect
          label="Status"
          onChange={() => {}}
          options={options}
          value="a"
        />
      </div>,
    );

    expect(getSurface().offsetWidth).toBe(120);
  });
});
