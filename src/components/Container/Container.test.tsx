import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Container} from 'components/Container/Container';

describe('Container', () => {
  it('renders its children in a div', () => {
    render(
      <Container data-testid="container" maxWidth={640}>
        Content
      </Container>,
    );

    const container = screen.getByTestId('container');
    expect(container.tagName).toBe('DIV');
    expect(container).toHaveTextContent('Content');
  });

  it.each([
    [640, '640px'],
    ['60ch', '60ch'],
  ])('applies a maxWidth of %s', (maxWidth, expected) => {
    render(
      <Container data-testid="container" maxWidth={maxWidth}>
        Content
      </Container>,
    );

    expect(screen.getByTestId('container')).toHaveStyle({maxWidth: expected});
  });

  it('has no padding by default and resolves edge > axis > uniform', () => {
    const {rerender} = render(
      <Container data-testid="container" maxWidth={640}>
        Content
      </Container>,
    );
    const container = screen.getByTestId('container');
    expect(container.className).not.toMatch(/silver-p/);

    rerender(
      <Container
        data-testid="container"
        maxWidth={640}
        padding={2}
        paddingBlockEnd={8}
        paddingInline={6}>
        Content
      </Container>,
    );
    expect(container).toHaveClass(
      'silver-pbs_2',
      'silver-pbe_8',
      'silver-ps_6',
      'silver-pe_6',
    );
  });

  it('renders the requested element and forwards its props', () => {
    const ref = vi.fn<(element: HTMLElement | null) => void>();
    render(
      <Container
        aria-label="Settings"
        as="main"
        className="custom"
        maxWidth={640}
        ref={ref}
        style={{color: 'red'}}>
        Content
      </Container>,
    );

    const main = screen.getByRole('main', {name: 'Settings'});
    expect(main).toHaveClass('custom');
    expect(main).toHaveStyle({color: 'rgb(255, 0, 0)', maxWidth: '640px'});
    expect(ref).toHaveBeenCalledWith(main);
  });
});
