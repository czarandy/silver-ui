import type {Meta, StoryObj} from '@storybook/react-vite';
import {
  Bell,
  Check,
  ChevronRight,
  Circle,
  GripVertical,
  User,
} from 'lucide-react';
import {Avatar} from 'components/Avatar';
import {Badge} from 'components/Badge';
import {Button} from 'components/Button';
import {CheckboxInput} from 'components/CheckboxInput';
import {Icon} from 'components/Icon';
import {Item} from 'components/Item/Item';
import {StatusDot} from 'components/StatusDot';
import {Timestamp} from 'components/Timestamp';

const meta: Meta<typeof Item> = {
  title: 'Components/Item',
  component: Item,
  args: {
    description: 'Supporting text',
    label: 'Item label',
  },
  argTypes: {
    align: {
      control: {type: 'select'},
      options: ['center', 'start', 'first-line'],
    },
    isDisabled: {control: 'boolean'},
    isHighlighted: {control: 'boolean'},
    isSelected: {control: 'boolean'},
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithSlots: Story = {
  render: args => (
    <Item
      {...args}
      endContent={<Badge label="Admin" />}
      startContent={<Icon color="secondary" icon={User} size="sm" />}
    />
  ),
};

export const EndContentInline: Story = {
  args: {
    label: 'Beta features',
    endContent: <Badge color="blue" label="New" />,
    endContentPosition: 'inline',
  },
};

export const Interactive: Story = {
  args: {
    onClick: () => {},
    endContent: <Icon icon={ChevronRight} size="sm" />,
  },
};

export const DisabledStates: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
      <Item isDisabled label="Static disabled" />
      <Item isDisabled label="Button disabled" onClick={() => {}} />
      <Item href="/disabled" isDisabled label="Link disabled" />
      <Item
        endContent={<Button label="Restore" size="sm" />}
        isDisabled
        label="Disabled with an operable control"
        onClick={() => {}}
      />
      <Item
        endContent={<Button isDisabled label="Restore" size="sm" />}
        isDisabled
        label="Disabled with a disabled control"
        onClick={() => {}}
      />
    </div>
  ),
};

export const Selected: Story = {
  args: {
    isSelected: true,
    label: 'Selected item',
    startContent: <Icon color="primary" icon={Check} size="sm" />,
  },
};

export const Highlighted: Story = {
  args: {
    isHighlighted: true,
    label: 'Highlighted item',
  },
};

export const LinkItem: Story = {
  args: {
    endContent: <Icon icon={ChevronRight} size="sm" />,
    href: '/settings',
    label: 'Account settings',
  },
};

export const AlignStart: Story = {
  args: {
    align: 'start',
    description:
      'A longer description wraps across multiple lines so the icon remains aligned to the start of the text block.',
    label: 'Multi-line item with start alignment',
    startContent: <Badge label="NEW" />,
  },
};

/**
 * `align="first-line"` keeps each slot level with the first line of a wrapping
 * label. A slot taller than that line moves the text down.
 */
export const AlignFirstLine: Story = {
  render: () => {
    const label =
      'Quarterly report export finished with warnings that need a review';
    return (
      <div style={{maxWidth: 320}}>
        <Item
          align="first-line"
          endContent={<Timestamp format="time" value="2026-08-05T14:30:00Z" />}
          label={label}
          labelLines={0}
          startContent={<StatusDot color="warning" label="Warning" size="sm" />}
        />
        <Item
          align="first-line"
          label={label}
          labelLines={0}
          leadingContent={
            <CheckboxInput
              isLabelHidden
              label="Select report"
              onChange={() => {}}
              value={true}
              width="auto"
            />
          }
        />
        <Item
          align="first-line"
          description="Uploaded by Ada Lovelace"
          label={label}
          labelLines={0}
          startContent={<Avatar name="Ada Lovelace" />}
        />
      </div>
    );
  },
};

export const Truncation: Story = {
  args: {
    description:
      'This description is intentionally long enough to wrap across several lines, but the story limits it to two lines so consumers can see the truncation behavior.',
    descriptionLines: 2,
    label:
      'This is a very long item label that is intentionally constrained to one line',
    labelLines: 1,
    style: {maxWidth: 360},
  },
};

export const Polymorphic: Story = {
  render: () => (
    <ul style={{listStyle: 'none', margin: 0, padding: 0}}>
      <Item
        as="li"
        description="Rendered as an li for list composition."
        label="List item"
      />
      <Item
        as="li"
        description="Another list row using the same primitive."
        label="Second list item"
      />
    </ul>
  ),
};

export const StartAdornment: Story = {
  args: {
    label: 'Item with external marker',
    leadingContent: <Icon color="secondary" icon={Circle} size="sm" />,
    startContent: <Icon color="secondary" icon={GripVertical} size="sm" />,
  },
};

export const CombinedStates: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
      <Item isDisabled isSelected label="Disabled and selected" />
      <Item isHighlighted isSelected label="Highlighted and selected" />
      <Item
        isHighlighted
        label="Highlighted interactive"
        onClick={() => {}}
        startContent={<Icon color="secondary" icon={Bell} size="sm" />}
      />
    </div>
  ),
};

export const OptionRole: Story = {
  render: () => (
    <div aria-label="People" role="listbox">
      <Item
        isSelected
        label="Ada Lovelace"
        onClick={() => {}}
        role="option"
        startContent={<Icon color="secondary" icon={User} size="sm" />}
      />
      <Item
        label="Grace Hopper"
        onClick={() => {}}
        role="option"
        startContent={<Icon color="secondary" icon={User} size="sm" />}
      />
    </div>
  ),
};
