import type {Meta, StoryObj} from '@storybook/react-vite';
import {Bell, Mail, MessageSquare} from 'lucide-react';
import {useState} from 'react';
import {Badge} from 'components/Badge';
import {
  CheckboxGroup,
  type CheckboxGroupProps,
} from 'components/CheckboxGroup/CheckboxGroup';
import {CheckboxGroupItem} from 'components/CheckboxGroup/CheckboxGroupItem';
import {Icon} from 'components/Icon';
import {HStack} from 'components/Stack';

function CheckboxGroupStory(args: CheckboxGroupProps): React.JSX.Element {
  const [value, setValue] = useState(args.value);

  return (
    <CheckboxGroup {...args} onChange={setValue} value={value}>
      <CheckboxGroupItem
        description="Best for detailed updates."
        label="Email"
        value="email"
      />
      <CheckboxGroupItem label="SMS" value="sms" />
      <CheckboxGroupItem label="Push" value="push" />
    </CheckboxGroup>
  );
}

function ItemDisabledStory(args: CheckboxGroupProps): React.JSX.Element {
  const [value, setValue] = useState(args.value);

  return (
    <CheckboxGroup {...args} onChange={setValue} value={value}>
      <CheckboxGroupItem label="Email" value="email" />
      <CheckboxGroupItem isDisabled label="SMS" value="sms" />
      <CheckboxGroupItem label="Push" value="push" />
    </CheckboxGroup>
  );
}

function WithEndContentStory(args: CheckboxGroupProps): React.JSX.Element {
  const [value, setValue] = useState(args.value);

  return (
    <CheckboxGroup {...args} onChange={setValue} value={value}>
      <CheckboxGroupItem
        endContent={<Badge color="blue" label="Recommended" />}
        label="Email"
        value="email"
      />
      <CheckboxGroupItem label="SMS" value="sms" />
      <CheckboxGroupItem label="Push" value="push" />
    </CheckboxGroup>
  );
}

function WithIconsStory(args: CheckboxGroupProps): React.JSX.Element {
  const [value, setValue] = useState(args.value);

  return (
    <CheckboxGroup {...args} onChange={setValue} value={value}>
      <CheckboxGroupItem
        label="Email"
        startContent={<Icon color="secondary" icon={Mail} size="sm" />}
        value="email"
      />
      <CheckboxGroupItem
        label="SMS"
        startContent={<Icon color="secondary" icon={MessageSquare} size="sm" />}
        value="sms"
      />
      <CheckboxGroupItem
        label="Push"
        startContent={<Icon color="secondary" icon={Bell} size="sm" />}
        value="push"
      />
    </CheckboxGroup>
  );
}

function RichLabelsStory(args: CheckboxGroupProps): React.JSX.Element {
  const [value, setValue] = useState(args.value);

  return (
    <CheckboxGroup {...args} onChange={setValue} value={value}>
      <CheckboxGroupItem
        description="Best for detailed updates."
        label={
          <HStack align="center" as="span" gap={2}>
            <strong>Email</strong> <Badge color="blue" label="Recommended" />
          </HStack>
        }
        value="email"
      />
      <CheckboxGroupItem
        label={
          <HStack align="center" as="span" gap={2}>
            <Icon icon={MessageSquare} size="sm" /> <em>SMS</em>
          </HStack>
        }
        value="sms"
      />
      <CheckboxGroupItem
        aria-label="Push notifications"
        description="Notifications on this device."
        label={<Icon icon={Bell} />}
        value="push"
      />
    </CheckboxGroup>
  );
}

function WrappingRowStory(args: CheckboxGroupProps): React.JSX.Element {
  const [value, setValue] = useState(args.value);

  return (
    <CheckboxGroup
      {...args}
      onChange={setValue}
      orientation="horizontal"
      style={{maxWidth: 420}}
      value={value}>
      <CheckboxGroupItem label="Design" value="design" />
      <CheckboxGroupItem label="Engineering" value="engineering" />
      <CheckboxGroupItem label="Marketing" value="marketing" />
      <CheckboxGroupItem label="Operations" value="operations" />
      <CheckboxGroupItem label="Support" value="support" />
    </CheckboxGroup>
  );
}

function AlignFirstLineStory(args: CheckboxGroupProps): React.JSX.Element {
  const [value, setValue] = useState(args.value);

  return (
    <div style={{maxWidth: 280}}>
      <CheckboxGroup {...args} onChange={setValue} value={value}>
        <CheckboxGroupItem
          align="first-line"
          description="At most one message a week."
          label="Product updates, release notes, and invitations to research sessions"
          value="updates"
        />
        <CheckboxGroupItem
          align="first-line"
          label="Security alerts only"
          value="security"
        />
      </CheckboxGroup>
    </div>
  );
}

const meta = {
  title: 'Components/CheckboxGroup',
  component: CheckboxGroup,
  args: {
    description: 'Choose any channels that apply.',
    label: 'Notification channels',
    value: ['email', 'push'],
  },
  render: (args: CheckboxGroupProps): React.JSX.Element => (
    <CheckboxGroupStory {...args} />
  ),
} satisfies Meta<CheckboxGroupProps>;

export default meta;
type Story = StoryObj<CheckboxGroupProps>;

export const Default: Story = {};

export const Horizontal: Story = {args: {orientation: 'horizontal'}};

export const WrappingRow: Story = {
  args: {
    description: 'Choose the teams that should receive access.',
    label: 'Teams',
    value: ['design', 'engineering', 'support'],
  },
  render: (args: CheckboxGroupProps): React.JSX.Element => (
    <WrappingRowStory {...args} />
  ),
};

export const Small: Story = {args: {size: 'sm'}};

export const Large: Story = {args: {size: 'lg'}};

export const Disabled: Story = {args: {isDisabled: true}};

export const ItemDisabled: Story = {
  render: (args: CheckboxGroupProps): React.JSX.Element => (
    <ItemDisabledStory {...args} />
  ),
};

export const Required: Story = {args: {isRequired: true}};

export const Optional: Story = {args: {isOptional: true}};

export const Error: Story = {
  args: {
    status: {
      message: 'Select at least one notification channel.',
      type: 'error',
    },
    value: [],
  },
};

export const WithEndContent: Story = {
  render: (args: CheckboxGroupProps): React.JSX.Element => (
    <WithEndContentStory {...args} />
  ),
};

export const WithIcons: Story = {
  render: (args: CheckboxGroupProps): React.JSX.Element => (
    <WithIconsStory {...args} />
  ),
};

export const RichLabels = {
  parameters: {
    docs: {
      description: {
        story:
          'Use noninteractive formatting, decorative icons, and badges in labels. Keep links and buttons in startContent or endContent. Label text supplies the accessible name; provide aria-label when useful text is absent, retaining any visible wording.',
      },
    },
  },
  render: (args: CheckboxGroupProps): React.JSX.Element => (
    <RichLabelsStory {...args} />
  ),
} satisfies Story;

export const Warning: Story = {
  args: {
    status: {message: 'SMS may incur carrier charges.', type: 'warning'},
  },
};

export const Success: Story = {
  args: {
    status: {message: 'Preferences saved.', type: 'success'},
  },
};

export const ReadOnly: Story = {args: {isReadOnly: true}};

/**
 * `align="first-line"` keeps the control level with the first line of a
 * wrapping label instead of the middle of the row.
 */
export const AlignFirstLine: Story = {
  args: {value: ['updates']},
  render: (args: CheckboxGroupProps): React.JSX.Element => (
    <AlignFirstLineStory {...args} />
  ),
};
