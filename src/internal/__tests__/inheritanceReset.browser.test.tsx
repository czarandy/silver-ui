import {render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {Alert} from 'components/Alert/Alert';
import {Button} from 'components/Button';
import {Dialog} from 'components/Dialog';
import {Drawer} from 'components/Drawer';
import {Lightbox} from 'components/Lightbox';
import {Popover} from 'components/Popover/Popover';
import {Text} from 'components/Text';
import {Toast} from 'components/Toast/Toast';
import {MobileNav} from 'internal/MobileNav';
import {surfaceThemeProperties} from 'internal/inheritanceResetStyles';

// Alert and Toast retint the Text and Button inside them through inherited
// custom properties. A surface opened from one of them is still its DOM
// descendant, so it has to reset every one of those properties to render with
// the theme's own colors.

const STYLE_PROPERTIES = [
  'color',
  'backgroundColor',
  'borderColor',
  'boxShadow',
] as const;

// Includes the custom properties themselves, which also covers the ones read
// only in states a test does not render, such as the focus ring color.
function getStyles(element: Element): Record<string, string> {
  const style = getComputedStyle(element);
  const entries: [string, string][] = [
    ...STYLE_PROPERTIES.map((property): [string, string] => [
      property,
      style[property],
    ]),
    ...surfaceThemeProperties.map((property): [string, string] => [
      property,
      style.getPropertyValue(property),
    ]),
  ];
  return Object.fromEntries(entries);
}

// Computed colors of the Text and each Button variant rendered by Contents.
function getContentStyles(prefix: string): Record<string, unknown> {
  return {
    text: getStyles(screen.getByText(`${prefix} text`)),
    ...Object.fromEntries(
      ['primary', 'outline', 'secondary'].map(variant => [
        variant,
        getStyles(screen.getByRole('button', {name: `${prefix} ${variant}`})),
      ]),
    ),
  };
}

function Contents({prefix}: {prefix: string}): React.JSX.Element {
  return (
    <>
      <Text>{prefix} text</Text>
      <Button label={`${prefix} primary`} variant="primary" />
      <Button label={`${prefix} outline`} variant="outline" />
      <Button label={`${prefix} secondary`} variant="secondary" />
    </>
  );
}

const hosts = {
  Alert: (children: ReactNode) => (
    <Alert endContent={children} status="error" title="Something went wrong" />
  ),
  Toast: (children: ReactNode) => (
    <Toast
      autoHideDuration={5000}
      body="Upload failed"
      endContent={children}
      isAutoHide={false}
      onDismiss={vi.fn()}
      type="info"
    />
  ),
};

const PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const surfaces = {
  Dialog: (children: ReactNode) => (
    <Dialog isOpen label="Surface" onOpenChange={vi.fn()}>
      {children}
    </Dialog>
  ),
  Drawer: (children: ReactNode) => (
    <Drawer isOpen label="Surface" onOpenChange={vi.fn()}>
      {children}
    </Drawer>
  ),
  Lightbox: (children: ReactNode) => (
    <Lightbox
      isOpen
      media={{alt: 'Surface media', caption: children, src: PIXEL}}
      onOpenChange={vi.fn()}
    />
  ),
  MobileNav: (children: ReactNode) => (
    <MobileNav isOpen label="Surface" onOpenChange={vi.fn()}>
      {children}
    </MobileNav>
  ),
  Popover: (children: ReactNode) => (
    <Popover content={children} isOpen label="Surface">
      <Button label="Open" />
    </Popover>
  ),
};

describe.each(Object.entries(hosts))('a surface opened from %s', (_, host) => {
  it.each(Object.entries(surfaces))(
    '%s renders Text and Button with theme colors',
    (_, surface) => {
      render(
        <>
          <div>
            <Contents prefix="Theme" />
          </div>
          {host(surface(<Contents prefix="Surface" />))}
        </>,
      );

      expect(getContentStyles('Surface')).toEqual(getContentStyles('Theme'));
    },
  );
});

describe.each(Object.entries(surfaces))('%s', (name, surface) => {
  it('resets text properties inherited from its DOM ancestry', () => {
    render(
      <div
        style={{
          fontStyle: 'italic',
          fontWeight: 700,
          textAlign: 'center',
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
        }}>
        {surface(<span>Surface text</span>)}
      </div>,
    );

    const style = getComputedStyle(screen.getByText('Surface text'));
    expect({
      fontStyle: style.fontStyle,
      fontWeight: style.fontWeight,
      textAlign: style.textAlign,
      textTransform: style.textTransform,
      whiteSpace: style.whiteSpace,
    }).toEqual({
      fontStyle: 'normal',
      fontWeight: '400',
      // Lightbox centers its caption itself.
      textAlign: name === 'Lightbox' ? 'center' : 'start',
      textTransform: 'none',
      whiteSpace: 'normal',
    });
  });
});
