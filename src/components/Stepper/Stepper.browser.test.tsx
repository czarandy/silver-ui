import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Stepper} from 'components/Stepper';

describe('vertical Stepper layout', () => {
  it.each(['ltr', 'rtl'])(
    'keeps wide content scrollable inside the step (%s)',
    direction => {
      render(
        <div dir={direction} style={{width: 300}}>
          <Stepper
            activeStep="review"
            orientation="vertical"
            steps={[
              {
                id: 'review',
                label: 'Review',
                content: (
                  <div data-testid="scroller" style={{overflowX: 'auto'}}>
                    <div style={{width: 600}}>Review details</div>
                  </div>
                ),
              },
            ]}
          />
        </div>,
      );

      const step = screen.getByRole('listitem');
      const scroller = screen.getByTestId('scroller');
      const stepBounds = step.getBoundingClientRect();
      const scrollerBounds = scroller.getBoundingClientRect();

      expect(step.scrollWidth).toBe(step.clientWidth);
      expect(scrollerBounds.left).toBeGreaterThanOrEqual(stepBounds.left);
      expect(scrollerBounds.right).toBeLessThanOrEqual(stepBounds.right);
      expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);

      scroller.scrollLeft = direction === 'rtl' ? -100 : 100;
      expect(Math.abs(scroller.scrollLeft)).toBe(100);
    },
  );
});
