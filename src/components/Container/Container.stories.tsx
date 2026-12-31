import type {Meta, StoryObj} from '@storybook/react-vite';
import {Card} from 'components/Card';
import {Container} from 'components/Container/Container';
import {VStack} from 'components/Stack';
import {Heading, Text} from 'components/Text';
import {css} from 'styled-system/css';

const meta: Meta<typeof Container> = {
  title: 'Components/Container',
  component: Container,
  args: {
    maxWidth: 480,
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

const surfaceStyle = css({bg: 'bg.subtle', borderRadius: 'md'});

export const Basic: Story = {
  render: args => (
    <Container {...args}>
      <Card>
        <Text type="body">
          This card stops growing at the container&apos;s maximum width and
          stays centered.
        </Text>
      </Card>
    </Container>
  ),
};

export const Widths: Story = {
  render: () => (
    <VStack gap={4}>
      <Container className={surfaceStyle} maxWidth={320} padding={4}>
        <Text type="body">320 pixels</Text>
      </Container>
      <Container className={surfaceStyle} maxWidth="60ch" padding={4}>
        <Text type="body">60 characters</Text>
      </Container>
      <Container className={surfaceStyle} maxWidth={960} padding={4}>
        <Text type="body">960 pixels</Text>
      </Container>
    </VStack>
  ),
};

export const PageSection: Story = {
  render: () => (
    <Container
      aria-labelledby="container-profile"
      as="section"
      maxWidth={640}
      paddingBlock={8}
      paddingInline={4}>
      <VStack gap={4}>
        <Heading id="container-profile" level={2}>
          Profile
        </Heading>
        <Text type="body">
          Inline padding keeps the content off the screen edges once the page is
          narrower than the container.
        </Text>
      </VStack>
    </Container>
  ),
};
