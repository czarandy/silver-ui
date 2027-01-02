import type {Meta, StoryObj} from '@storybook/react-vite';
import {
  Bell,
  Check,
  ChevronRight,
  Circle,
  GripVertical,
  User,
} from 'lucide-react';
import {Badge} from 'components/Badge';
import {Button} from 'components/Button';
import {Card} from 'components/Card';
import {Grid} from 'components/Grid';
import {Icon} from 'components/Icon';
import {Item, type ItemAlign, type ItemProps} from 'components/Item/Item';
import {HStack, VStack} from 'components/Stack';
import {StatusDot} from 'components/StatusDot';
import {Text} from 'components/Text';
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

const alignmentExamples: {
  heading: string;
  items: (ItemProps & {label: string})[];
  recommended: ItemAlign;
}[] = [
  {
    heading: 'Small slots: use first-line',
    recommended: 'first-line',
    items: [
      {
        endContent: <Timestamp format="time" value="2026-08-05T14:30:00Z" />,
        label: 'Report export finished with warnings that need a review',
        startContent: <StatusDot color="warning" label="Warning" size="sm" />,
      },
    ],
  },
  {
    heading: 'Tall slots: use start',
    recommended: 'start',
    items: [
      {
        description: 'Three nights in a cabin beside the lake',
        label: 'Lakeside cabin',
        startContent: (
          <div
            style={{
              background: 'linear-gradient(#7dd3fc 55%, #15803d 55%)',
              borderRadius: 8,
              height: 96,
              width: 96,
            }}
          />
        ),
      },
      {
        description: 'Breakfast and late checkout included',
        endContent: (
          <VStack align="end">
            <Text weight="semibold">$420</Text>
            <Text type="supporting">per night</Text>
            <Text type="supporting">3 nights</Text>
          </VStack>
        ),
        label: 'Garden suite',
      },
    ],
  },
];

/**
 * Use `align="first-line"` for slots smaller than a line of text, such as
 * status dots, icons, and timestamps. It keeps them level with the label's
 * first line.
 *
 * Use `align="start"` for slots taller than a line, such as avatars, images,
 * and stacked text. It lines up the top of the slot with the top of the label,
 * where `first-line` would push the label down to the middle of the slot.
 */
export const Alignment: Story = {
  render: () => (
    <VStack gap={8}>
      {alignmentExamples.map(({heading, items, recommended}) => (
        <VStack gap={3} key={heading}>
          <Text weight="semibold">{heading}</Text>
          <Grid columns={2} gap={4}>
            {(['first-line', 'start'] as const).map(align => (
              <VStack gap={2} key={align}>
                <HStack align="center" gap={2} style={{minHeight: 24}}>
                  <Text type="code">{align}</Text>
                  {align === recommended ? (
                    <Badge color="success" label="Recommended" />
                  ) : null}
                </HStack>
                {items.map(item => (
                  <Card key={item.label} padding={0}>
                    <Item
                      {...item}
                      align={align}
                      descriptionLines={2}
                      labelLines={0}
                    />
                  </Card>
                ))}
              </VStack>
            ))}
          </Grid>
        </VStack>
      ))}
    </VStack>
  ),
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
