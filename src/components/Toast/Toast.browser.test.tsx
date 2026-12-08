import {act, render, screen} from '@testing-library/react';
import {useEffect} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {Button} from 'components/Button';
import {Toast} from 'components/Toast/Toast';
import {ToastViewport} from 'components/Toast/ToastViewport';
import type {ShowToastFn, ToastOptions} from 'components/Toast/types';
import {useToast} from 'components/Toast/useToast';

// Chromium fires `focusout` on a focused element as it is removed, while it is
// still in the document (jsdom fires nothing). React drops events dispatched
// during its commit, so the toast must still see the removal as focus lost
// from the toast rather than as the user moving focus away.

function renderToast(endContent?: React.ReactNode) {
  return (
    <Toast
      autoHideDuration={5000}
      body="Upload failed"
      endContent={endContent}
      isAutoHide={false}
      onDismiss={vi.fn()}
      type="info"
    />
  );
}

describe('Toast focus', () => {
  it('moves focus to the dismiss button when the focused control is removed', () => {
    const {rerender} = render(renderToast(<Button label="Retry" />));
    act(() => screen.getByRole('button', {name: 'Retry'}).focus());

    rerender(renderToast());

    expect(
      screen.getByRole('button', {name: 'Dismiss notification'}),
    ).toHaveFocus();
  });

  it('leaves focus alone when the user had already left the toast', () => {
    const {rerender} = render(renderToast(<Button label="Retry" />));
    const retry = screen.getByRole('button', {name: 'Retry'});
    act(() => retry.focus());
    act(() => retry.blur());

    rerender(renderToast());

    expect(document.body).toHaveFocus();
  });

  it('keeps focus in a toast whose update by uniqueID drops the focused control', () => {
    let toast: ShowToastFn | null = null;
    function Capture(): null {
      const show = useToast();
      useEffect(() => {
        toast = show;
      }, [show]);
      return null;
    }
    render(
      <ToastViewport isTopLayer={false}>
        <Capture />
      </ToastViewport>,
    );
    const show = (options: ToastOptions): void => {
      act(() => {
        toast!(options);
      });
    };

    show({
      body: 'Upload failed',
      endContent: <Button label="Retry" />,
      isAutoHide: false,
      uniqueID: 'upload',
    });
    act(() => screen.getByRole('button', {name: 'Retry'}).focus());

    show({body: 'Uploaded', isAutoHide: false, uniqueID: 'upload'});

    expect(screen.getByText('Uploaded')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Dismiss notification'}),
    ).toHaveFocus();
  });
});
