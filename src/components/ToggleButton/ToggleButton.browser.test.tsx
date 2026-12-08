import {render, screen} from '@testing-library/react';
import {Star} from 'lucide-react';
import {describe, expect, it} from 'vitest';
import {ToggleButton} from 'components/ToggleButton/ToggleButton';

describe('ToggleButton accessible name', () => {
  // WebKit drops accessible names computed through `display: contents`
  // descendants, so nothing between the label text and the button may use it
  // (#931).
  it.each([
    ['plain', {}],
    ['with an icon', {icon: Star}],
  ] as const)('keeps the label out of display: contents (%s)', (_, props) => {
    render(<ToggleButton label="Bold" {...props} />);

    const button = screen.getByRole('button', {name: 'Bold'});
    const [label] = screen.getAllByText('Bold');
    const ancestors: string[] = [];
    for (
      let node: HTMLElement | null = label;
      node != null && node !== button;
      // eslint-disable-next-line testing-library/no-node-access -- walking label ancestors up to the button
      node = node.parentElement
    ) {
      ancestors.push(getComputedStyle(node).display);
    }

    expect(button).toContainElement(label);
    expect(ancestors).not.toContain('contents');
  });
});
