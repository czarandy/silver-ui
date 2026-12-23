import {render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Pagination} from 'components/Pagination/Pagination';

function HashPagination({
  initialPage,
  totalPages,
}: {
  initialPage: number;
  totalPages: number;
}) {
  const [page, setPage] = useState(initialPage);
  return (
    <Pagination
      getPageHref={targetPage => `#page-${targetPage}`}
      onChange={setPage}
      page={page}
      totalPages={totalPages}
    />
  );
}

describe('Pagination links', () => {
  it.each([
    ['previous', '#page-1'],
    ['next', '#page-3'],
  ])(
    'navigates and keeps focus when %s reaches the boundary',
    async (direction, hash) => {
      render(<HashPagination initialPage={2} totalPages={3} />);
      const name = `Go to ${direction} page`;

      screen.getByRole('link', {name}).focus();
      await userEvent.keyboard('{Enter}');

      const control = await screen.findByRole('button', {name});
      expect(control).toHaveFocus();
      expect(window.location.hash).toBe(hash);
    },
  );

  it.each([
    ['previous', '#page-4'],
    ['next', '#page-6'],
  ])(
    'navigates one page with %s when onChange updates the page',
    async (direction, hash) => {
      render(<HashPagination initialPage={5} totalPages={10} />);
      const name = `Go to ${direction} page`;

      await userEvent.click(screen.getByRole('link', {name}));

      await waitFor(() => expect(window.location.hash).toBe(hash));
    },
  );
});
