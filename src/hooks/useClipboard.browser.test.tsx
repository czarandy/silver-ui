import {render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {CopyButton} from 'components/CopyButton';
import {Dialog} from 'components/Dialog';
import {TimeInput, type PlainTime} from 'components/TimeInput';

// Every test that uses the real clipboard belongs in this file. Test files run
// in parallel and share one clipboard in WebKit, so they would overwrite each
// other's text.

// jsdom implements neither `execCommand` nor the clipboard, so the fallback is
// checked end to end here: click copy, then paste what was copied.

function mockClipboard(clipboard: Partial<Clipboard> | undefined): void {
  vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(
    clipboard as Clipboard,
  );
}

async function copyAndPaste(): Promise<string> {
  const copyButton = screen.getByRole('button', {name: 'Copy'});
  await userEvent.click(copyButton);
  await waitFor(() => expect(copyButton).toHaveAccessibleName('Copied'));

  const target = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Paste target',
  });
  await userEvent.click(target);
  await userEvent.paste();
  return target.value;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useClipboard fallback', () => {
  it('copies when the Clipboard API is missing', async () => {
    mockClipboard(undefined);
    render(
      <>
        <CopyButton value="missing API" />
        <input aria-label="Paste target" />
      </>,
    );

    expect(await copyAndPaste()).toBe('missing API');
  });

  it('copies when the Clipboard API rejects the write', async () => {
    mockClipboard({
      writeText: async () =>
        Promise.reject(new DOMException('Blocked', 'NotAllowedError')),
    });
    render(
      <>
        <CopyButton value="blocked API" />
        <input aria-label="Paste target" />
      </>,
    );

    expect(await copyAndPaste()).toBe('blocked API');
  });

  it('copies from inside a modal dialog', async () => {
    mockClipboard(undefined);
    render(
      <Dialog isOpen label="Share" onOpenChange={() => {}}>
        <CopyButton value="inside a modal" />
        <input aria-label="Paste target" />
      </Dialog>,
    );

    expect(await copyAndPaste()).toBe('inside a modal');
  });
});

// Native time inputs ignore pasted text.
it('pastes a time into TimeInput', async () => {
  function Fixture(): React.JSX.Element {
    const [value, setValue] = useState<PlainTime | null>(null);
    return (
      <>
        <input aria-label="Source" defaultValue="2:30 PM" />
        <TimeInput label="Start" onChange={setValue} value={value} />
      </>
    );
  }
  render(<Fixture />);
  await userEvent.tripleClick(screen.getByLabelText('Source'));
  await userEvent.copy();
  const input = screen.getByLabelText('Start');
  input.focus();
  await userEvent.paste();
  await waitFor(() => expect(input).toHaveValue('14:30'));
});
