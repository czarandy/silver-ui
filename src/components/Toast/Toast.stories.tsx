import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState} from 'react';
import {Button} from 'components/Button';
import {Dialog} from 'components/Dialog/Dialog';
import {Layout, LayoutContent, LayoutFooter} from 'components/Layout';
import {HStack} from 'components/Stack';
import {Text} from 'components/Text';
import {Toast} from 'components/Toast/Toast';
import {ToastViewport} from 'components/Toast/ToastViewport';
import type {ToastPosition, ToastType} from 'components/Toast/types';
import {useToast} from 'components/Toast/useToast';

const meta: Meta<typeof Toast> = {
  title: 'Components/Toast',
  component: Toast,
  args: {
    autoHideDuration: 5000,
    body: 'Saved successfully',
    isAutoHide: false,
    type: 'info',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

function HookStory(): React.JSX.Element {
  const toast = useToast();

  return (
    <HStack gap={2}>
      <Button
        label="Info"
        onClick={() => toast({body: 'Saved successfully'})}
      />
      <Button
        label="Success"
        onClick={() => toast({body: 'Changes published', type: 'success'})}
      />
      <Button
        label="Warning"
        onClick={() => toast({body: 'Storage almost full', type: 'warning'})}
      />
      <Button
        label="Error"
        onClick={() => toast({body: 'Unable to save', type: 'error'})}
        variant="destructive"
      />
    </HStack>
  );
}

function AutoDismissStory(): React.JSX.Element {
  const toast = useToast();
  return (
    <Button
      label="Show auto-dismiss toast"
      onClick={() =>
        toast({
          body: 'This will disappear in 3 seconds',
          autoHideDuration: 3000,
        })
      }
    />
  );
}

function WithEndContentStory(): React.JSX.Element {
  const toast = useToast();
  return (
    <Button
      label="Show with action"
      onClick={() =>
        toast({
          body: 'Item deleted',
          endContent: <Button label="Undo" size="sm" variant="onSolid" />,
        })
      }
    />
  );
}

function useActionToast(): (body: string) => void {
  const toast = useToast();
  return (body: string) => {
    toast({
      body,
      endContent: (
        <Button
          label="Undo"
          onClick={() => toast({body: 'Undo clicked', type: 'success'})}
          size="sm"
          variant="onSolid"
        />
      ),
      isAutoHide: false,
    });
  };
}

function ToastDemoDialog({
  depth,
  isOpen,
  onOpenChange,
}: {
  depth: number;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}): React.JSX.Element {
  const toast = useToast();
  const showActionToast = useActionToast();
  const [isNestedOpen, setIsNestedOpen] = useState(false);
  const name = depth === 1 ? 'dialog' : 'nested dialog';
  return (
    <Dialog
      isOpen={isOpen}
      label={depth === 1 ? 'Edit item' : 'Confirm'}
      onOpenChange={onOpenChange}
      width={depth === 1 ? 560 : 440}>
      <Layout
        content={
          <LayoutContent>
            <Text as="p" color="secondary">
              Toasts render inside the topmost open modal, so they stay above it
              and their actions stay clickable. Toasts shown earlier move with
              them without restarting their timers.
            </Text>
            <HStack gap={2} wrap="wrap">
              <Button
                label="Show toast"
                onClick={() => toast({body: `Shown from the ${name}`})}
              />
              <Button
                label="Show toast with action"
                onClick={() => showActionToast(`Deleted from the ${name}`)}
              />
              {depth === 1 ? (
                <Button
                  label="Open nested dialog"
                  onClick={() => setIsNestedOpen(true)}
                />
              ) : null}
            </HStack>
            {depth === 1 ? (
              <ToastDemoDialog
                depth={2}
                isOpen={isNestedOpen}
                onOpenChange={setIsNestedOpen}
              />
            ) : null}
          </LayoutContent>
        }
        footer={
          <LayoutFooter
            primaryButton={
              <Button label="Close" onClick={() => onOpenChange(false)} />
            }
          />
        }
      />
    </Dialog>
  );
}

function OverDialogStory(): React.JSX.Element {
  const toast = useToast();
  const showActionToast = useActionToast();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <HStack gap={2}>
        <Button
          label="Show toast with action"
          onClick={() => showActionToast('Shown before the dialog')}
        />
        <Button
          label="Show 8s toast"
          onClick={() =>
            toast({body: 'Hides 8s after it was shown', autoHideDuration: 8000})
          }
        />
        <Button label="Open dialog" onClick={() => setIsOpen(true)} />
      </HStack>
      <ToastDemoDialog depth={1} isOpen={isOpen} onOpenChange={setIsOpen} />
    </>
  );
}

function PositionsStory(): React.JSX.Element {
  const [position, setPosition] = useState<ToastPosition>('bottomEnd');
  return (
    <ToastViewport position={position}>
      <PositionButtons onChangePosition={setPosition} position={position} />
    </ToastViewport>
  );
}

function PositionButtons({
  position,
  onChangePosition,
}: {
  onChangePosition: (p: ToastPosition) => void;
  position: ToastPosition;
}): React.JSX.Element {
  const toast = useToast();
  const positions: ToastPosition[] = [
    'topStart',
    'topEnd',
    'bottomStart',
    'bottomEnd',
  ];
  return (
    <HStack gap={2}>
      {positions.map(p => (
        <Button
          key={p}
          label={p}
          onClick={() => {
            onChangePosition(p);
            requestAnimationFrame(() => toast({body: `Position: ${p}`}));
          }}
          variant={p === position ? 'primary' : 'secondary'}
        />
      ))}
    </HStack>
  );
}

export const Default: Story = {
  render: (args): React.JSX.Element => <Toast {...args} onDismiss={() => {}} />,
};

export const Error: Story = {
  args: {body: 'Unable to save', type: 'error'},
  render: (args): React.JSX.Element => <Toast {...args} onDismiss={() => {}} />,
};

export const Success: Story = {
  args: {body: 'Saved successfully', type: 'success'},
  render: (args): React.JSX.Element => <Toast {...args} onDismiss={() => {}} />,
};

export const Warning: Story = {
  args: {body: 'Storage almost full', type: 'warning'},
  render: (args): React.JSX.Element => <Toast {...args} onDismiss={() => {}} />,
};

export const WithViewport: Story = {
  render: (): React.JSX.Element => (
    <ToastViewport>
      <HookStory />
    </ToastViewport>
  ),
};

export const AutoDismiss: Story = {
  render: (): React.JSX.Element => (
    <ToastViewport>
      <AutoDismissStory />
    </ToastViewport>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The timer pauses while the toast is hovered or focused, and while ' +
          'the window is unfocused or its tab is hidden, so a toast is not ' +
          'missed while you are away.',
      },
    },
  },
};

export const WithEndContent: Story = {
  render: (): React.JSX.Element => (
    <ToastViewport>
      <WithEndContentStory />
    </ToastViewport>
  ),
};

export const OverDialog: Story = {
  render: (): React.JSX.Element => (
    <ToastViewport>
      <OverDialogStory />
    </ToastViewport>
  ),
};

export const WithPrimaryAction: Story = {
  render: (): React.JSX.Element => (
    <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
      <Toast
        autoHideDuration={5000}
        body="A new version is available"
        endContent={<Button label="Update now" size="sm" variant="primary" />}
        isAutoHide={false}
        onDismiss={() => {}}
        type="info"
      />
      <Toast
        autoHideDuration={5000}
        body="Your export is ready"
        endContent={<Button label="Download" size="sm" variant="primary" />}
        isAutoHide={false}
        onDismiss={() => {}}
        type="success"
      />
      <Toast
        autoHideDuration={5000}
        body="Storage almost full"
        endContent={<Button label="Upgrade plan" size="sm" variant="primary" />}
        isAutoHide={false}
        onDismiss={() => {}}
        type="warning"
      />
      <Toast
        autoHideDuration={5000}
        body="Unable to save"
        endContent={<Button label="Retry" size="sm" variant="primary" />}
        isAutoHide={false}
        onDismiss={() => {}}
        type="error"
      />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'A toast is already the loud element, so a `primary` action inside one ' +
          'does not add a second solid fill on top of a solid toast. Left alone ' +
          'it would paint the global accent on a fill it was never picked ' +
          'against (teal on teal for `info`), so it is drawn as a ring in the ' +
          'toast’s own text colour instead — white on the dark fills, dark on ' +
          '`warning`, exactly as the body copy does.\n\n' +
          'A filled action cannot work here: each type pairs its fill with the ' +
          'one foreground that contrasts against it, so no single button colour ' +
          'clears 3:1 against both the light `warning` amber and the dark `info` ' +
          'teal.',
      },
    },
  },
};

const ACTION_TOASTS: {
  body: string;
  primary: string;
  secondary: string;
  type: ToastType;
}[] = [
  {
    body: 'A new version is available',
    primary: 'Update now',
    secondary: 'Later',
    type: 'info',
  },
  {
    body: 'Your export is ready',
    primary: 'Download',
    secondary: 'View',
    type: 'success',
  },
  {
    body: 'Storage almost full',
    primary: 'Upgrade plan',
    secondary: 'Manage',
    type: 'warning',
  },
  {
    body: 'Unable to save',
    primary: 'Retry',
    secondary: 'Details',
    type: 'error',
  },
];

export const WithPrimaryAndSecondaryActions: Story = {
  render: (): React.JSX.Element => (
    <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
      {ACTION_TOASTS.map(({body, primary, secondary, type}) => (
        <Toast
          autoHideDuration={5000}
          body={body}
          endContent={
            <>
              <Button label={secondary} size="sm" variant="secondary" />
              <Button label={primary} size="sm" variant="primary" />
            </>
          }
          isAutoHide={false}
          key={type}
          onDismiss={() => {}}
          type={type}
        />
      ))}
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Every action follows the toast’s text colour, and the rank is carried ' +
          'by treatment rather than by a fill colour: `primary` gets a crisp ' +
          'ring, `secondary` a soft tint one step below it, and the dismiss ' +
          'button stays ghost.',
      },
    },
  },
};

export const WithOutlineAction: Story = {
  render: (): React.JSX.Element => (
    <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
      {ACTION_TOASTS.map(({body, primary, type}) => (
        <Toast
          autoHideDuration={5000}
          body={body}
          endContent={<Button label={primary} size="sm" variant="outline" />}
          isAutoHide={false}
          key={type}
          onDismiss={() => {}}
          type={type}
        />
      ))}
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Inside a toast `outline` renders the same as `primary`: both are ' +
          'already a ring, so there is no lighter outlined step to fall back to.',
      },
    },
  },
};

export const Positions: Story = {
  render: (): React.JSX.Element => <PositionsStory />,
};
