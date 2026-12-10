import {render, screen} from '@testing-library/react';
import {Check} from 'lucide-react';
import {describe, expect, it} from 'vitest';
import {Badge} from 'components/Badge/Badge';
import {Grid} from 'components/Grid/Grid';
import {VStack} from 'components/Stack/VStack';

describe('Badge sizing', () => {
  it.each([
    [
      'Grid',
      <Grid columns={2} key="grid" style={{width: 400}}>
        <Badge data-testid="layout-badge" icon={Check} label="Active" />
      </Grid>,
    ],
    [
      'VStack',
      <VStack key="vstack" style={{width: 400}}>
        <Badge data-testid="layout-badge" icon={Check} label="Active" />
      </VStack>,
    ],
  ])('keeps its inline width as a direct child of %s', (_layout, content) => {
    render(
      <>
        <Badge data-testid="inline-badge" icon={Check} label="Active" />
        {content}
      </>,
    );

    const inlineWidth = screen
      .getByTestId('inline-badge')
      .getBoundingClientRect().width;
    const layoutWidth = screen
      .getByTestId('layout-badge')
      .getBoundingClientRect().width;

    expect(layoutWidth).toBeCloseTo(inlineWidth, 0);
  });

  it('allows a caller to set a full-width badge with className', () => {
    render(
      <>
        <style>{'.full-width-badge { width: 100%; }'}</style>
        <VStack style={{width: 400}}>
          <Badge className="full-width-badge" data-testid="badge" label={3} />
        </VStack>
      </>,
    );

    expect(screen.getByTestId('badge').getBoundingClientRect().width).toBe(400);
  });
});
