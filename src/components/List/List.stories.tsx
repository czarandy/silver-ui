import type {Meta, StoryObj} from '@storybook/react-vite';
import {Bell, ChevronRight, Shield, Star, User} from 'lucide-react';
import {Badge} from 'components/Badge';
import {Button} from 'components/Button';
import {Card} from 'components/Card';
import {Grid} from 'components/Grid';
import {Icon} from 'components/Icon';
import {List} from 'components/List/List';
import {ListItem} from 'components/List/ListItem';
import {VStack} from 'components/Stack';
import {StatusDot} from 'components/StatusDot';
import {Text} from 'components/Text';
import {Timestamp} from 'components/Timestamp';

const meta: Meta<typeof List> = {
  title: 'Components/List',
  component: List,
  argTypes: {
    edgeCompensation: {
      control: {type: 'select'},
      options: ['none', 'inline'],
    },
    hasDividers: {control: 'boolean'},
    listStyle: {
      control: {type: 'select'},
      options: ['none', 'disc', 'decimal', 'circle'],
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: args => (
    <List {...args} header="Settings">
      <ListItem
        description="Manage notification preferences"
        endContent={<Icon icon={ChevronRight} size="sm" />}
        label="Notifications"
        startContent={<Icon color="accent" icon={Bell} size="sm" />}
      />
      <ListItem
        description="Control account security"
        endContent={<Badge color="warning" label="Required" />}
        label="Security"
        startContent={<Icon color="success" icon={Shield} size="sm" />}
      />
    </List>
  ),
};

export const WithDividers: Story = {
  args: {hasDividers: true},
  render: args => (
    <List {...args}>
      <ListItem label="First item" />
      <ListItem label="Second item" />
      <ListItem label="Third item" />
    </List>
  ),
};

export const Ordered: Story = {
  args: {listStyle: 'decimal'},
  render: args => (
    <List {...args} header="Setup steps">
      <ListItem label="Create project" />
      <ListItem label="Invite teammates" />
      <ListItem label="Configure billing" />
    </List>
  ),
};

export const Disc: Story = {
  args: {listStyle: 'disc'},
  render: args => (
    <List {...args}>
      <ListItem label="Apples" />
      <ListItem label="Bananas" />
      <ListItem label="Cherries" />
    </List>
  ),
};

export const Circle: Story = {
  args: {listStyle: 'circle'},
  render: args => (
    <List {...args}>
      <ListItem label="Apples" />
      <ListItem label="Bananas" />
      <ListItem label="Cherries" />
    </List>
  ),
};

export const Clickable: Story = {
  render: () => (
    <List hasDividers header="Actions">
      <ListItem
        label="Edit profile"
        onClick={() => {}}
        startContent={<Icon icon={User} size="sm" />}
      />
      <ListItem
        label="Notifications"
        onClick={() => {}}
        startContent={<Icon icon={Bell} size="sm" />}
      />
      <ListItem
        label="Security"
        onClick={() => {}}
        startContent={<Icon icon={Shield} size="sm" />}
      />
    </List>
  ),
};

export const Links: Story = {
  render: () => (
    <List hasDividers>
      <ListItem
        endContent={<Icon icon={ChevronRight} size="sm" />}
        href="/profile"
        label="Profile"
      />
      <ListItem
        endContent={<Icon icon={ChevronRight} size="sm" />}
        href="/settings"
        label="Settings"
      />
      <ListItem
        endContent={<Icon icon={ChevronRight} size="sm" />}
        href="https://example.com"
        label="External docs"
        rel="noopener noreferrer"
        target="_blank"
      />
    </List>
  ),
};

export const Disabled: Story = {
  render: () => (
    <List hasDividers>
      <ListItem label="Active item" onClick={() => {}} />
      <ListItem isDisabled label="Disabled item" onClick={() => {}} />
      <ListItem label="Another active item" onClick={() => {}} />
    </List>
  ),
};

export const Selected: Story = {
  render: () => (
    <List hasDividers>
      <ListItem label="Home" onClick={() => {}} />
      <ListItem isSelected label="Dashboard" onClick={() => {}} />
      <ListItem label="Settings" onClick={() => {}} />
    </List>
  ),
};

export const OrderedWithStart: Story = {
  args: {listStyle: 'decimal'},
  render: args => (
    <List {...args} header="Continued steps" start={4}>
      <ListItem label="Deploy to staging" />
      <ListItem label="Run integration tests" />
      <ListItem label="Deploy to production" />
    </List>
  ),
};

/**
 * Markers are end-aligned in a slot sized for the largest number, so the
 * periods line up and the labels start at the same place.
 */
export const OrderedWithManyItems: Story = {
  args: {listStyle: 'decimal'},
  render: args => (
    <List {...args} header="Release checklist">
      {Array.from({length: 12}, (_, index) => (
        <ListItem key={index} label={`Step ${index + 1}`} />
      ))}
    </List>
  ),
};

export const MixedContent: Story = {
  render: () => (
    <List hasDividers>
      <ListItem
        description="Manage notification preferences"
        endContent={<Badge color="info" label="3 new" />}
        label="Notifications"
        startContent={<Icon color="accent" icon={Bell} size="sm" />}
      />
      <ListItem label="Simple item" />
      <ListItem
        description="View and manage saved items"
        label="Favorites"
        startContent={<Icon color="warning" icon={Star} size="sm" />}
      />
      <ListItem
        endContent={<Icon icon={ChevronRight} size="sm" />}
        label="With end content only"
      />
    </List>
  ),
};

export const LongContent: Story = {
  render: () => (
    <div style={{maxWidth: 400}}>
      <List hasDividers>
        <ListItem
          description="This is a very long description that should demonstrate how the component handles text overflow when the content exceeds the available width of the container"
          label="A very long label that might need to be truncated when it exceeds the available space"
        />
        <ListItem label="Short item" />
        <ListItem
          description="Another long description to show consistent behavior"
          label="Medium length label for comparison"
        />
      </List>
    </div>
  ),
};

/**
 * `align="first-line"` keeps the status dot and time level with the first line
 * of a wrapping label.
 */
export const AlignFirstLine: Story = {
  render: () => (
    <div style={{maxWidth: 400}}>
      <List hasDividers>
        <ListItem
          align="first-line"
          endContent={<Timestamp format="time" value="2026-08-05T14:30:00Z" />}
          label="Quarterly report export finished with warnings that need a review"
          labelLines={0}
          startContent={<StatusDot color="warning" label="Warning" size="sm" />}
        />
        <ListItem
          align="first-line"
          endContent={<Timestamp format="time" value="2026-08-05T09:15:00Z" />}
          label="Backup complete"
          startContent={<StatusDot label="Success" size="sm" />}
        />
      </List>
    </div>
  ),
};

export const NarrowEndContent: Story = {
  render: () => (
    <div style={{maxWidth: 320}}>
      <List hasDividers>
        <ListItem
          description="Required · Due Aug 5, 2026"
          endContent={<Button label="Start form" variant="primary" />}
          label="Client Intake Form"
        />
        <ListItem
          description="Optional"
          endContent={<Button label="Continue form" variant="primary" />}
          label="Progress Questionnaire for returning clients"
          labelLines={2}
        />
      </List>
    </div>
  ),
};

/**
 * Items inset their text so hover and selection backgrounds have room. Inside a
 * padded Card, `edgeCompensation="inline"` pulls the list out by that inset so
 * item text lines up with the heading, while the backgrounds extend into the
 * card padding.
 */
export const EdgeCompensation: Story = {
  render: () => (
    <Grid columns={2} gap={4}>
      {(['none', 'inline'] as const).map(edgeCompensation => (
        <Card key={edgeCompensation} padding={4}>
          <VStack gap={2}>
            <Text type="label">
              edgeCompensation=&quot;{edgeCompensation}&quot;
            </Text>
            <List edgeCompensation={edgeCompensation}>
              <ListItem label="Profile" onClick={() => {}} />
              <ListItem isSelected label="Notifications" onClick={() => {}} />
              <ListItem label="Security" onClick={() => {}} />
            </List>
          </VStack>
        </Card>
      ))}
    </Grid>
  ),
};

/**
 * Outside a Card there is no padding to clamp to, so
 * `edgeCompensation="inline"` takes the full item inset. The container must
 * leave room for the backgrounds, as this padded section does.
 */
export const EdgeCompensationOutsideCard: Story = {
  render: () => (
    <div style={{padding: 24}}>
      <VStack gap={2}>
        <Text type="label">Settings</Text>
        <List edgeCompensation="inline" hasDividers>
          <ListItem label="Profile" onClick={() => {}} />
          <ListItem isSelected label="Notifications" onClick={() => {}} />
          <ListItem label="Security" onClick={() => {}} />
        </List>
      </VStack>
    </div>
  ),
};
