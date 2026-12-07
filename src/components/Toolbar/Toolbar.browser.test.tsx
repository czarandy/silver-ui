import {act, render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Button} from 'components/Button';
import {Toolbar} from 'components/Toolbar';

describe('Toolbar center slot', () => {
  it.each(['horizontal', 'vertical'] as const)(
    'allows room for the %s toolbar focus ring without removing the clip',
    async orientation => {
      render(
        <Toolbar
          centerContent={
            <span style={{display: 'inline-flex', position: 'relative'}}>
              <Button label="Center action" />
              {/* A painted box is hit-testable, unlike the outline itself. */}
              <span
                aria-hidden="true"
                data-testid="overflow-probe"
                style={{
                  bottom: '100%',
                  height: 12,
                  left: '50%',
                  position: 'absolute',
                  width: 1,
                }}
              />
            </span>
          }
          label="Actions"
          orientation={orientation}
          style={{margin: 20}}
        />,
      );

      // eslint-disable-next-line testing-library/no-unnecessary-act -- Native Tab updates Toolbar state.
      await act(async () => {
        await userEvent.tab();
      });
      const button = screen.getByRole('button', {name: 'Center action'});
      expect(button).toHaveFocus();
      expect(button.matches(':focus-visible')).toBe(true);
      const style = getComputedStyle(button);
      const outlineExtent =
        Number.parseFloat(style.outlineWidth) +
        Number.parseFloat(style.outlineOffset);
      expect(outlineExtent).toBeGreaterThan(0);

      const probe = screen.getByTestId('overflow-probe');
      const {bottom, left, width} = probe.getBoundingClientRect();
      const x = left + width / 2;
      expect(document.elementFromPoint(x, bottom - outlineExtent + 0.5)).toBe(
        probe,
      );
      expect(document.elementFromPoint(x, bottom - 11)).not.toBe(probe);
    },
  );
});
