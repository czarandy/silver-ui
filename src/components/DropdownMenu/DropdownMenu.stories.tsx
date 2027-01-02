import type {Meta, StoryObj} from '@storybook/react-vite';
import {
  Archive,
  Edit,
  MoreVertical,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {useState} from 'react';
import {Avatar} from 'components/Avatar';
import {Divider} from 'components/Divider';
import {DropdownMenu} from 'components/DropdownMenu/DropdownMenu';
import {DropdownMenuItem} from 'components/DropdownMenu/DropdownMenuItem';
import {Kbd} from 'components/Kbd';
import {css} from 'styled-system/css';

const meta: Meta<typeof DropdownMenu> = {
  title: 'Components/DropdownMenu',
  component: DropdownMenu,
  args: {button: {label: 'Actions'}},
};

export default meta;
type Story = StoryObj<typeof meta>;

export const DataDriven: Story = {
  args: {
    items: [
      {icon: Edit, label: 'Edit'},
      {icon: Archive, label: 'Archive'},
      {type: 'divider'},
      {icon: Trash2, label: 'Delete'},
    ],
  },
};

export const Compound: Story = {
  render: (args): React.JSX.Element => (
    <DropdownMenu {...args}>
      <DropdownMenuItem icon={Edit} label="Edit" />
      <DropdownMenuItem icon={Archive} label="Archive" />
      <DropdownMenuItem icon={Trash2} label="Delete" />
    </DropdownMenu>
  ),
};

function KeepOpenOnSelectStory(
  args: React.ComponentProps<typeof DropdownMenu>,
): React.JSX.Element {
  const [zoom, setZoom] = useState(100);

  return (
    <DropdownMenu {...args} button={{label: `Zoom ${zoom}%`}}>
      <DropdownMenuItem
        hasCloseOnSelect={false}
        icon={ZoomIn}
        label="Zoom in"
        onClick={() => setZoom(current => Math.min(current + 10, 200))}
      />
      <DropdownMenuItem
        hasCloseOnSelect={false}
        icon={ZoomOut}
        label="Zoom out"
        onClick={() => setZoom(current => Math.max(current - 10, 50))}
      />
      <DropdownMenuItem label="Reset" onClick={() => setZoom(100)} />
    </DropdownMenu>
  );
}

export const KeepOpenOnSelect: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Items with `hasCloseOnSelect={false}` run `onClick` and leave the menu open with focus on the item, so users can repeat an action, such as zooming, without reopening the menu. Other items, like "Reset" here, still close the menu.',
      },
    },
  },
  render: (args): React.JSX.Element => <KeepOpenOnSelectStory {...args} />,
};

const syncOptions = [
  {label: 'Only busy times', value: 'busy'},
  {label: 'Full event details', value: 'full'},
] as const;

function CheckableItemsStory(
  args: React.ComponentProps<typeof DropdownMenu>,
): React.JSX.Element {
  const [isBookingBlocked, setIsBookingBlocked] = useState(true);
  const [isShared, setIsShared] = useState(false);
  const [sync, setSync] = useState<string>('busy');

  return (
    <DropdownMenu {...args} button={{label: 'Calendar options'}}>
      <DropdownMenuItem
        isSelected={isBookingBlocked}
        label="Block client booking"
        onClick={() => setIsBookingBlocked(current => !current)}
        selectionMode="checkbox"
      />
      <DropdownMenuItem
        isSelected={isShared}
        label="Share with team"
        onClick={() => setIsShared(current => !current)}
        selectionMode="checkbox"
      />
      <Divider />
      {syncOptions.map(option => (
        <DropdownMenuItem
          isSelected={sync === option.value}
          key={option.value}
          label={option.label}
          onClick={() => setSync(option.value)}
          selectionMode="radio"
        />
      ))}
      <Divider />
      <DropdownMenuItem icon={Trash2} label="Remove calendar" />
    </DropdownMenu>
  );
}

export const CheckableItems: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`selectionMode="checkbox"` items toggle independently and keep the menu open; `selectionMode="radio"` items pick one option and close it. Both render `menuitemcheckbox`/`menuitemradio` with `aria-checked` and draw a leading check or dot. Plain items in the same menu are indented so every label lines up. A `<Divider />` in compound content gets the same spacing as `{type: \'divider\'}`.',
      },
    },
  },
  render: (args): React.JSX.Element => <CheckableItemsStory {...args} />,
};

const sortOptions = ['Name', 'Date modified', 'Size'];

function CheckableItemsDataDrivenStory(
  args: React.ComponentProps<typeof DropdownMenu>,
): React.JSX.Element {
  const [isArchivedShown, setIsArchivedShown] = useState(false);
  const [sortBy, setSortBy] = useState('Name');

  return (
    <DropdownMenu
      {...args}
      button={{label: 'View options'}}
      items={[
        {
          isSelected: isArchivedShown,
          label: 'Show archived',
          onClick: () => setIsArchivedShown(current => !current),
          selectionMode: 'checkbox',
        },
        {type: 'divider'},
        {
          items: sortOptions.map(option => ({
            isSelected: sortBy === option,
            label: option,
            onClick: () => setSortBy(option),
            selectionMode: 'radio',
          })),
          title: 'Sort by',
          type: 'section',
        },
      ]}
    />
  );
}

export const CheckableItemsDataDriven: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The same `selectionMode` and `isSelected` fields work on data-driven items. A titled section groups a radio set for assistive tech.',
      },
    },
  },
  render: (args): React.JSX.Element => (
    <CheckableItemsDataDrivenStory {...args} />
  ),
};

const clinicians = ['Ada Lovelace', 'Grace Hopper', 'Katherine Johnson'];

export const WithAvatars: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`startContent` takes leading content an `IconComponent` cannot express, such as an `Avatar`, and renders it in place of `icon`. Use `size="xsmall"` (24px): it matches the content height of every menu size, so rows stay as tall as icon rows. `size="tiny"` (20px) suits a denser look. Start content is decorative, so the item is announced and matched by typeahead using its `label` alone.',
      },
    },
  },
  args: {
    button: {label: 'Assign to'},
    items: clinicians.map(name => ({
      label: name,
      startContent: <Avatar name={name} size="xsmall" />,
    })),
  },
};

function WithAvatarsSelectableStory(
  args: React.ComponentProps<typeof DropdownMenu>,
): React.JSX.Element {
  const [clinician, setClinician] = useState(clinicians[0]);

  return (
    <DropdownMenu {...args} button={{label: clinician}}>
      {clinicians.map(name => (
        <DropdownMenuItem
          isSelected={clinician === name}
          key={name}
          label={name}
          onClick={() => setClinician(name)}
          selectionMode="radio"
          startContent={<Avatar name={name} size="xsmall" />}
        />
      ))}
    </DropdownMenu>
  );
}

export const WithAvatarsSelectable: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Checkable items keep their selection indicator ahead of the start content.',
      },
    },
  },
  render: (args): React.JSX.Element => <WithAvatarsSelectableStory {...args} />,
};

export const EndAligned: Story = {
  args: {
    alignment: 'end',
    items: [
      {icon: Edit, label: 'Edit'},
      {icon: Archive, label: 'Archive'},
      {type: 'divider'},
      {icon: Trash2, label: 'Delete'},
    ],
    isMenuOpen: true,
    menuWidth: 240,
    offsetY: 8,
    placement: 'below',
  },
};

export const WithDescriptions: Story = {
  args: {
    items: [
      {description: 'Modify this item', icon: Edit, label: 'Edit'},
      {description: 'Move to archive', icon: Archive, label: 'Archive'},
      {type: 'divider'},
      {description: 'Permanently remove', icon: Trash2, label: 'Delete'},
    ],
  },
};

export const WithTooltips: Story = {
  args: {
    items: [
      {
        icon: Edit,
        label: 'Edit',
        tooltip: 'Change the item title and details.',
      },
      {
        icon: Archive,
        label: 'Archive',
        tooltip: 'Move the item out of active lists without deleting it.',
      },
      {type: 'divider'},
      {
        icon: Trash2,
        label: 'Delete',
        tooltip: 'Permanently remove the item.',
      },
    ],
  },
};

export const WithShortcuts: Story = {
  render: (args): React.JSX.Element => (
    <DropdownMenu {...args}>
      <DropdownMenuItem
        endContent={<Kbd keys="mod+e" />}
        icon={Edit}
        label="Edit"
      />
      <DropdownMenuItem
        endContent={<Kbd keys="mod+shift+a" />}
        icon={Archive}
        label="Archive"
      />
      <DropdownMenuItem
        endContent={<Kbd keys="backspace" />}
        icon={Trash2}
        label="Delete"
      />
    </DropdownMenu>
  ),
};

export const WithDisabledItems: Story = {
  args: {
    items: [
      {icon: Edit, label: 'Edit'},
      {
        icon: Archive,
        isDisabled: true,
        label: 'Archive',
        tooltip: 'Only owners can archive this item.',
      },
      {type: 'divider'},
      {icon: Trash2, isDisabled: true, label: 'Delete'},
    ],
  },
};

export const Sections: Story = {
  args: {
    items: [
      {
        items: [
          {icon: Edit, label: 'Edit'},
          {icon: Archive, label: 'Archive'},
        ],
        title: 'Actions',
        type: 'section',
      },
      {
        items: [{icon: Trash2, label: 'Delete'}],
        title: 'Danger',
        type: 'section',
      },
    ],
  },
};

export const MenuMaxHeight: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`menuMaxHeight` raises or lowers the height at which a long menu starts to scroll. The menu never grows taller than the viewport.',
      },
    },
  },
  args: {
    button: {label: 'Versions'},
    items: Array.from({length: 20}, (_, index) => ({
      label: `Version ${20 - index}`,
    })),
    menuMaxHeight: 480,
  },
};

export const IconOnlyTrigger: Story = {
  args: {
    button: {icon: MoreVertical, isIconOnly: true, label: 'More actions'},
    items: [
      {icon: Edit, label: 'Edit'},
      {icon: Archive, label: 'Archive'},
      {type: 'divider'},
      {icon: Trash2, label: 'Delete'},
    ],
  },
};

const avatarTriggerStyle = css({
  borderRadius: 'full',
  cursor: 'pointer',
  display: 'inline-flex',
});

export const AvatarTrigger: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`trigger` opens the menu from any control. Spread the props it receives, including `ref` and `id`, onto one focusable control. The menu takes its accessible name from that control, here the avatar name.',
      },
    },
  },
  args: {
    button: undefined,
    items: [{label: 'Profile'}, {label: 'Settings'}, {label: 'Sign out'}],
    trigger: props => (
      <button className={avatarTriggerStyle} type="button" {...props}>
        <Avatar name="Ada Lovelace" size="small" />
      </button>
    ),
  },
};

export const SizeVariants: Story = {
  render: (): React.JSX.Element => (
    <div style={{display: 'flex', gap: '1rem'}}>
      <DropdownMenu
        button={{label: 'Small', size: 'sm'}}
        items={[
          {icon: Edit, label: 'Edit'},
          {icon: Archive, label: 'Archive'},
          {type: 'divider'},
          {icon: Trash2, label: 'Delete'},
        ]}
      />
      <DropdownMenu
        button={{label: 'Medium'}}
        items={[
          {icon: Edit, label: 'Edit'},
          {icon: Archive, label: 'Archive'},
          {type: 'divider'},
          {icon: Trash2, label: 'Delete'},
        ]}
      />
      <DropdownMenu
        button={{label: 'Large', size: 'lg'}}
        items={[
          {icon: Edit, label: 'Edit'},
          {icon: Archive, label: 'Archive'},
          {type: 'divider'},
          {icon: Trash2, label: 'Delete'},
        ]}
      />
    </div>
  ),
};

export const GhostTrigger: Story = {
  args: {
    button: {label: 'Actions', variant: 'ghost'},
    items: [
      {icon: Edit, label: 'Edit'},
      {icon: Archive, label: 'Archive'},
    ],
  },
};
