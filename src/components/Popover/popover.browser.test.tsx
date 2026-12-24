import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {useRef} from 'react';
import {describe, expect, it} from 'vitest';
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
