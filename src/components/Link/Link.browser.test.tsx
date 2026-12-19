import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Link, type LinkDisplay} from 'components/Link/Link';

// Real-layout tests for line wrapping. jsdom has no layout, so it cannot show
// where a link breaks across lines.

const TEXT = 'Business Associate Agreement';
const URL_LABEL = `https://example.com/${'a'.repeat(128)}z`;

function renderInWidth(width: number, display: LinkDisplay): void {
  render(
    <p style={{fontSize: 16, width}}>
      I agree to the{' '}
      <Link display={display} href="https://example.com" isExternalLink>
        {TEXT}
      </Link>{' '}
      and acknowledge it.
    </p>,
  );
}

function renderUrlLink(display: LinkDisplay, isExternalLink: boolean): void {
  render(
    <p style={{fontSize: 16, width: 200}}>
      <Link display={display} href={URL_LABEL} isExternalLink={isExternalLink}>
        {URL_LABEL}
      </Link>
    </p>,
  );
}

function lineCount(element: HTMLElement): number {
  return element.getClientRects().length;
}

function lastCharacterTop(link: HTMLElement, label: string): number {
  const last = label.slice(-1);
  const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node != null; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    if (text.endsWith(last)) {
      const range = document.createRange();
      range.setStart(node, text.length - 1);
      range.setEnd(node, text.length);
      return range.getBoundingClientRect().top;
    }
  }
  throw new Error('Last character not found');
}

function iconTop(link: HTMLElement): number {
  // eslint-disable-next-line testing-library/no-node-access -- no testing-library query for an aria-hidden icon
  const icon = link.querySelector('[aria-hidden="true"]');
  if (icon == null) {
    throw new Error('External link icon not found');
  }
  return icon.getBoundingClientRect().top;
}

describe('Link display', () => {
  it('allows a rich label to shrink inside a flex link', () => {
    render(
      <p style={{width: 180}}>
        <Link href={URL_LABEL} isExternalLink>
          <strong>{URL_LABEL}</strong>
        </Link>
      </p>,
    );
    const paragraph = screen.getByRole('paragraph');
    expect(paragraph.scrollWidth).toBe(paragraph.clientWidth);
    expect(
      screen.getByText(URL_LABEL).getBoundingClientRect().height,
    ).toBeGreaterThan(32);
  });
  it('keeps copied text on the same line after an inline external link', () => {
    renderInWidth(600, 'inline');
    const selection = window.getSelection();
    if (selection == null) {
      throw new Error('Expected a browser selection');
    }
    try {
      selection.selectAllChildren(screen.getByRole('paragraph'));
      // Ignore the space separating the accessible suffix, but preserve newlines.
      expect(selection.toString().replace(/ +/g, ' ')).toBe(
        `I agree to the ${TEXT} and acknowledge it.`,
      );
    } finally {
      selection.removeAllRanges();
    }
  });

  it('wraps an inline link with the surrounding text', () => {
    renderInWidth(200, 'inline');

    expect(lineCount(screen.getByRole('link'))).toBeGreaterThan(1);
  });

  describe.each<LinkDisplay>(['inline-flex', 'inline'])('%s', display => {
    it.each([false, true])(
      'wraps a long URL in a narrow container (external: %s)',
      isExternalLink => {
        renderUrlLink(display, isExternalLink);

        const paragraph = screen.getByRole('paragraph');
        const link = screen.getByRole('link');
        expect(paragraph.scrollWidth).toBe(paragraph.clientWidth);
        const range = document.createRange();
        range.selectNodeContents(link);
        expect(range.getBoundingClientRect().height).toBeGreaterThan(32);
      },
    );
  });

  it.each<LinkDisplay>(['inline-flex', 'inline'])(
    'keeps the icon beside the last line of a wrapped %s URL',
    display => {
      renderUrlLink(display, true);

      const link = screen.getByRole('link');
      expect(
        Math.abs(iconTop(link) - lastCharacterTop(link, URL_LABEL)),
      ).toBeLessThan(8);
    },
  );

  it('never leaves the external icon alone on a line', () => {
    // Sweep widths so some put the line break exactly where the icon would
    // no longer fit beside the last word.
    renderInWidth(120, 'inline');
    const link = screen.getByRole('link');
    const paragraph = screen.getByRole('paragraph');
    for (let width = 120; width <= 400; width += 2) {
      paragraph.style.width = `${width}px`;

      expect(
        Math.abs(iconTop(link) - lastCharacterTop(link, TEXT)),
        `at ${width}px`,
      ).toBeLessThan(8);
    }
  });
});
