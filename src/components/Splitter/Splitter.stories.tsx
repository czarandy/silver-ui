import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState} from 'react';
import {Button} from 'components/Button';
import {Layout, LayoutHeader} from 'components/Layout';
import {Splitter, SplitterPane, type SplitterSize} from 'components/Splitter';
import {VStack} from 'components/Stack';
import {Text} from 'components/Text';
import {css} from 'styled-system/css';

const frameClass = css({
  h: '320px',
  borderWidth: 'default',
  borderStyle: 'solid',
  borderColor: 'border',
  borderRadius: 'md',
  overflow: 'hidden',
});

const contentClass = css({p: '4'});

function Content({children}: {children: string}): React.JSX.Element {
  return (
    <div className={contentClass}>
      <Text>{children}</Text>
    </div>
  );
}

const meta: Meta<typeof Splitter> = {
  title: 'Components/Splitter',
  component: Splitter,
  args: {children: null, orientation: 'horizontal'},
  argTypes: {
    orientation: {control: 'inline-radio', options: ['horizontal', 'vertical']},
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Panes without a `defaultSize` share the space evenly. Drag the handle, or
 * focus it and press the arrow keys.
 */
export const Default: Story = {
  render: args => (
    <div className={frameClass}>
      <Splitter {...args}>
        <SplitterPane label="Editor" minSize="20%">
          <Content>Editor</Content>
        </SplitterPane>
        <SplitterPane minSize="20%">
          <Content>Preview</Content>
        </SplitterPane>
      </Splitter>
    </div>
  ),
};

/**
 * A pane sized in pixels keeps its width when the window resizes, and the
 * pane without a size fills the rest.
 */
export const Sidebar: Story = {
  render: () => (
    <div className={frameClass}>
      <Splitter>
        <SplitterPane
          defaultSize={220}
          label="Sidebar"
          maxSize={360}
          minSize={140}>
          <Content>Resizes between 140 and 360 pixels.</Content>
        </SplitterPane>
        <SplitterPane minSize={200}>
          <Content>Fills the remaining space.</Content>
        </SplitterPane>
      </Splitter>
    </div>
  ),
};

/**
 * A vertical splitter needs a container with a height.
 */
export const Vertical: Story = {
  render: () => (
    <div className={frameClass}>
      <Splitter orientation="vertical">
        <SplitterPane label="Editor" minSize={80}>
          <Content>Editor</Content>
        </SplitterPane>
        <SplitterPane defaultSize="30%" minSize={60}>
          <Content>Terminal</Content>
        </SplitterPane>
      </Splitter>
    </div>
  ),
};

/**
 * Each handle resizes only the two panes beside it.
 */
export const ThreePanes: Story = {
  render: () => (
    <div className={frameClass}>
      <Splitter>
        <SplitterPane defaultSize={160} label="Navigation" minSize={100}>
          <Content>Navigation</Content>
        </SplitterPane>
        <SplitterPane label="Content" minSize={120}>
          <Content>Content</Content>
        </SplitterPane>
        <SplitterPane defaultSize={180} minSize={100}>
          <Content>Details</Content>
        </SplitterPane>
      </Splitter>
    </div>
  ),
};

/**
 * Nest splitters for a grid of panes.
 */
export const Nested: Story = {
  render: () => (
    <div className={frameClass}>
      <Splitter>
        <SplitterPane defaultSize={180} label="Files" minSize={100}>
          <Content>Files</Content>
        </SplitterPane>
        <SplitterPane minSize={160}>
          <Splitter orientation="vertical">
            <SplitterPane label="Editor" minSize={80}>
              <Content>Editor</Content>
            </SplitterPane>
            <SplitterPane defaultSize={100} minSize={60}>
              <Content>Terminal</Content>
            </SplitterPane>
          </Splitter>
        </SplitterPane>
      </Splitter>
    </div>
  ),
};

function ControlledSplitter(): React.JSX.Element {
  const [size, setSize] = useState<SplitterSize>(220);
  return (
    <VStack gap={3}>
      <Button
        label="Reset sidebar"
        onClick={() => {
          setSize(220);
        }}
      />
      <div className={frameClass}>
        <Splitter>
          <SplitterPane
            label="Sidebar"
            maxSize="60%"
            minSize={140}
            onSizeChange={setSize}
            size={size}>
            <Content>{`${size} pixels wide`}</Content>
          </SplitterPane>
          <SplitterPane>
            <Content>Content</Content>
          </SplitterPane>
        </Splitter>
      </div>
    </VStack>
  );
}

/**
 * Pass `size` and `onSizeChange` to own a pane's size, for example to save it
 * or reset it.
 */
export const Controlled: Story = {
  render: () => <ControlledSplitter />,
};

/**
 * In a `Layout`, the splitter goes in the `content` slot.
 */
export const InLayout: Story = {
  render: () => (
    <div className={frameClass}>
      <Layout
        content={
          <Splitter>
            <SplitterPane defaultSize="35%" label="Messages" minSize={140}>
              <Content>Messages</Content>
            </SplitterPane>
            <SplitterPane minSize={140}>
              <Content>Conversation</Content>
            </SplitterPane>
          </Splitter>
        }
        header={<LayoutHeader title="Inbox" />}
      />
    </div>
  ),
};
