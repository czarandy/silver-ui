/* eslint-disable @eslint-react/rules-of-hooks -- Storybook render functions support hooks */

import type {Meta, StoryObj} from '@storybook/react-vite';
import {useRef, useState} from 'react';
import {Button} from 'components/Button';
import {Layout, LayoutContent, LayoutHeader} from 'components/Layout';
import {Popover} from 'components/Popover/Popover';
import {usePopover} from 'components/Popover/usePopover';
import {HStack, VStack} from 'components/Stack';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'components/Table';
import {Text} from 'components/Text';

const meta: Meta<typeof Popover> = {
  title: 'Components/Popover',
  component: Popover,
  argTypes: {
    alignment: {
      control: {type: 'select'},
      options: ['start', 'center', 'end'],
    },
    anchorRef: {control: false},
    placement: {
      control: {type: 'select'},
      options: ['above', 'below', 'start', 'end'],
    },
    isEnabled: {control: 'boolean'},
    label: {control: 'text'},
    width: {control: 'text'},
  },
  args: {
    label: 'Settings',
    placement: 'below',
    alignment: 'start',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

const popoverContent = (
  <VStack gap={2}>
    <Text as="p">Notification settings</Text>
    <Button label="Save" size="sm" variant="primary" />
  </VStack>
);

export const Default: Story = {
  render: args => (
    <Popover {...args} content={popoverContent} padding={3}>
      <Button label="Open popover" />
    </Popover>
  ),
};

export const WithLayout: Story = {
  args: {label: undefined, width: 320},
  render: args => (
    <Popover
      {...args}
      content={
        <Layout
          content={
            <LayoutContent>
              <Text as="p" color="secondary">
                Review project activity and open follow-ups.
              </Text>
            </LayoutContent>
          }
          header={<LayoutHeader title="Project details" />}
          height="auto"
        />
      }>
      <Button label="Open layout popover" />
    </Popover>
  ),
};

export const Placements: Story = {
  render: () => (
    <div
      style={{
        display: 'grid',
        gap: 24,
        justifyItems: 'center',
        padding: '80px',
      }}>
      <Popover
        content={popoverContent}
        label="Above"
        padding={3}
        placement="above">
        <Button label="Above" />
      </Popover>
      <HStack gap={6}>
        <Popover
          content={popoverContent}
          label="Start"
          padding={3}
          placement="start">
          <Button label="Start" />
        </Popover>
        <Popover
          content={popoverContent}
          label="End"
          padding={3}
          placement="end">
          <Button label="End" />
        </Popover>
      </HStack>
      <Popover
        content={popoverContent}
        label="Below"
        padding={3}
        placement="below">
        <Button label="Below" />
      </Popover>
    </div>
  ),
};

export const Alignments: Story = {
  render: () => (
    <HStack gap={4} style={{padding: '40px'}}>
      <Popover
        alignment="start"
        content={popoverContent}
        label="Start"
        padding={3}
        placement="below">
        <Button label="Start" />
      </Popover>
      <Popover
        alignment="center"
        content={popoverContent}
        label="Center"
        padding={3}
        placement="below">
        <Button label="Center" />
      </Popover>
      <Popover
        alignment="end"
        content={popoverContent}
        label="End"
        padding={3}
        placement="below">
        <Button label="End" />
      </Popover>
    </HStack>
  ),
};

export const RTL: Story = {
  render: () => (
    <div
      dir="rtl"
      style={{
        display: 'grid',
        gap: '220px 320px',
        gridTemplateColumns: 'repeat(2, max-content)',
        justifyContent: 'center',
        minHeight: 640,
        minWidth: 960,
        padding: '160px 240px',
      }}>
      <Popover
        content={<Text as="p">Logical start (right in RTL)</Text>}
        hasAutoFocus={false}
        hasCloseButton={false}
        isDismissable={false}
        isOpen
        label="Logical start"
        padding={3}
        placement="start"
        width={176}>
        <Button label="placement=start" />
      </Popover>
      <Popover
        content={<Text as="p">Logical end (left in RTL)</Text>}
        hasAutoFocus={false}
        hasCloseButton={false}
        isDismissable={false}
        isOpen
        label="Logical end"
        padding={3}
        placement="end"
        width={176}>
        <Button label="placement=end" />
      </Popover>
      <Popover
        alignment="start"
        content={<Text as="p">Below, aligned to logical start</Text>}
        hasAutoFocus={false}
        hasCloseButton={false}
        isDismissable={false}
        isOpen
        label="Below, start aligned"
        padding={3}
        placement="below"
        width={176}>
        <Button label="alignment=start" />
      </Popover>
      <Popover
        alignment="end"
        content={<Text as="p">Below, aligned to logical end</Text>}
        hasAutoFocus={false}
        hasCloseButton={false}
        isDismissable={false}
        isOpen
        label="Below, end aligned"
        padding={3}
        placement="below"
        width={176}>
        <Button label="alignment=end" />
      </Popover>
    </div>
  ),
};

export const Controlled: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <HStack gap={2}>
        <Button
          label={isOpen ? 'Close externally' : 'Open externally'}
          onClick={() => setIsOpen(v => !v)}
          variant="secondary"
        />
        <Popover
          content={popoverContent}
          isOpen={isOpen}
          label="Controlled"
          onOpenChange={setIsOpen}
          padding={3}
          placement="below">
          <Button label="Trigger" />
        </Popover>
      </HStack>
    );
  },
};

export const Disabled: Story = {
  render: args => (
    <Popover {...args} content={popoverContent} isEnabled={false} padding={3}>
      <Button label="Disabled popover" />
    </Popover>
  ),
};

export const FunctionTrigger: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Pass a function to render the trigger without a wrapper element. Spread the props it receives, including `ref`, onto one focusable control.',
      },
    },
  },
  args: {
    content: popoverContent,
    padding: 3,
    children: triggerProps => <Button {...triggerProps} label="Open details" />,
  },
};

export const NoCloseButton: Story = {
  render: args => (
    <Popover
      {...args}
      content={popoverContent}
      hasCloseButton={false}
      padding={3}>
      <Button label="No close button" />
    </Popover>
  ),
};

export const MatchTriggerWidth: Story = {
  render: args => (
    <Popover
      {...args}
      content={<Text as="p">This popover matches the trigger width.</Text>}
      padding={3}>
      <Button label="Wide trigger button" />
    </Popover>
  ),
};

export const CustomWidth: Story = {
  args: {width: 280},
  render: args => (
    <Popover
      {...args}
      content={<Text as="p">A fixed-width popover for richer panels.</Text>}
      padding={3}>
      <Button label="Open fixed panel" />
    </Popover>
  ),
};

export const NestedPopovers: Story = {
  render: () => (
    <Popover
      content={
        <VStack gap={2}>
          <Text as="p">Outer popover content</Text>
          <Popover
            content={
              <VStack gap={2}>
                <Text as="p">Inner popover content</Text>
                <Button label="Apply" size="sm" variant="primary" />
              </VStack>
            }
            label="Inner settings"
            padding={3}>
            <Button label="Open inner popover" size="sm" />
          </Popover>
        </VStack>
      }
      label="Outer settings"
      padding={3}>
      <Button label="Open outer popover" />
    </Popover>
  ),
};

const members = [
  {name: 'Ada Lovelace', role: 'Engineering'},
  {name: 'Grace Hopper', role: 'Infrastructure'},
  {name: 'Katherine Johnson', role: 'Research'},
];

export const SharedBetweenTableRows: Story = {
  render: () => {
    const anchorRef = useRef<HTMLElement>(null);
    const [selectedName, setSelectedName] = useState('');
    const popover = usePopover({
      anchorRef,
      hasCloseButton: false,
      isDismissable: false,
      label: 'Member details',
    });
    return (
      <>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHeaderCell>Name</TableHeaderCell>
              <TableHeaderCell>Team</TableHeaderCell>
              <TableHeaderCell>Actions</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map(({name, role}) => (
              <TableRow key={name}>
                <TableCell>{name}</TableCell>
                <TableCell>{role}</TableCell>
                <TableCell>
                  <Button
                    label={`Show ${name}`}
                    onClick={event => {
                      anchorRef.current = event.currentTarget.closest('tr');
                      setSelectedName(name);
                      popover.show();
                    }}
                    size="sm"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {popover.render(
          <VStack gap={2} style={{padding: 12}}>
            <Text as="p">Details for {selectedName}</Text>
            <Button label="Close" onClick={popover.hide} size="sm" />
          </VStack>,
          {alignment: 'start', placement: 'below'},
        )}
      </>
    );
  },
};
