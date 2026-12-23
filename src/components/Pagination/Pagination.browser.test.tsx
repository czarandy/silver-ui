import {render, screen} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {Pagination} from 'components/Pagination/Pagination';

function HashPagination() {
  const [page, setPage] = useState(2);
  return (
    <Pagination
      getPageHref={targetPage => `#page-${targetPage}`}
      onChange={setPage}
      page={page}
      totalPages={3}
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
      render(<HashPagination />);
      const name = `Go to ${direction} page`;

      screen.getByRole('link', {name}).focus();
      await userEvent.keyboard('{Enter}');

      const control = await screen.findByRole('button', {name});
      expect(control).toHaveFocus();
      expect(window.location.hash).toBe(hash);
    },
  );
});
