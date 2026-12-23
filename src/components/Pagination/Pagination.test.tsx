import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import {useState} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {LinkProvider, type LinkComponentProps} from 'components/Link';
import {Pagination} from 'components/Pagination/Pagination';
import {SizeContext} from 'internal/SizeContext';

describe('Pagination', () => {
  it('inherits the ambient size', () => {
    render(
      <SizeContext value="lg">
        <Pagination onChange={() => {}} page={1} totalPages={2} />
      </SizeContext>,
    );

    expect(screen.getByRole('button', {name: 'Go to next page'})).toHaveClass(
      'silver-h_component.lg',
    );
  });

  it('renders a navigation landmark', () => {
    render(<Pagination onChange={() => {}} page={1} totalPages={5} />);
    expect(
      screen.getByRole('navigation', {name: 'Pagination'}),
    ).toBeInTheDocument();
  });

  it('mirrors previous and next chevrons in RTL', () => {
    render(
      <div dir="rtl">
        <Pagination onChange={() => {}} page={3} totalPages={5} />
      </div>,
    );

    const previousButton = screen.getByRole('button', {
      name: 'Go to previous page',
    });
    const nextButton = screen.getByRole('button', {name: 'Go to next page'});
    // eslint-disable-next-line testing-library/no-node-access -- verifying the directional class on the rendered icon
    const previousIcon = previousButton.querySelector('svg');
    // eslint-disable-next-line testing-library/no-node-access -- verifying the directional class on the rendered icon
    const nextIcon = nextButton.querySelector('svg');

    expect(previousIcon).toHaveClass(
      'lucide-chevron-left',
      'rtl:silver-trf_scaleX(-1)',
    );
    expect(nextIcon).toHaveClass(
      'lucide-chevron-right',
      'rtl:silver-trf_scaleX(-1)',
    );
  });

  it('renders page buttons and marks the current page', () => {
    render(<Pagination onChange={() => {}} page={3} totalPages={5} />);
    expect(
      screen.getByRole('button', {name: 'Page 3, current page'}),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('button', {name: 'Go to page 1'}),
    ).not.toHaveAttribute('aria-current');
  });

  it('shows visible page numbers as button text', () => {
    render(<Pagination onChange={() => {}} page={1} totalPages={3} />);
    const btn = screen.getByRole('button', {name: 'Go to page 2'});
    expect(btn).toHaveTextContent('2');
  });

  it('calls onChange when selecting a page', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination onChange={onChange} page={1} totalPages={5} />);

    await user.click(screen.getByRole('button', {name: 'Go to page 3'}));
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('does not call onChange when clicking the current page', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination onChange={onChange} page={3} totalPages={5} />);

    await user.click(
      screen.getByRole('button', {name: 'Page 3, current page'}),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('disables previous and next buttons at boundaries', () => {
    const {rerender} = render(
      <Pagination onChange={() => {}} page={1} totalPages={5} />,
    );
    expect(
      screen.getByRole('button', {name: 'Go to previous page'}),
    ).toBeDisabled();

    rerender(<Pagination onChange={() => {}} page={5} totalPages={5} />);
    expect(
      screen.getByRole('button', {name: 'Go to next page'}),
    ).toBeDisabled();
  });

  it('renders count variant', () => {
    render(
      <Pagination
        onChange={() => {}}
        page={5}
        pageSize={10}
        totalItems={45}
        variant="count"
      />,
    );
    expect(screen.getByText('41-45 of 45')).toBeInTheDocument();
  });

  it('renders compact variant', () => {
    render(
      <Pagination
        onChange={() => {}}
        page={3}
        totalPages={10}
        variant="compact"
      />,
    );
    expect(screen.getByText('Page 3 of 10')).toBeInTheDocument();
  });

  it('returns null for empty totals', () => {
    render(<Pagination onChange={() => {}} page={1} totalItems={0} />);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('disables all controls when isDisabled is true', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Pagination isDisabled onChange={onChange} page={3} totalPages={5} />,
    );

    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }

    await user.click(screen.getByRole('button', {name: 'Go to page 4'}));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('enables next button when hasMore is true without totalPages', () => {
    render(<Pagination hasMore onChange={() => {}} page={1} variant="none" />);
    expect(screen.getByRole('button', {name: 'Go to next page'})).toBeEnabled();
  });

  it('disables next button when hasMore is false without totalPages', () => {
    render(
      <Pagination
        hasMore={false}
        onChange={() => {}}
        page={1}
        variant="none"
      />,
    );
    expect(
      screen.getByRole('button', {name: 'Go to next page'}),
    ).toBeDisabled();
  });

  it('derives totalPages from totalItems and pageSize', () => {
    render(
      <Pagination onChange={() => {}} page={1} pageSize={10} totalItems={45} />,
    );
    expect(
      screen.getByRole('button', {name: 'Go to page 5'}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Go to page 6'}),
    ).not.toBeInTheDocument();
  });

  it('wires siblingCount to page range', () => {
    render(
      <Pagination
        onChange={() => {}}
        page={10}
        siblingCount={2}
        totalPages={20}
      />,
    );
    expect(
      screen.getByRole('button', {name: 'Go to page 8'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Go to page 12'}),
    ).toBeInTheDocument();
  });

  it('renders none variant with only prev/next buttons', () => {
    render(
      <Pagination onChange={() => {}} page={3} totalPages={5} variant="none" />,
    );
    expect(
      screen.getByRole('button', {name: 'Go to previous page'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Go to next page'}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: /Go to page/}),
    ).not.toBeInTheDocument();
  });

  it('clamps page above totalPages', () => {
    render(<Pagination onChange={() => {}} page={10} totalPages={5} />);
    expect(
      screen.getByRole('button', {name: 'Page 5, current page'}),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('button', {name: 'Go to next page'}),
    ).toBeDisabled();
  });

  it('clamps page below 1', () => {
    render(<Pagination onChange={() => {}} page={0} totalPages={5} />);
    expect(
      screen.getByRole('button', {name: 'Page 1, current page'}),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('button', {name: 'Go to previous page'}),
    ).toBeDisabled();
  });

  it('supports keyboard activation of page buttons', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination onChange={onChange} page={1} totalPages={5} />);

    const pageButton = screen.getByRole('button', {name: 'Go to page 3'});
    pageButton.focus();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('forwards ref to the navigation element', () => {
    const ref: React.RefObject<HTMLElement | null> = {current: null};
    render(
      <Pagination onChange={() => {}} page={1} ref={ref} totalPages={5} />,
    );
    expect(ref.current).toBe(
      screen.getByRole('navigation', {name: 'Pagination'}),
    );
  });

  it('applies className to the navigation element', () => {
    render(
      <Pagination
        className="custom-class"
        onChange={() => {}}
        page={1}
        totalPages={5}
      />,
    );
    expect(screen.getByRole('navigation')).toHaveClass('custom-class');
  });

  it('applies style to the navigation element', () => {
    render(
      <Pagination
        onChange={() => {}}
        page={1}
        style={{marginTop: '16px'}}
        totalPages={5}
      />,
    );
    expect(screen.getByRole('navigation')).toHaveStyle({marginTop: '16px'});
  });

  it('calls onChange with page - 1 when clicking previous', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination onChange={onChange} page={3} totalPages={5} />);

    await user.click(screen.getByRole('button', {name: 'Go to previous page'}));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('calls onChange with page + 1 when clicking next', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination onChange={onChange} page={3} totalPages={5} />);

    await user.click(screen.getByRole('button', {name: 'Go to next page'}));
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('uses custom label for the navigation landmark', () => {
    render(
      <Pagination
        label="Results pagination"
        onChange={() => {}}
        page={1}
        totalPages={5}
      />,
    );
    expect(
      screen.getByRole('navigation', {name: 'Results pagination'}),
    ).toBeInTheDocument();
  });

  it('applies data-testid to the navigation element', () => {
    render(
      <Pagination
        data-testid="my-pagination"
        onChange={() => {}}
        page={1}
        totalPages={5}
      />,
    );
    expect(screen.getByTestId('my-pagination')).toBe(
      screen.getByRole('navigation'),
    );
  });

  it('clamps negative siblingCount to zero', () => {
    render(
      <Pagination
        onChange={() => {}}
        page={5}
        siblingCount={-3}
        totalPages={10}
      />,
    );
    expect(
      screen.getByRole('button', {name: 'Go to page 1'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Go to page 10'}),
    ).toBeInTheDocument();
  });

  it('guards pageSize of zero by treating it as 1', () => {
    render(
      <Pagination
        onChange={() => {}}
        page={1}
        pageSize={0}
        totalItems={45}
        variant="count"
      />,
    );
    expect(screen.getByText('1-1 of 45')).toBeInTheDocument();
  });
});

describe('Pagination with getPageHref', () => {
  const getPageHref = (page: number) => `?page=${page}`;

  // jsdom does not implement navigation, so cancel it after React's handlers
  // have run, recording whether the component had already done so.
  const wasPrevented = vi.fn();
  const cancelNavigation = (event: MouseEvent) => {
    wasPrevented(event.defaultPrevented);
    event.preventDefault();
  };

  beforeEach(() => {
    wasPrevented.mockClear();
    window.addEventListener('click', cancelNavigation);
  });

  afterEach(() => {
    window.removeEventListener('click', cancelNavigation);
  });

  function StatefulPagination() {
    const [page, setPage] = useState(2);
    return (
      <Pagination
        getPageHref={getPageHref}
        onChange={setPage}
        page={page}
        totalPages={3}
      />
    );
  }

  it('renders every control as a link to its page', () => {
    render(
      <Pagination
        getPageHref={getPageHref}
        onChange={() => {}}
        page={5}
        totalPages={10}
      />,
    );

    expect(
      screen
        .getAllByRole('link')
        .map(link => [
          link.getAttribute('aria-label'),
          link.getAttribute('href'),
        ]),
    ).toEqual([
      ['Go to previous page', '?page=4'],
      ['Go to page 1', '?page=1'],
      ['Go to page 4', '?page=4'],
      ['Page 5, current page', '?page=5'],
      ['Go to page 6', '?page=6'],
      ['Go to page 10', '?page=10'],
      ['Go to next page', '?page=6'],
    ]);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: 'Page 5, current page'}),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('passes pageSize only when it is set', () => {
    const getHref = vi.fn(getPageHref);
    const {rerender} = render(
      <Pagination
        getPageHref={getHref}
        onChange={() => {}}
        page={1}
        totalPages={2}
      />,
    );
    expect(getHref).toHaveBeenCalledWith(2, undefined);

    getHref.mockClear();
    rerender(
      <Pagination
        getPageHref={getHref}
        onChange={() => {}}
        page={1}
        pageSize={25}
        totalPages={2}
      />,
    );
    expect(getHref).toHaveBeenCalledWith(2, 25);
    // Page 0 does not exist, so no URL is requested for it.
    expect(getHref).not.toHaveBeenCalledWith(0, 25);
  });

  it('uses the LinkProvider component', () => {
    function RouterLink({children, to, ...props}: LinkComponentProps) {
      return (
        <a {...props} data-router-to={to}>
          {children}
        </a>
      );
    }
    render(
      <LinkProvider component={RouterLink}>
        <Pagination
          getPageHref={getPageHref}
          onChange={() => {}}
          page={1}
          totalPages={2}
        />
      </LinkProvider>,
    );

    expect(screen.getByRole('link', {name: 'Go to page 2'})).toHaveAttribute(
      'data-router-to',
      '?page=2',
    );
  });

  it('calls onChange without preventing navigation', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Pagination
        getPageHref={getPageHref}
        onChange={onChange}
        page={2}
        totalPages={5}
      />,
    );

    await user.click(screen.getByRole('link', {name: 'Go to page 4'}));
    await user.click(screen.getByRole('link', {name: 'Go to next page'}));
    await user.click(screen.getByRole('link', {name: 'Go to previous page'}));
    await user.click(screen.getByRole('link', {name: 'Page 2, current page'}));

    expect(onChange.mock.calls).toEqual([[4], [3], [1]]);
    expect(wasPrevented.mock.calls).toEqual([
      [false],
      [false],
      [false],
      [false],
    ]);
  });

  it.each(['Meta', 'Control', 'Shift', 'Alt'])(
    'leaves %s-clicks to the browser',
    async key => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <Pagination
          getPageHref={getPageHref}
          onChange={onChange}
          page={1}
          totalPages={5}
        />,
      );

      await user.keyboard(`{${key}>}`);
      await user.click(screen.getByRole('link', {name: 'Go to page 3'}));

      expect(wasPrevented).toHaveBeenCalledExactlyOnceWith(false);
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it.each(['previous', 'next'])(
    'keeps focus on the %s control at the boundary',
    async direction => {
      const user = userEvent.setup();
      render(<StatefulPagination />);
      const name = `Go to ${direction} page`;

      screen.getByRole('link', {name}).focus();
      await user.keyboard('{Enter}');

      const control = screen.getByRole('button', {name});
      expect(control).toHaveFocus();
      expect(control).toHaveAttribute('aria-disabled', 'true');
      expect(control).not.toHaveAttribute('href');
    },
  );

  it('keeps focus when the whole bar is disabled and enabled again', () => {
    const renderPagination = (isDisabled: boolean) => (
      <Pagination
        getPageHref={getPageHref}
        isDisabled={isDisabled}
        onChange={() => {}}
        page={2}
        totalPages={3}
      />
    );
    const {rerender} = render(renderPagination(false));
    screen.getByRole('link', {name: 'Go to page 3'}).focus();

    rerender(renderPagination(true));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Go to page 3'})).toHaveFocus();

    rerender(renderPagination(false));
    expect(screen.getByRole('link', {name: 'Go to page 3'})).toHaveFocus();
  });

  it('does not take focus when a control changes without having it', () => {
    const renderPagination = (page: number) => (
      <>
        <input aria-label="Other" />
        <Pagination
          getPageHref={getPageHref}
          onChange={() => {}}
          page={page}
          totalPages={3}
        />
      </>
    );
    const {rerender} = render(renderPagination(2));
    screen.getByRole('textbox', {name: 'Other'}).focus();

    rerender(renderPagination(1));
    expect(screen.getByRole('textbox', {name: 'Other'})).toHaveFocus();
  });

  it('keeps the tooltip when a disabled control becomes a link', () => {
    const renderPagination = (page: number) => (
      <Pagination
        getPageHref={getPageHref}
        onChange={() => {}}
        page={page}
        totalPages={3}
      />
    );
    const {rerender} = render(renderPagination(1));
    rerender(renderPagination(2));

    expect(
      screen.getByRole('link', {name: 'Go to previous page'}),
    ).toHaveAttribute('aria-describedby');
  });
});
