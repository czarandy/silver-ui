import {act, render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import useAnnounceOnChange from 'internal/useAnnounceOnChange';

function Announcer({
  announceKey,
  text,
}: {
  announceKey?: number;
  text?: string;
}): React.JSX.Element {
  return <>{useAnnounceOnChange(text, announceKey)}</>;
}

// Announcements are written on the next frame.
async function waitForFrame(): Promise<void> {
  await act(
    async () =>
      new Promise<void>(resolve => {
        requestAnimationFrame(() => resolve());
      }),
  );
}

describe('useAnnounceOnChange', () => {
  it('announces changed text but not the initial text', async () => {
    const {rerender} = render(<Announcer text="1 result" />);
    await waitForFrame();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    rerender(<Announcer text="2 results" />);
    await waitForFrame();
    expect(screen.getByRole('status')).toHaveTextContent('2 results');
  });

  it('announces the same text again after it was removed', async () => {
    const {rerender} = render(<Announcer text="1 result" />);

    rerender(<Announcer />);
    await waitForFrame();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    rerender(<Announcer text="1 result" />);
    await waitForFrame();
    expect(screen.getByRole('status')).toHaveTextContent('1 result');
  });

  it('announces only when the key changes, if there is one', async () => {
    const {rerender} = render(<Announcer announceKey={0} text="0 of 10" />);

    rerender(<Announcer announceKey={0} text="0 of 20" />);
    await waitForFrame();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    rerender(<Announcer announceKey={1} text="1 of 20" />);
    await waitForFrame();
    expect(screen.getByRole('status')).toHaveTextContent('1 of 20');
  });
});
