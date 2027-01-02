import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Heading} from 'components/Text/Heading';

describe('Heading', () => {
  it.each([0, 1, 2])(
    'restores the default weight when the override is removed with maxLines=%i',
    maxLines => {
      const {rerender} = render(
        <Heading level={2} maxLines={maxLines} weight="bold">
          Section
        </Heading>,
      );

      expect(screen.getByRole('heading', {name: 'Section'})).toHaveClass(
        'silver-fw_bold',
      );
      rerender(
        <Heading level={2} maxLines={maxLines}>
          Section
        </Heading>,
      );
      const heading = screen.getByRole('heading', {name: 'Section'});
      expect(heading).toHaveClass('silver-fw_semibold');
      expect(heading).not.toHaveClass('silver-fw_bold');
    },
  );

  it.each([0, 1, 2])(
    'applies an explicit weight while preserving semantic and visual levels with maxLines=%i',
    maxLines => {
      render(
        <Heading
          accessibilityLevel={4}
          level={2}
          maxLines={maxLines}
          weight="normal">
          Section
        </Heading>,
      );

      const heading = screen.getByRole('heading', {level: 4, name: 'Section'});
      expect(heading).toHaveProperty('tagName', 'H4');
      expect(heading).toHaveClass('silver-fw_normal', 'silver-fs_3xl');
      expect(heading).not.toHaveClass('silver-fw_semibold');
      expect(heading).not.toHaveAttribute('weight');
      expect(heading).not.toHaveAttribute('aria-level');
    },
  );

  it.each([1, 2, 3, 4, 5, 6] as const)(
    'preserves the default semibold weight and semantic level %i',
    level => {
      render(<Heading level={level}>Section</Heading>);

      expect(screen.getByRole('heading', {level, name: 'Section'})).toHaveClass(
        'silver-fw_semibold',
      );
    },
  );

  it('renders the semantic heading for the requested level', () => {
    render(<Heading level={1}>Page title</Heading>);
    expect(
      screen.getByRole('heading', {level: 1, name: 'Page title'}),
    ).toBeInTheDocument();
  });

  it('renders all heading levels', () => {
    const {rerender} = render(<Heading level={2}>Section</Heading>);
    expect(screen.getByRole('heading', {level: 2})).toHaveProperty(
      'tagName',
      'H2',
    );

    rerender(<Heading level={6}>Subsection</Heading>);
    expect(screen.getByRole('heading', {level: 6})).toHaveProperty(
      'tagName',
      'H6',
    );
  });

  it('renders the element for accessibilityLevel while keeping level typography', () => {
    render(
      <>
        <Heading accessibilityLevel={3} level={2}>
          Sidebar section
        </Heading>
        <Heading data-testid="typography-reference" level={2}>
          Reference
        </Heading>
      </>,
    );

    const heading = screen.getByRole('heading', {level: 3});
    expect(heading).toHaveTextContent('Sidebar section');
    expect(heading).toHaveProperty('tagName', 'H3');
    expect(heading).toHaveClass(
      ...screen.getByTestId('typography-reference').classList,
    );
  });

  it('renders the element for accessibilityLevel when truncating', () => {
    render(
      <Heading accessibilityLevel={2} level={3} maxLines={1}>
        Truncated section
      </Heading>,
    );

    const heading = screen.getByRole('heading', {level: 2});
    expect(heading).toHaveProperty('tagName', 'H2');
    expect(screen.queryByRole('heading', {level: 3})).not.toBeInTheDocument();
  });

  it('does not set aria-level, which browsers ignore on native headings', () => {
    render(
      <Heading accessibilityLevel={2} level={3}>
        Section
      </Heading>,
    );
    expect(screen.getByText('Section')).not.toHaveAttribute('aria-level');
  });

  it('sets line clamp style for multiline truncation', () => {
    render(
      <Heading data-testid="heading" level={3} maxLines={2}>
        A very long heading
      </Heading>,
    );
    expect(screen.getByTestId('heading')).toHaveStyle('-webkit-line-clamp: 2');
  });

  it('forwards ref', () => {
    const ref = vi.fn<(element: HTMLHeadingElement | null) => void>();
    render(
      <Heading level={2} ref={ref}>
        Ref heading
      </Heading>,
    );
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLHeadingElement));
  });

  it('renders the level element when accessibilityLevel equals level', () => {
    render(
      <Heading accessibilityLevel={2} level={2}>
        Same level
      </Heading>,
    );

    const heading = screen.getByRole('heading', {level: 2});
    expect(heading).toHaveProperty('tagName', 'H2');
    expect(heading).not.toHaveAttribute('aria-level');
  });

  it('merges custom className with recipe classes', () => {
    render(
      <Heading className="custom" data-testid="heading" level={1}>
        Styled
      </Heading>,
    );
    expect(screen.getByTestId('heading')).toHaveClass('custom');
  });

  it('forwards inline styles', () => {
    render(
      <Heading data-testid="heading" level={1} style={{marginTop: '8px'}}>
        Styled
      </Heading>,
    );
    expect(screen.getByTestId('heading')).toHaveStyle({marginTop: '8px'});
  });

  it('throws on negative maxLines in development', () => {
    expect(() =>
      render(
        <Heading level={1} maxLines={-1}>
          Negative
        </Heading>,
      ),
    ).toThrow('maxLines must be a non-negative integer');
  });

  it('forwards native HTML attributes', () => {
    render(
      <Heading data-testid="heading" id="my-heading" level={1}>
        Attrs
      </Heading>,
    );
    expect(screen.getByTestId('heading')).toHaveAttribute('id', 'my-heading');
  });

  it('applies wordBreak without truncation', () => {
    render(
      <>
        <Heading data-testid="break-word" level={2} wordBreak="break-word">
          https://example.com/an/extremely/long/unbroken/path
        </Heading>
        <Heading data-testid="break-all" level={2} wordBreak="break-all">
          unbroken-token
        </Heading>
      </>,
    );

    expect(screen.getByTestId('break-word')).toHaveClass(
      'silver-wb_normal',
      'silver-ov-wrap_break-word',
    );
    expect(screen.getByTestId('break-all')).toHaveClass('silver-wb_break-all');
  });
});
