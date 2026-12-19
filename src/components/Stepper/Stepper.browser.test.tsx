import {render, screen, within} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Stepper, type StepConfig} from 'components/Stepper';

// Real-layout tests: jsdom has no layout, so it cannot show whether steps fit
// inside the Stepper's container.

const LONG_TOKEN = 'https://example.com/a/very/long/unbroken/path/to/a/record';

function expectWithin(inner: HTMLElement, outer: HTMLElement): void {
  const innerBox = inner.getBoundingClientRect();
  const outerBox = outer.getBoundingClientRect();
  expect(innerBox.left).toBeGreaterThanOrEqual(outerBox.left - 0.5);
  expect(innerBox.right).toBeLessThanOrEqual(outerBox.right + 0.5);
}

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

  it('wraps long unbroken text inside the step', () => {
    render(
      <div style={{width: 300}}>
        <Stepper
          activeStep="review"
          orientation="vertical"
          steps={[
            {
              id: 'review',
              label: `Label ${LONG_TOKEN}`,
              description: `Description ${LONG_TOKEN}`,
              content: <p data-testid="content">{`Content ${LONG_TOKEN}`}</p>,
            },
          ]}
        />
      </div>,
    );

    const step = screen.getByRole('listitem');
    expect(step.scrollWidth).toBe(step.clientWidth);
    expectWithin(screen.getByText(`Label ${LONG_TOKEN}`), step);
    expectWithin(screen.getByText(`Description ${LONG_TOKEN}`), step);
    expectWithin(screen.getByTestId('content'), step);
  });
});

describe('horizontal Stepper layout', () => {
  const manySteps: StepConfig[] = [
    {id: 'requirements', label: 'Requirements gathering'},
    {id: 'design', label: 'Design specifications'},
    {id: 'implementation', label: 'Implementation details'},
    {id: 'qa', label: 'Quality assurance testing'},
    {id: 'staging', label: 'Staging deployment'},
    {id: 'production', label: 'Production release'},
  ];

  it.each([
    ['six steps in a phone-width container', manySteps, 360],
    [
      'long unbroken labels',
      [
        {id: 'one', label: LONG_TOKEN},
        {id: 'two', label: 'Two', description: LONG_TOKEN},
        {id: 'three', label: LONG_TOKEN},
      ],
      300,
    ],
  ] satisfies [string, StepConfig[], number][])(
    'stays inside its container with %s',
    (_name, steps, width) => {
      render(
        <div data-testid="container" style={{width}}>
          <Stepper activeStep={steps[0].id} steps={steps} />
        </div>,
      );

      const container = screen.getByTestId('container');
      const list = screen.getByRole('list');
      expect(list.scrollWidth).toBeLessThanOrEqual(width);
      expect(container.scrollWidth).toBeLessThanOrEqual(width);

      // Each step's indicator and text stay inside its own list item, so
      // neighbouring steps never overlap.
      for (const step of screen.getAllByRole('listitem')) {
        expectWithin(step, container);
        for (const text of within(step).getAllByText(/\S/)) {
          expectWithin(text, step);
        }
      }
    },
  );
});
