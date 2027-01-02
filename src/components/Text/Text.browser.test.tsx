import {act, fireEvent, render, screen} from '@testing-library/react';
import type {RefCallback} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {Heading} from 'components/Text/Heading';
import {Text} from 'components/Text/Text';

const firstText =
  'First long text that exceeds the available width and is truncated.';
const secondText =
  'Updated long text that also exceeds the same fixed width without resizing.';

async function flushMeasurements(): Promise<void> {
  // Truncation publishes React state from the browser's animation frame.
  await act(async () => {
    await new Promise<void>(resolve => {
      requestAnimationFrame(() => resolve());
    });
  });
}

describe('Text multiline truncation', () => {
  it('ignores a visible subscript extending below the heading line box', async () => {
    render(
      <Heading level={1} maxLines={2}>
        H<sub>2</sub>O
      </Heading>,
    );
    await flushMeasurements();
    expect(
      screen.queryByRole('tooltip', {hidden: true}),
    ).not.toBeInTheDocument();
  });

  it('does not add a tooltip for two fitting lines with a tight line height', async () => {
    render(
      <Text maxLines={2} style={{width: 300, fontSize: 20, lineHeight: 1}}>
        First line
        <br />
        Second line
      </Text>,
    );

    await flushMeasurements();
    expect(
      screen.queryByRole('tooltip', {hidden: true}),
    ).not.toBeInTheDocument();
  });

  it('does not add a tooltip for padded fitting lines inside a scaled container', async () => {
    render(
      <div style={{scale: '0.5'}}>
        <Text
          maxLines={2}
          style={{fontSize: 20, lineHeight: 1, paddingBottom: 40}}>
          One
          <br />
          Two
        </Text>
      </div>,
    );

    await flushMeasurements();
    expect(
      screen.queryByRole('tooltip', {hidden: true}),
    ).not.toBeInTheDocument();
  });

  it('adds a tooltip for a clamped third line inside a scaled container', async () => {
    render(
      <div style={{scale: '0.5'}}>
        <Text
          maxLines={2}
          style={{fontSize: 20, lineHeight: 1, paddingBottom: 40}}>
          One
          <br />
          Two
          <br />
          Three
        </Text>
      </div>,
    );

    await flushMeasurements();
    expect(screen.getByRole('tooltip', {hidden: true})).toBeInTheDocument();
  });

  it('does not add a tooltip when inline padding extends beyond the line box', async () => {
    render(
      <Text maxLines={2} style={{width: 300}}>
        First line
        <br />
        <span style={{paddingBlock: 24}}>Second line</span>
      </Text>,
    );

    await flushMeasurements();
    expect(
      screen.queryByRole('tooltip', {hidden: true}),
    ).not.toBeInTheDocument();
  });

  it('adds a tooltip when a third line is clamped', async () => {
    render(
      <Text maxLines={2} style={{width: 300, fontSize: 20, lineHeight: 1}}>
        First line
        <br />
        <span style={{paddingBlock: 24}}>Second line</span>
        <br />
        Third line
      </Text>,
    );

    await flushMeasurements();
    await expect
      .poll(() => screen.queryByRole('tooltip', {hidden: true})?.textContent)
      .toBe('First lineSecond lineThird line');
  });

  it('detects a max-height on a heading without changing its styles', async () => {
    render(
      <Heading
        level={2}
        maxLines={3}
        style={{maxHeight: 40, fontSize: 20, lineHeight: 1}}>
        First
        <br />
        Second
        <br />
        Third
      </Heading>,
    );
    const heading = screen.getByRole('heading');
    const changed = vi.fn();
    const observer = new MutationObserver(changed);
    observer.observe(heading, {attributes: true, attributeFilter: ['style']});
    try {
      await flushMeasurements();
      await expect
        .poll(() => screen.queryByRole('tooltip', {hidden: true})?.textContent)
        .toBe('FirstSecondThird');
      expect(changed).not.toHaveBeenCalled();
    } finally {
      observer.disconnect();
    }
  });
  it('detects overflow in a fixed flex allocation', async () => {
    render(
      <div style={{display: 'flex', flexDirection: 'column', height: 40}}>
        <Text maxLines={5} style={{flex: 1, fontSize: 20, lineHeight: 1}}>
          First
          <br />
          Second
          <br />
          Third
        </Text>
      </div>,
    );
    await flushMeasurements();
    await expect
      .poll(() => screen.queryByRole('tooltip', {hidden: true})?.textContent)
      .toBe('FirstSecondThird');
  });
  it('detects a partially clipped final line', async () => {
    render(
      <Text maxLines={3} style={{maxHeight: 48, fontSize: 20, lineHeight: 1}}>
        First
        <br />
        Second
        <br />
        Third
      </Text>,
    );
    await flushMeasurements();
    await expect
      .poll(() => screen.queryByRole('tooltip', {hidden: true})?.textContent)
      .toBe('FirstSecondThird');
  });
  it('detects hidden lines when the element height is constrained', async () => {
    render(
      <Text
        data-testid="fixed-height-text"
        maxLines={2}
        style={{width: 300, height: 40, fontSize: 20, lineHeight: 1}}>
        First line
        <br />
        Second line
        <br />
        Third line
      </Text>,
    );

    await flushMeasurements();
    await expect
      .poll(() => screen.queryByRole('tooltip', {hidden: true})?.textContent)
      .toBe('First lineSecond lineThird line');
    const element = screen.getByTestId('fixed-height-text');
    expect(element).toHaveStyle({height: '40px'});
    expect(element.style.getPropertyValue('-webkit-line-clamp')).toBe('2');
  });
});

describe.each(['Text', 'Heading'] as const)(
  '%s truncation with stable refs',
  kind => {
    const clampedExample = (off: boolean, lastLine: string) => {
      const truncateTooltip = off ? false : undefined;
      const lines = (
        <>
          One
          <br />
          Two
          <br />
          {lastLine}
        </>
      );
      return kind === 'Text' ? (
        <Text maxLines={2} truncateTooltip={truncateTooltip}>
          {lines}
        </Text>
      ) : (
        <Heading level={2} maxLines={2} truncateTooltip={truncateTooltip}>
          {lines}
        </Heading>
      );
    };

    it('does no measurement work while the tooltip is disabled', () => {
      const measure = vi.spyOn(Range.prototype, 'getClientRects');
      const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
      const requestFrame = vi.spyOn(window, 'requestAnimationFrame');
      try {
        const {rerender} = render(clampedExample(true, 'Three'));
        rerender(clampedExample(true, 'Four'));
        expect(observe).not.toHaveBeenCalled();
        expect(requestFrame).not.toHaveBeenCalled();
        expect(measure).not.toHaveBeenCalled();

        rerender(clampedExample(false, 'Four'));
        expect(observe).toHaveBeenCalledOnce();
        expect(requestFrame).toHaveBeenCalledOnce();
      } finally {
        measure.mockRestore();
        observe.mockRestore();
        requestFrame.mockRestore();
      }
    });

    it('drops the old measurement when the tooltip is disabled', async () => {
      const {rerender} = render(clampedExample(false, 'Three'));
      await flushMeasurements();
      expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(
        'OneTwoThree',
      );

      rerender(clampedExample(true, 'Four'));
      rerender(clampedExample(false, 'Four'));
      expect(
        screen.queryByRole('tooltip', {hidden: true}),
      ).not.toBeInTheDocument();
      await flushMeasurements();
      expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(
        'OneTwoFour',
      );
    });

    it('does not reattach refs when toggling the tooltip', async () => {
      const cleanup = vi.fn();
      const ref = vi.fn<RefCallback<HTMLElement>>(() => cleanup);
      const example = (off: boolean) =>
        kind === 'Text' ? (
          <Text
            maxLines={2}
            ref={ref}
            truncateTooltip={off ? false : undefined}>
            Label
          </Text>
        ) : (
          <Heading
            level={2}
            maxLines={2}
            ref={ref}
            truncateTooltip={off ? false : undefined}>
            Label
          </Heading>
        );
      const {rerender} = render(example(false));
      rerender(example(true));
      rerender(example(false));
      await flushMeasurements();
      expect(ref).toHaveBeenCalledOnce();
      expect(cleanup).not.toHaveBeenCalled();
    });
    it('keeps the tooltip and its description when the element changes', async () => {
      const example = (isChanged: boolean) => (
        <div style={{width: 160}}>
          <span id="hint">Hint</span>
          {kind === 'Text' ? (
            <Text
              aria-describedby="hint"
              as={isChanged ? 'p' : 'span'}
              data-testid="truncated"
              maxLines={1}>
              {firstText}
            </Text>
          ) : (
            <Heading
              aria-describedby="hint"
              data-testid="truncated"
              level={isChanged ? 3 : 2}
              maxLines={1}>
              {firstText}
            </Heading>
          )}
        </div>
      );
      const {rerender} = render(example(false));
      const original = screen.getByTestId('truncated');
      rerender(example(true));
      const element = screen.getByTestId('truncated');
      expect(element).not.toBe(original);

      await flushMeasurements();
      await expect
        .poll(() => screen.queryByRole('tooltip', {hidden: true}))
        .not.toBeNull();
      const tooltip = screen.getByRole('tooltip', {hidden: true});
      expect(element).toHaveAttribute('aria-describedby', `hint ${tooltip.id}`);

      fireEvent.mouseEnter(element);
      await expect.poll(() => tooltip.matches(':popover-open')).toBe(true);
    });

    it('keeps the tooltip description when aria-describedby changes', () => {
      const example = (describedBy: string) =>
        kind === 'Text' ? (
          <Text
            aria-describedby={describedBy}
            data-testid="truncated"
            maxLines={1}>
            Label
          </Text>
        ) : (
          <Heading
            aria-describedby={describedBy}
            data-testid="truncated"
            level={2}
            maxLines={1}>
            Label
          </Heading>
        );
      const {rerender} = render(example('first'));
      const element = screen.getByTestId('truncated');
      const tooltipID = element.getAttribute('aria-describedby')?.split(' ')[1];
      expect(tooltipID).toBeTruthy();

      rerender(example('second'));
      expect(element).toHaveAttribute(
        'aria-describedby',
        `second ${tooltipID}`,
      );
    });

    it('updates tooltip content and overflow without reattaching the consumer ref', async () => {
      const cleanup = vi.fn();
      const ref = vi.fn<RefCallback<HTMLElement>>(() => cleanup);
      function Example({children}: {children: string}): React.JSX.Element {
        return (
          <div style={{width: 160}}>
            {kind === 'Text' ? (
              <Text maxLines={1} ref={ref}>
                {children}
              </Text>
            ) : (
              <Heading level={3} maxLines={1} ref={ref}>
                {children}
              </Heading>
            )}
          </div>
        );
      }
      const {rerender, unmount} = render(<Example>{firstText}</Example>);
      const element = screen.getByText(firstText);
      const firstBox = element.getBoundingClientRect();

      await flushMeasurements();
      await expect
        .poll(() => screen.queryByRole('tooltip', {hidden: true})?.textContent)
        .toBe(firstText);
      expect(ref).toHaveBeenCalledExactlyOnceWith(element);
      rerender(<Example>{secondText}</Example>);
      await flushMeasurements();
      await expect
        .poll(() => screen.queryByRole('tooltip', {hidden: true})?.textContent)
        .toBe(secondText);
      expect(element.getBoundingClientRect().width).toBe(firstBox.width);
      expect(element.getBoundingClientRect().height).toBe(firstBox.height);
      expect(ref).toHaveBeenCalledExactlyOnceWith(element);
      expect(cleanup).not.toHaveBeenCalled();

      rerender(<Example>Short</Example>);
      await flushMeasurements();
      await expect
        .poll(() => screen.queryByRole('tooltip', {hidden: true}))
        .toBeNull();
      expect(screen.getByText('Short')).toBe(element);
      expect(ref).toHaveBeenCalledExactlyOnceWith(element);
      unmount();
      expect(cleanup).toHaveBeenCalledOnce();
      expect(ref).toHaveBeenCalledOnce();
    });
  },
);
