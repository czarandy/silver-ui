import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type ReactNode} from 'react';
import {Button} from 'components/Button';
import {Card} from 'components/Card';
import {Carousel, type CarouselProps} from 'components/Carousel/Carousel';
import {Heading, Text} from 'components/Text';
import {css} from 'styled-system/css';

type CarouselStoryArgs = Omit<
  CarouselProps,
  'children' | 'index' | 'onIndexChange'
>;

const photos = [
  {
    alt: 'Forest path',
    src: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1200&auto=format&fit=crop',
  },
  {
    alt: 'Mountain lake',
    src: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1200&auto=format&fit=crop',
  },
  {
    alt: 'Desert ridge',
    src: 'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=1200&auto=format&fit=crop',
  },
  {
    alt: 'Misty hills',
    src: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1200&auto=format&fit=crop',
  },
  {
    alt: 'Coastal cliffs',
    src: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop',
  },
];

const features = [
  ['Fast setup', 'Install the package and import the stylesheet once.'],
  ['Themeable', 'Every color, radius, and shadow comes from a token.'],
  ['Accessible', 'Keyboard support and ARIA semantics built in.'],
  ['Temporal dates', 'Date inputs speak Temporal, never Date.'],
  ['Layered CSS', 'Styles live in cascade layers you can override.'],
  ['Tree-shakable', 'Import a single component by its subpath.'],
  ['Typed', 'Strict TypeScript types for every prop.'],
  ['Relay ready', 'Optional hooks for paginated Relay connections.'],
] as const;

const photoClass = css({
  display: 'block',
  w: '100%',
  aspectRatio: 'wide',
  objectFit: 'cover',
  borderRadius: 'md',
});

const frameClass = css({maxW: '720px'});

function renderPhotoSlides(): React.JSX.Element[] {
  return photos.map(photo => (
    <img
      alt={photo.alt}
      className={photoClass}
      draggable={false}
      key={photo.src}
      src={photo.src}
    />
  ));
}

function renderFeatureCards(): React.JSX.Element[] {
  return features.map(([title, body]) => (
    <Card key={title} padding={4}>
      <Text display="block" weight="semibold">
        {title}
      </Text>
      <Text color="secondary" display="block" size="sm">
        {body}
      </Text>
    </Card>
  ));
}

// The carousel is always controlled; most stories just keep the index in state.
function StatefulCarousel({
  children,
  ...args
}: CarouselStoryArgs & {children: ReactNode}): React.JSX.Element {
  const [index, setIndex] = useState(0);
  return (
    <Carousel {...args} index={index} onIndexChange={setIndex}>
      {children}
    </Carousel>
  );
}

const meta = {
  title: 'Components/Carousel',
  args: {
    hasButtons: true,
    hasCounter: false,
    hasEdgeFade: true,
    hasLoop: false,
    hasPagination: false,
    hasSnap: true,
  },
  argTypes: {
    gap: {control: 'select', options: [0, 1, 2, 3, 4, 6]},
    hasButtons: {control: 'boolean'},
    hasCounter: {control: 'boolean'},
    hasEdgeFade: {control: 'boolean'},
    hasLoop: {control: 'boolean'},
    hasPagination: {control: 'boolean'},
    hasSnap: {control: 'boolean'},
    padding: {control: 'select', options: [undefined, 0, 2, 4, 6, 8]},
  },
  decorators: [
    Story => (
      <div className={frameClass}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<CarouselStoryArgs>;

export default meta;
type Story = StoryObj<CarouselStoryArgs>;

/**
 * A row of content-sized cards. The buttons page roughly a view at a time,
 * and each edge fades while more cards lie beyond it.
 */
export const Default: Story = {
  args: {'aria-label': 'Features', slideWidth: 220},
  render: args => (
    <StatefulCarousel {...args}>{renderFeatureCards()}</StatefulCarousel>
  ),
};

/**
 * One full-width slide at a time, with pagination dots and a counter. The
 * dots are a single tab stop; the arrow keys move between them.
 */
export const Gallery: Story = {
  args: {
    'aria-label': 'Landscapes',
    hasCounter: true,
    hasPagination: true,
    slideWidth: 'full',
  },
  render: args => (
    <StatefulCarousel {...args}>{renderPhotoSlides()}</StatefulCarousel>
  ),
};

/**
 * `padding` insets the slides so the neighbors peek in from both sides,
 * hinting that the row scrolls.
 */
export const PeekingNeighbors: Story = {
  args: {
    'aria-label': 'Landscapes',
    gap: 3,
    hasPagination: true,
    padding: 10,
    slideWidth: '85%',
  },
  render: args => (
    <StatefulCarousel {...args}>{renderPhotoSlides()}</StatefulCarousel>
  ),
};

/**
 * With `hasLoop`, Next on the last slide returns to the first and Previous on
 * the first goes to the last.
 */
export const Looping: Story = {
  args: {
    'aria-label': 'Landscapes',
    hasLoop: true,
    hasPagination: true,
    slideWidth: 'full',
  },
  render: args => (
    <StatefulCarousel {...args}>{renderPhotoSlides()}</StatefulCarousel>
  ),
};

function ExternalControlsStory(args: CarouselStoryArgs): React.JSX.Element {
  const [index, setIndex] = useState(2);
  return (
    <div className={css({display: 'flex', flexDirection: 'column', gap: 3})}>
      <div className={css({display: 'flex', alignItems: 'center', gap: 2})}>
        <Button label="First" onClick={() => setIndex(0)} size="sm" />
        <Button
          label="Last"
          onClick={() => setIndex(photos.length - 1)}
          size="sm"
        />
        <Text color="secondary" size="sm">
          Current: {photos[index]?.alt}
        </Text>
      </div>
      <Carousel {...args} index={index} onIndexChange={setIndex}>
        {renderPhotoSlides()}
      </Carousel>
    </div>
  );
}

/**
 * The owner holds the index, so other UI can read and set it. Scrolling or
 * swiping reports the slide that comes to the start edge, and setting `index`
 * from outside scrolls to it.
 */
export const ExternalControls: Story = {
  args: {'aria-label': 'Landscapes', hasPagination: true, slideWidth: 'full'},
  render: args => <ExternalControlsStory {...args} />,
};

/**
 * With `hasSnap={false}` the row scrolls freely and comes to rest anywhere,
 * which suits a strip of thumbnails.
 */
export const FreeScrolling: Story = {
  args: {
    'aria-label': 'Thumbnails',
    gap: 1,
    hasEdgeFade: true,
    hasSnap: false,
    slideWidth: 120,
  },
  render: args => (
    <StatefulCarousel {...args}>
      {[...photos, ...photos].map((photo, photoIndex) => (
        <img
          alt={`${photo.alt} ${photoIndex + 1}`}
          className={photoClass}
          draggable={false}
          // eslint-disable-next-line @eslint-react/no-array-index-key -- the list repeats photos, so the src alone is not unique
          key={`${photo.src}-${photoIndex}`}
          src={photo.src}
        />
      ))}
    </StatefulCarousel>
  ),
};

/**
 * A mouse wheel scrolls the page as usual. Hold Shift while turning the
 * wheel to scroll the carousel sideways instead; trackpads and touch screens
 * scroll it with a horizontal swipe. The carousel never intercepts wheel
 * events, so the browser's native Shift + wheel handling always applies.
 */
export const MouseWheel: Story = {
  args: {'aria-label': 'Features', slideWidth: 220},
  render: args => (
    <div className={css({display: 'flex', flexDirection: 'column', gap: 2})}>
      <Text color="secondary" size="sm">
        Hover the cards and hold Shift while scrolling the mouse wheel.
      </Text>
      <StatefulCarousel {...args}>{renderFeatureCards()}</StatefulCarousel>
    </div>
  ),
};

/**
 * Name the carousel with a visible heading through `aria-labelledby`.
 */
export const LabelledByHeading: Story = {
  args: {hasPagination: true, slideWidth: 220},
  render: args => (
    <div className={css({display: 'flex', flexDirection: 'column', gap: 2})}>
      <Heading id="carousel-heading" level={3}>
        Why silver-ui
      </Heading>
      <StatefulCarousel {...args} aria-labelledby="carousel-heading">
        {renderFeatureCards()}
      </StatefulCarousel>
    </div>
  ),
};

/**
 * Under right-to-left text the first slide sits at the right edge, the
 * chevrons mirror, and the arrow keys follow the reading direction.
 */
export const RightToLeft: Story = {
  args: {
    'aria-label': 'Landscapes',
    hasCounter: true,
    hasPagination: true,
    slideWidth: 'full',
  },
  render: args => (
    <div dir="rtl">
      <StatefulCarousel {...args}>{renderPhotoSlides()}</StatefulCarousel>
    </div>
  ),
};
