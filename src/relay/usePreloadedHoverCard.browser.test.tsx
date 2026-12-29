import {act, render, screen} from '@testing-library/react';
import {RelayEnvironmentProvider, type EntryPointProps} from 'react-relay';
import {Environment, Network, RecordSource, Store} from 'relay-runtime';
import {expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {createJSResourceReference} from 'relay/createJSResourceReference';
import {usePreloadedHoverCard} from 'relay/usePreloadedHoverCard';

type CardProps = EntryPointProps<
  Record<string, never>,
  Record<string, never>,
  {close: () => void; label: string},
  {id: string}
>;

function CardContent({extraProps, props}: CardProps): React.JSX.Element {
  return <span>{`${extraProps.id}:${props.label}`}</span>;
}

function createEntryPoint() {
  return {
    getPreloadProps: vi.fn((params: {id: string}) => ({
      extraProps: {id: params.id},
    })),
    root: createJSResourceReference('CardContent', async () => {
      await Promise.resolve();
      return {default: CardContent};
    }),
  };
}

function Fixture({
  entryPoint,
}: {
  entryPoint: ReturnType<typeof createEntryPoint>;
}): React.JSX.Element {
  const hoverCard = usePreloadedHoverCard(entryPoint, {
    entryPointParams: {id: 'alpha'},
    label: 'Test hover card',
    runtimeProps: {label: 'hover card'},
  });

  return (
    <div style={{padding: 200}}>
      <button type="button">Before</button>
      <a href="#target" {...hoverCard.triggerProps}>
        Trigger
      </a>
      {hoverCard.element}
    </div>
  );
}

it('loads and opens on the first keyboard focus without a prior hover', async () => {
  const entryPoint = createEntryPoint();
  const environment = new Environment({
    network: Network.create(() => ({data: {}})),
    store: new Store(new RecordSource()),
  });
  render(
    <RelayEnvironmentProvider environment={environment}>
      <Fixture entryPoint={entryPoint} />
    </RelayEnvironmentProvider>,
  );
  act(() => screen.getByRole('button', {name: 'Before'}).focus());
  expect(entryPoint.getPreloadProps).not.toHaveBeenCalled();

  // Not wrapped in act: the bug needs React to flush the preload's update
  // between the native focus listeners, and act would defer that flush.
  await userEvent.tab();

  const trigger = screen.getByRole('link', {name: 'Trigger'});
  expect(trigger).toHaveFocus();
  expect(trigger.matches(':focus-visible')).toBe(true);
  // Only an open popover is in the accessibility tree.
  expect(
    await screen.findByRole('dialog', {name: 'Test hover card'}),
  ).toBeVisible();
  expect(await screen.findByText('alpha:hover card')).toBeVisible();
  expect(entryPoint.getPreloadProps).toHaveBeenCalledOnce();
});
