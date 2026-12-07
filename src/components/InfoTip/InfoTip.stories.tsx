import type {Meta, StoryObj} from '@storybook/react-vite';
import {CheckboxInput} from 'components/CheckboxInput';
import {InfoTip} from 'components/InfoTip/InfoTip';
import {MetadataList, MetadataListItem} from 'components/MetadataList';
import {HStack, VStack} from 'components/Stack';
import {Stat} from 'components/Stat';
import {Switch} from 'components/Switch';
import {Heading, Text} from 'components/Text';
import {TextInput} from 'components/TextInput';

const meta: Meta<typeof InfoTip> = {
  title: 'Components/InfoTip',
  component: InfoTip,
  argTypes: {
    content: {control: 'text'},
    label: {control: 'text'},
    size: {
      control: {type: 'select'},
      options: ['sm', 'md', 'lg'],
    },
    placement: {
      control: {type: 'select'},
      options: ['above', 'below', 'start', 'end'],
    },
    alignment: {
      control: {type: 'select'},
      options: ['start', 'center', 'end'],
    },
  },
  args: {
    content: 'Billed monthly, prorated when you upgrade.',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Hover or focus the button to preview the help. Click, tap, Enter or Space
 * pins it open until Escape, a second press, a press elsewhere, or focus
 * leaving the button.
 */
export const Default: Story = {};

/**
 * Name the button after what it explains when several share a screen, so each
 * is distinct in a screen reader's list of buttons.
 */
export const CustomLabel: Story = {
  args: {label: 'About billing'},
};

export const Sizes: Story = {
  render: (args): React.JSX.Element => (
    <HStack align="center" gap={4}>
      <InfoTip {...args} size="sm" />
      <InfoTip {...args} size="md" />
      <InfoTip {...args} size="lg" />
    </HStack>
  ),
};

export const Placements: Story = {
  render: (args): React.JSX.Element => (
    <HStack align="center" gap={6} style={{padding: '4rem'}}>
      <InfoTip {...args} content="Above" placement="above" />
      <InfoTip {...args} content="Below" placement="below" />
      <InfoTip {...args} content="Start" placement="start" />
      <InfoTip {...args} content="End" placement="end" />
    </HStack>
  ),
};

/**
 * Outside form fields, place it after the text it explains: a heading, a
 * metadata label, a metric.
 */
export const BesideText: Story = {
  render: (): React.JSX.Element => (
    <VStack gap={6}>
      <HStack align="center" gap={1}>
        <Heading level={3}>Monthly spend</Heading>
        <InfoTip
          content="Includes compute and storage. Taxes are billed separately."
          label="About monthly spend"
          size="md"
        />
      </HStack>
      <MetadataList>
        <MetadataListItem label="Plan">
          <HStack align="center" gap={1}>
            <Text>Team</Text>
            <InfoTip
              content="Up to 25 seats. Contact sales for more."
              label="About the Team plan"
            />
          </HStack>
        </MetadataListItem>
        <MetadataListItem label="Renews">December 31, 2026</MetadataListItem>
      </MetadataList>
      <Stat
        label="Cloud Build cost"
        labelTooltip="Uses default-pool list prices. Logging, storage, and network are excluded."
        value="$42.18"
      />
    </VStack>
  ),
};

/**
 * Form controls render an InfoTip for `labelTooltip`. It sits beside the
 * label, outside it, so pressing it never focuses or toggles the control.
 */
export const InFieldLabels: Story = {
  render: (): React.JSX.Element => (
    <VStack gap={4} style={{maxWidth: 320}}>
      <TextInput
        isRequired
        label="Legal name"
        labelTooltip="As it appears on your government ID."
        onChange={() => {}}
        value=""
      />
      <Switch
        isSelected
        label="Product updates"
        labelTooltip="At most one email a month."
        onChange={() => {}}
      />
      <CheckboxInput
        label="Share usage data"
        labelTooltip="Anonymous counts only; never file contents."
        onChange={() => {}}
        value={false}
      />
    </VStack>
  ),
};
