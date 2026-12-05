import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Alert} from 'components/Alert/Alert';
import {Button} from 'components/Button';

// Real-layout tests for the end area. jsdom has no layout, so it cannot show
// whether the end area fits beside the text or moves under it.

function renderInWidth(width: number): void {
  render(
    <div style={{width}}>
      <Alert
        description="Contact Harbor Therapy."
        endContent={
          <>
            <Button label="Call (415) 555-0100" variant="secondary" />
            <Button label="Email the practice" variant="secondary" />
          </>
        }
        isDismissable
        status="info"
        title="Need to reschedule?"
      />
    </div>,
  );
}

function boxOf(element: HTMLElement): DOMRect {
  return element.getBoundingClientRect();
}

describe('Alert end area', () => {
  it('sits beside the text when the alert is wide enough', () => {
    renderInWidth(900);

    const title = boxOf(screen.getByText('Need to reschedule?'));
    const call = boxOf(screen.getByRole('button', {name: /Call/}));
    const dismiss = boxOf(screen.getByRole('button', {name: 'Dismiss'}));
    expect(call.left).toBeGreaterThan(title.right);
    expect(call.top).toBeLessThan(title.bottom);
    expect(dismiss.left).toBeGreaterThan(call.right);
  });

  it('moves under the text, aligned with the title, when the alert is narrow', () => {
    renderInWidth(320);

    const title = boxOf(screen.getByText('Need to reschedule?'));
    const description = boxOf(screen.getByText('Contact Harbor Therapy.'));
    const call = boxOf(screen.getByRole('button', {name: /Call/}));
    const email = boxOf(
      screen.getByRole('button', {name: 'Email the practice'}),
    );
    // The text keeps its width instead of collapsing to a sliver.
    expect(description.width).toBeGreaterThan(150);
    expect(call.top).toBeGreaterThanOrEqual(description.bottom);
    expect(call.left).toBeCloseTo(title.left, 0);
    // Actions that do not fit one line wrap within the alert.
    expect(email.right).toBeLessThanOrEqual(320);
  });
});

describe('Alert without a title', () => {
  it('lines the icon up with the description as it does with a title', () => {
    render(
      <>
        <Alert
          data-testid="titled"
          description="Details"
          status="warning"
          title="Card declined"
        />
        <Alert
          data-testid="untitled"
          description="The card was declined."
          status="warning"
        />
      </>,
    );

    const offset = (testId: string, text: string): number => {
      const root = screen.getByTestId(testId);
      // eslint-disable-next-line testing-library/no-node-access -- the status icon is aria-hidden, so it has no queryable role
      const icon = root.querySelector('svg')?.getBoundingClientRect();
      if (icon === undefined) {
        throw new Error('No status icon');
      }
      const line = boxOf(screen.getByText(text));
      return icon.top + icon.height / 2 - line.top;
    };
    // The icon centers on the first line of text either way, within a pixel
    // of the line-height difference between label and supporting text.
    expect(
      Math.abs(
        offset('untitled', 'The card was declined.') -
          offset('titled', 'Card declined'),
      ),
    ).toBeLessThanOrEqual(1);
    // Only a title is emphasized.
    expect(
      getComputedStyle(screen.getByText('The card was declined.')).fontWeight,
    ).toBe('400');
    expect(
      Number(getComputedStyle(screen.getByText('Card declined')).fontWeight),
    ).toBeGreaterThanOrEqual(600);
  });

  it('centers a lone description against the end area', () => {
    render(
      <div style={{width: 900}}>
        <Alert
          description="The card was declined."
          endContent={<Button label="Update card" variant="secondary" />}
          status="warning"
        />
      </div>,
    );

    const text = boxOf(screen.getByText('The card was declined.'));
    const button = boxOf(screen.getByRole('button', {name: 'Update card'}));
    expect(text.top + text.height / 2).toBeCloseTo(
      button.top + button.height / 2,
      0,
    );
  });
});
