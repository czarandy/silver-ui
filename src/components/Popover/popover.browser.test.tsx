import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {useRef, type ReactNode} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Alert} from 'components/Alert/Alert';
import {Button} from 'components/Button';
import {Popover} from 'components/Popover/Popover';
import {usePopover} from 'components/Popover/usePopover';
import {Text} from 'components/Text';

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

describe('usePopover anchorRef', () => {
  it('moves one open popover between table rows', async () => {
    function Fixture() {
      const anchorRef = useRef<HTMLElement>(null);
      const popover = usePopover({
        anchorRef,
        isDismissable: false,
        label: 'Row details',
      });
      return (
        <>
          <table>
            <tbody>
              {['First', 'Second', 'Third'].map(name => (
                <tr data-testid={name} key={name} style={{height: 60}}>
                  <td>
                    <button
                      onClick={() => {
                        anchorRef.current = screen.getByTestId(name);
                        popover.show();
                      }}
                      type="button">
                      {name}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {popover.render(<div data-testid="content">Details</div>, {
            alignment: 'start',
            placement: 'below',
          })}
        </>
      );
    }

    render(<Fixture />);

    for (const name of ['First', 'Third', 'Second']) {
      fireEvent.click(screen.getByRole('button', {name}));
      const row = screen.getByTestId(name).getBoundingClientRect();
      await waitFor(() => {
        const layer = screen.getByRole('dialog').getBoundingClientRect();
        expect(layer.top).toBeCloseTo(row.bottom, 0);
        expect(layer.left).toBeCloseTo(row.left, 0);
      });
    }
  });
});

describe('Popover focus trap', () => {
  async function openPopover(content: ReactNode): Promise<void> {
    render(
      <>
        <Popover content={content} hasCloseButton={false} label="Details">
          <Button label="Open" />
        </Popover>
        <button type="button">Outside</button>
      </>,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Open'}));
    await waitFor(() => expect(document.body).not.toHaveFocus());
  }

  async function press(keys: string): Promise<void> {
    // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keys update Popover state.
    await act(async () => {
      await userEvent.keyboard(keys);
    });
  }

  const hiddenControls = (
    <>
      <input name="id" type="hidden" />
      <input aria-label="Not rendered" style={{display: 'none'}} />
      <input aria-label="Not visible" style={{visibility: 'hidden'}} />
      <div inert>
        <input aria-label="Inert" />
      </div>
      <fieldset disabled>
        <input aria-label="Disabled by fieldset" />
      </fieldset>
    </>
  );

  it('skips controls that cannot take focus at either end', async () => {
    await openPopover(
      <>
        {hiddenControls}
        <input aria-label="First" />
        <input aria-label="Last" />
        {hiddenControls}
      </>,
    );
    const first = screen.getByRole('textbox', {name: 'First'});
    const last = screen.getByRole('textbox', {name: 'Last'});

    expect(first).toHaveFocus();
    await press('{Shift>}{Tab}{/Shift}');
    expect(last).toHaveFocus();
    await press('{Tab}');
    expect(first).toHaveFocus();
  });

  it.each([
    {checked: 'One', edge: 'last'},
    {checked: 'Three', edge: 'first'},
    {checked: null, edge: 'last'},
    {checked: null, edge: 'first'},
  ])(
    'wraps around a radio group at the $edge edge with $checked checked',
    async ({checked, edge}) => {
      const field = <input aria-label="Field" key="field" />;
      const radios = ['One', 'Two', 'Three'].map(name => (
        <input
          aria-label={name}
          defaultChecked={name === checked}
          key={name}
          name="choice"
          type="radio"
        />
      ));
      await openPopover(
        edge === 'last' ? [field, ...radios] : [...radios, field],
      );
      const isLast = edge === 'last';
      const textbox = screen.getByRole('textbox', {name: 'Field'});
      const intoGroup = isLast ? '{Shift>}{Tab}{/Shift}' : '{Tab}';
      const outOfGroup = isLast ? '{Tab}' : '{Shift>}{Tab}{/Shift}';
      act(() => textbox.focus());

      // Wrapping into the group lands where the browser would.
      await press(intoGroup);
      expect(
        screen.getByRole('radio', {
          name: checked ?? (isLast ? 'Three' : 'One'),
        }),
      ).toHaveFocus();

      // Leaving it wraps from any of its radios.
      if (checked == null) {
        act(() => screen.getByRole('radio', {name: 'Two'}).focus());
      }
      await press(outOfGroup);
      expect(textbox).toHaveFocus();
    },
  );

  it('reaches a control between the radios of an unchecked group', async () => {
    await openPopover(
      <>
        <input aria-label="One" name="choice" type="radio" />
        <input aria-label="Field" />
        <input aria-label="Two" name="choice" type="radio" />
      </>,
    );
    const field = screen.getByRole('textbox', {name: 'Field'});

    act(() => screen.getByRole('radio', {name: 'One'}).focus());
    await press('{Tab}');
    expect(field).toHaveFocus();

    act(() => screen.getByRole('radio', {name: 'Two'}).focus());
    await press('{Shift>}{Tab}{/Shift}');
    expect(field).toHaveFocus();
  });
});
