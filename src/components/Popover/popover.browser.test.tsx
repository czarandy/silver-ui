import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Alert} from 'components/Alert/Alert';
import {Button} from 'components/Button';
import {Popover} from 'components/Popover/Popover';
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
