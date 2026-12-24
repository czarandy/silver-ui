import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState} from 'react';
import {
  BadgeSelect,
  type BadgeSelectProps,
} from 'components/BadgeSelect/BadgeSelect';
import {HStack} from 'components/Stack';
import {Table} from 'components/Table';

const statusOptions: BadgeSelectProps['options'] = [
  {value: 'todo', label: 'To do', color: 'neutral'},
  {value: 'in-progress', label: 'In progress', color: 'info'},
  {value: 'blocked', label: 'Blocked', color: 'error'},
  {value: 'done', label: 'Done', color: 'success'},
];

const priorityOptions: BadgeSelectProps['options'] = [
  {value: 'low', label: 'Low', color: 'gray'},
  {value: 'medium', label: 'Medium', color: 'yellow'},
  {value: 'high', label: 'High', color: 'red'},
];

const sectionedOptions: BadgeSelectProps['options'] = [
  {
    type: 'section',
    title: 'Open',
    options: [
      {value: 'todo', label: 'To do', color: 'neutral'},
      {value: 'in-progress', label: 'In progress', color: 'info'},
    ],
  },
  {type: 'divider'},
  {
    type: 'section',
    title: 'Closed',
    options: [
      {value: 'done', label: 'Done', color: 'success'},
      {value: 'canceled', label: 'Canceled', color: 'gray'},
    ],
  },
];

const meta = {
  title: 'Components/BadgeSelect',
  component: BadgeSelect,
  args: {
    label: 'Task status',
    options: statusOptions,
    value: 'in-progress',
    onChange: () => {},
  },
} satisfies Meta<BadgeSelectProps>;

export default meta;
type Story = StoryObj<BadgeSelectProps>;

function BadgeSelectStory({value: initialValue, ...args}: BadgeSelectProps) {
  const [value, setValue] = useState(initialValue);
  return <BadgeSelect {...args} onChange={setValue} value={value} />;
}

function TaskTableStory() {
  const [tasks, setTasks] = useState([
    {id: '1', name: 'Write the brief', status: 'done', priority: 'low'},
    {id: '2', name: 'Review designs', status: 'in-progress', priority: 'high'},
    {id: '3', name: 'Ship the release', status: 'todo', priority: 'medium'},
  ]);
  const updateTask = (
    id: string,
    changes: {priority?: string; status?: string},
  ) =>
    setTasks(current =>
      current.map(task => (task.id === id ? {...task, ...changes} : task)),
    );
  return (
    <Table
      columns={[
        {key: 'name', header: 'Task'},
        {
          key: 'status',
          header: 'Status',
          renderCell: task => (
            <BadgeSelect
              label={`Status of ${task.name}`}
              onChange={status => updateTask(task.id, {status})}
              options={statusOptions}
              value={task.status}
            />
          ),
        },
        {
          key: 'priority',
          header: 'Priority',
          renderCell: task => (
            <BadgeSelect
              label={`Priority of ${task.name}`}
              onChange={priority => updateTask(task.id, {priority})}
              options={priorityOptions}
              value={task.priority}
            />
          ),
        },
      ]}
      data={tasks}
      idKey="id"
    />
  );
}

export const Default: Story = {
  render: args => <BadgeSelectStory {...args} />,
};

export const InTable: Story = {
  render: () => <TaskTableStory />,
};

export const Sizes: Story = {
  render: args => (
    <HStack align="center" gap={2}>
      <BadgeSelectStory {...args} label="Small status" size="sm" />
      <BadgeSelectStory {...args} label="Medium status" size="md" />
      <BadgeSelectStory {...args} label="Large status" size="lg" />
    </HStack>
  ),
};

export const VisibleLabel: Story = {
  args: {isLabelHidden: false},
  render: args => <BadgeSelectStory {...args} />,
};

export const Unset: Story = {
  args: {placeholder: 'Set status', value: null},
  render: args => <BadgeSelectStory {...args} />,
};

export const SectionsAndDividers: Story = {
  args: {options: sectionedOptions},
  render: args => <BadgeSelectStory {...args} />,
};

export const Disabled: Story = {
  args: {isDisabled: true},
  render: args => <BadgeSelectStory {...args} />,
};

export const DisabledWithReason: Story = {
  args: {
    disabledReason: 'Only the assignee can change the status',
    isDisabled: true,
  },
  render: args => <BadgeSelectStory {...args} />,
};

export const ReadOnly: Story = {
  args: {isReadOnly: true},
  render: args => <BadgeSelectStory {...args} />,
};
