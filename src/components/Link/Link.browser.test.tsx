import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Link, type LinkDisplay} from 'components/Link/Link';
import {Text} from 'components/Text';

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
    <div data-testid="container" style={{fontSize: 16, width: 200}}>
      <Link display={display} href={URL_LABEL} isExternalLink={isExternalLink}>
        {URL_LABEL}
      </Link>
    </div>,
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

function iconRect(link: HTMLElement): DOMRect {
  // eslint-disable-next-line testing-library/no-node-access -- no testing-library query for an aria-hidden icon
  const icon = link.querySelector('[aria-hidden="true"]');
  if (icon == null) {
    throw new Error('External link icon not found');
  }
  return icon.getBoundingClientRect();
}

describe('Link display', () => {
  it.each([
    {name: 'strong', label: <strong>{URL_LABEL}</strong>},
    {name: 'code', label: <code>{URL_LABEL}</code>},
    {name: 'text array', label: ['Open ', URL_LABEL]},
    {
      name: 'mixed',
      label: [<strong key="prefix">Open</strong>, ' ', URL_LABEL],
    },
    {
      name: 'fragment',
      label: (
        <>
          <strong>Open</strong> {URL_LABEL}
        </>
      ),
    },
  ])('allows a $name label to shrink inside a flex link', ({label}) => {
    render(
      <div data-testid="container" style={{width: 180}}>
        <Link href={URL_LABEL} isExternalLink>
          {label}
        </Link>
      </div>,
    );
    const container = screen.getByTestId('container');
    expect(container.scrollWidth).toBe(container.clientWidth);
    expect(
      screen.getByRole('link').getBoundingClientRect().height,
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

  it('truncates an inline link with line-clamped text', () => {
    render(
      <Text
        data-testid="text"
        maxLines={2}
        style={{width: 200, lineHeight: '20px'}}>
        Read{' '}
        <Link display="inline" href="/docs">
          {`${TEXT} `.repeat(5)}
        </Link>
      </Text>,
    );

    const text = screen.getByTestId('text');
    expect(text.clientHeight).toBe(40);
    expect(text.scrollHeight).toBeGreaterThan(40);
  });

  describe.each<LinkDisplay>(['inline-flex', 'inline'])('%s', display => {
    it.each([false, true])(
      'wraps a long URL in a narrow container (external: %s)',
      isExternalLink => {
        renderUrlLink(display, isExternalLink);

        const container = screen.getByTestId('container');
        const link = screen.getByRole('link');
        expect(container.scrollWidth).toBe(container.clientWidth);
        const range = document.createRange();
        range.selectNodeContents(link);
        expect(range.getBoundingClientRect().height).toBeGreaterThan(32);
      },
    );
  });

  it.each([TEXT, URL_LABEL])(
    'centers the default external icon on the label block for %s',
    label => {
      render(
        <div style={{width: label === TEXT ? 400 : 200, fontSize: 16}}>
          <Link href={URL_LABEL} isExternalLink>
            {label}
          </Link>
        </div>,
      );
      const icon = iconRect(screen.getByRole('link'));
      const text = screen.getByText(label).getBoundingClientRect();
      expect(
        Math.abs(icon.top + icon.height / 2 - (text.top + text.height / 2)),
      ).toBeLessThanOrEqual(1);
    },
  );

  it('keeps the icon beside the last line of a wrapped inline URL', () => {
    renderUrlLink('inline', true);
    const link = screen.getByRole('link');
    expect(
      Math.abs(iconRect(link).top - lastCharacterTop(link, URL_LABEL)),
    ).toBeLessThan(8);
  });

  it('never leaves the external icon alone on a line', () => {
    // Sweep widths so some put the line break exactly where the icon would
    // no longer fit beside the last word.
    renderInWidth(120, 'inline');
    const link = screen.getByRole('link');
    const paragraph = screen.getByRole('paragraph');
    for (let width = 120; width <= 400; width += 2) {
      paragraph.style.width = `${width}px`;

      expect(
        Math.abs(iconRect(link).top - lastCharacterTop(link, TEXT)),
        `at ${width}px`,
      ).toBeLessThan(8);
    }
  });
});
