import {act, render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {AutocompleteInput} from 'components/AutocompleteInput/AutocompleteInput';
import {createStaticSearchSource} from 'components/AutocompleteInput/searchSources';
import type {SearchableItem} from 'components/AutocompleteInput/types';

const person = {id: 'ada', label: 'Ada Lovelace'};
const searchSource = createStaticSearchSource([person]);

async function renderWithFocusedTag(hasClear: boolean) {
  const onChange = vi.fn();

  function Example(): React.JSX.Element {
    const [value, setValue] = useState<SearchableItem | null>(person);
    return (
      <AutocompleteInput
        hasClear={hasClear}
        label="Assignee"
        onChange={nextValue => {
          onChange(nextValue);
          setValue(nextValue);
        }}
        searchSource={searchSource}
        value={value}
      />
    );
  }

  render(<Example />);
  await userEvent.keyboard('{Tab}');
  expect(screen.getByRole('button', {name: person.label})).toHaveFocus();

  return {input: screen.getByRole('combobox', {name: 'Assignee'}), onChange};
}

async function pressRemovalKey(key: string): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- Native browser key presses update React state.
  await act(async () => {
    await userEvent.keyboard(`{${key}}`);
  });
}

describe('AutocompleteInput selected value keyboard shortcuts', () => {
  it.each(['Backspace', 'Delete'])(
    '%s clears and announces the selection and focuses the empty input',
    async key => {
      const {input, onChange} = await renderWithFocusedTag(true);

      await pressRemovalKey(key);

      expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
      expect(input).toHaveFocus();
      expect(input).toHaveValue('');
      expect(
        screen.queryByRole('button', {name: person.label}),
      ).not.toBeInTheDocument();
      expect(
        await screen.findByText(`Removed ${person.label}`),
      ).toHaveAttribute('aria-live', 'polite');
    },
  );

  it.each(['Backspace', 'Delete'])(
    '%s starts editing when clearing is unavailable',
    async key => {
      const {input, onChange} = await renderWithFocusedTag(false);

      await pressRemovalKey(key);

      await waitFor(() => expect(input).toHaveFocus());
      expect(input).toHaveValue(person.label);
      expect(onChange).not.toHaveBeenCalled();
    },
  );
});
