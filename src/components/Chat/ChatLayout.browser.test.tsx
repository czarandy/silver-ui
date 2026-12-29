import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {useRef, useState, type RefObject} from 'react';
import {describe, expect, it} from 'vitest';
import {ChatLayout} from 'components/Chat/ChatLayout';
import {ChatMessageList} from 'components/Chat/ChatMessageList';
import {useChatStreamScroll} from 'components/Chat/useChatStreamScroll';

function AncestorScrollChat(): React.JSX.Element {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [messageCount, setMessageCount] = useState(60);
  return (
    <>
      <button
        onClick={() => setMessageCount(count => count + 10)}
        type="button">
        Add messages
      </button>
      <div
        data-testid="scroller"
        ref={scrollRef}
        style={{height: 300, overflow: 'auto'}}>
        <ChatLayout composer={<div>Composer</div>} scrollRef={scrollRef}>
          <ChatMessageList>
            {Array.from({length: messageCount}, (_, index) => (
              <p key={index}>Message {index}</p>
            ))}
          </ChatMessageList>
        </ChatLayout>
      </div>
    </>
  );
}

describe('ChatLayout with a scrollRef on an ancestor', () => {
  it('follows new messages until the user scrolls up', async () => {
    render(<AncestorScrollChat />);
    const scroller = screen.getByTestId('scroller');
    const addMessages = () =>
      fireEvent.click(screen.getByRole('button', {name: 'Add messages'}));
    const getDistanceFromBottom = () =>
      scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;

    await waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(0));
    expect(getDistanceFromBottom()).toBeLessThan(2);
    addMessages();
    await waitFor(() => expect(getDistanceFromBottom()).toBeLessThan(2));

    fireEvent.wheel(scroller, {deltaY: -200});
    scroller.scrollTop = 100;
    const scrollHeight = scroller.scrollHeight;
    addMessages();
    // Following happens in a ResizeObserver callback, so give it time to run.
    await act(
      async () => new Promise<void>(resolve => void setTimeout(resolve, 200)),
    );
    expect(scroller.scrollHeight).toBeGreaterThan(scrollHeight);
    expect(scroller.scrollTop).toBe(100);
  });
});

it('starts at the bottom when useChatStreamScroll gets an ancestor ref', async () => {
  function Messages({
    scrollRef,
  }: {
    scrollRef: RefObject<HTMLDivElement | null>;
  }): React.JSX.Element {
    useChatStreamScroll({scrollRef});
    return <div style={{height: 1000}}>Messages</div>;
  }
  function Fixture(): React.JSX.Element {
    const scrollRef = useRef<HTMLDivElement>(null);
    return (
      <div
        data-testid="scroller"
        ref={scrollRef}
        style={{height: 300, overflow: 'auto'}}>
        <Messages scrollRef={scrollRef} />
      </div>
    );
  }
  render(<Fixture />);

  await waitFor(() =>
    expect(screen.getByTestId('scroller').scrollTop).toBe(700),
  );
});
