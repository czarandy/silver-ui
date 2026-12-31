import {render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {
  createStaticSearchSource,
  type SearchableItem,
} from 'components/AutocompleteInput';
import {
  TagsInput,
  type TagsInputOverflowBehavior,
} from 'components/TagsInput/TagsInput';

const people: SearchableItem[] = [
  {id: 'ada', label: 'Ada'},
  {id: 'grace', label: 'Grace'},
  {id: 'hedy', label: 'Hedy'},
];
const source = createStaticSearchSource(people);

function Example({
  tagOverflowBehavior,
}: {
  tagOverflowBehavior: TagsInputOverflowBehavior;
}): React.JSX.Element {
  const [value, setValue] = useState<SearchableItem[]>([people[0]]);
  return (
    <>
      <TagsInput
        data-testid="field"
        hasCreate
        hasEntriesOnFocus
        label="Team"
        maxEntries={2}
        onChange={setValue}
        searchSource={source}
        tagOverflowBehavior={tagOverflowBehavior}
        value={value}
      />
      <output aria-label="Value">{value.map(item => item.id).join()}</output>
    </>
  );
}

const nextFrames = async () =>
  new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

describe('TagsInput at maxEntries', () => {
  it.each(['none', 'unfocusedInline', 'unfocusedLayer'] as const)(
    'keeps focus and only turns off adding with tagOverflowBehavior %s',
    async tagOverflowBehavior => {
      render(<Example tagOverflowBehavior={tagOverflowBehavior} />);
      const value = screen.getByLabelText('Value');
      const input = screen.getByRole('combobox', {hidden: true, name: 'Team'});

      // A closed layer is not in the tab order, so focus by clicking the tag.
      const [tag] = screen
        .getAllByText('Ada')
        .filter(element => element.checkVisibility({visibilityProperty: true}));
      await userEvent.click(tag);
      await waitFor(() =>
        expect(input).toHaveAttribute('aria-expanded', 'true'),
      );
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(value).toHaveTextContent(/^ada,grace$/));

      // The menu closes, and neither typing nor the arrow keys open it.
      await waitFor(() =>
        expect(input).toHaveAttribute('aria-expanded', 'false'),
      );
      expect(input).toHaveFocus();
      expect(getComputedStyle(screen.getByTestId('field')).boxShadow).not.toBe(
        'none',
      );
      await userEvent.keyboard('hedy{ArrowDown}{Enter}');
      await nextFrames();
      expect(input).toHaveValue('');
      expect(input).toHaveAttribute('aria-expanded', 'false');
      expect(value).toHaveTextContent(/^ada,grace$/);

      // Removing a tag makes room to add another.
      await userEvent.keyboard('{Backspace}');
      await waitFor(() => expect(value).toHaveTextContent(/^ada$/));
      expect(input).toHaveFocus();
      await userEvent.keyboard('hedy');
      await screen.findByRole('option', {name: 'Hedy'});
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(value).toHaveTextContent(/^ada,hedy$/));
      expect(input).toHaveFocus();
    },
  );

  it('removes the last tag with Backspace when unsent text is left', async () => {
    function FilledWhileTyping(): React.JSX.Element {
      const [value, setValue] = useState<SearchableItem[]>([people[0]]);
      return (
        <>
          <TagsInput
            label="Team"
            maxEntries={2}
            onChange={setValue}
            onQueryChange={query => {
              if (query === 'he') {
                setValue([people[0], people[1]]);
              }
            }}
            searchSource={source}
            value={value}
          />
          <output aria-label="Value">
            {value.map(item => item.id).join()}
          </output>
        </>
      );
    }
    render(<FilledWhileTyping />);
    const value = screen.getByLabelText('Value');
    const input = screen.getByRole('combobox', {name: 'Team'});

    await userEvent.tab();
    await userEvent.tab();
    expect(input).toHaveFocus();
    await userEvent.keyboard('he');
    await waitFor(() => expect(value).toHaveTextContent(/^ada,grace$/));
    await userEvent.keyboard('{Backspace}');

    await waitFor(() => expect(value).toHaveTextContent(/^ada$/));
    expect(input).toHaveFocus();
    expect(input).toHaveValue('he');
  });
});
