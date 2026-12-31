import {render, screen} from '@testing-library/react';
import type {CSSProperties, ReactNode} from 'react';
import {describe, expect, it} from 'vitest';
import {Container} from 'components/Container/Container';

const parents: [string, CSSProperties][] = [
  ['block', {}],
  ['flex row', {display: 'flex'}],
  ['flex column', {display: 'flex', flexDirection: 'column'}],
  ['grid', {display: 'grid', gridTemplateColumns: '1fr'}],
];

function measure(
  parentStyle: CSSProperties,
  width: number,
  children: ReactNode,
) {
  render(
    <div data-testid="parent" style={{...parentStyle, width}}>
      <Container data-testid="container" maxWidth={400} padding={4}>
        {children}
      </Container>
    </div>,
  );
  const parent = screen.getByTestId('parent').getBoundingClientRect();
  const container = screen.getByTestId('container').getBoundingClientRect();
  return {left: container.left - parent.left, width: container.width};
}

describe('Container geometry', () => {
  it.each(parents)(
    'centers short content at maxWidth in a %s parent',
    (_, style) => {
      expect(measure(style, 600, 'Hi')).toEqual({left: 100, width: 400});
    },
  );

  it.each(parents)('fits wide content to a narrower %s parent', (_, style) => {
    const wide = (
      <div style={{overflow: 'auto'}}>
        <div style={{width: 1000}}>Wide</div>
      </div>
    );
    expect(measure(style, 300, wide)).toEqual({left: 0, width: 300});
  });
});
