import {act, render, screen, waitFor} from '@testing-library/react';
import {createRef, useState} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent} from 'vitest/browser';
import {
  createStaticSearchSource,
  type SearchableItem,
} from 'components/AutocompleteInput';
import {Dialog} from 'components/Dialog';
import {
  TagsInput,
  type TagsInputHandle,
  type TagsInputOverflowBehavior,
  type TagsInputProps,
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

describe('Collapsed TagsInput', () => {
  function renderField(
    props: Partial<TagsInputProps> = {},
    value: SearchableItem[] = [],
  ) {
    render(
      <>
        <button type="button">Before</button>
        <TagsInput
          data-testid="field"
          label="Team"
          onChange={() => {}}
          searchSource={source}
          tagOverflowBehavior="unfocusedLayer"
          value={value}
          {...props}
        />
        <button type="button">After</button>
      </>,
    );
    return {
      after: screen.getByRole('button', {name: 'After'}),
      before: screen.getByRole('button', {name: 'Before'}),
      field: screen.getByTestId('field'),
      input: screen.getByRole('combobox', {hidden: true, name: 'Team'}),
    };
  }

  it.each([
    ['an empty field', []],
    ['a field with tags', people],
  ])('moves focus through %s with Tab', async (_, value) => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const {after, before, field, input} = renderField({onBlur, onFocus}, value);
    expect(field).not.toBeVisible();

    await userEvent.click(before);
    await userEvent.tab();
    expect(input).toHaveFocus();
    expect(field).toBeVisible();
    expect(onFocus).toHaveBeenCalledOnce();

    await userEvent.tab();
    expect(after).toHaveFocus();
    await waitFor(() => expect(field).not.toBeVisible());
    expect(onBlur).toHaveBeenCalledOnce();

    await userEvent.tab({shift: true});
    expect(input).toHaveFocus();
    expect(field).toBeVisible();

    // The expanded tags come before the input.
    for (const {label} of [...value].reverse()) {
      await userEvent.tab({shift: true});
      expect(
        screen.getByRole('button', {name: `Remove ${label}`}),
      ).toHaveFocus();
    }
    await userEvent.tab({shift: true});
    expect(before).toHaveFocus();
    await waitFor(() => expect(field).not.toBeVisible());
  });

  it.each([{isDisabled: true}, {isReadOnly: true}])(
    'skips the field with %o',
    async props => {
      const handleRef = createRef<TagsInputHandle>();
      const {after, before, field} = renderField(
        {...props, handleRef, hasAutoFocus: true},
        people,
      );
      expect(document.body).toHaveFocus();
      expect(field).not.toBeVisible();

      await userEvent.click(before);
      await userEvent.tab();
      expect(after).toHaveFocus();

      act(() => handleRef.current?.focus());
      expect(after).toHaveFocus();
      expect(field).not.toBeVisible();
    },
  );

  it('opens the layer when focused through handleRef', () => {
    const handleRef = createRef<TagsInputHandle>();
    const {field, input} = renderField({handleRef});

    act(() => handleRef.current?.focus());

    expect(input).toHaveFocus();
    expect(field).toBeVisible();
  });

  it('opens on a click but not on a right-click', async () => {
    const {field, input} = renderField();
    const placeholder = screen.getByRole('group', {name: 'Team'});

    await userEvent.click(placeholder, {button: 'right'});
    await nextFrames();
    expect(field).not.toBeVisible();

    await userEvent.click(placeholder);
    await waitFor(() => expect(input).toHaveFocus());
    expect(field).toBeVisible();
  });

  it('opens when the label is clicked', async () => {
    const {field, input} = renderField();

    await userEvent.click(screen.getByText('Team'));

    expect(input).toHaveFocus();
    expect(field).toBeVisible();
  });

  it('opens on mount with hasAutoFocus', () => {
    const {field, input} = renderField({hasAutoFocus: true});

    expect(input).toHaveFocus();
    expect(field).toBeVisible();
  });

  it.each([true, false])(
    'opens above a Dialog with hasAutoFocus (open on mount: %s)',
    async isOpenOnMount => {
      const renderDialog = (isOpen: boolean) => (
        <Dialog isOpen={isOpen} label="Edit" onOpenChange={() => {}}>
          <button type="button">First</button>
          <TagsInput
            hasAutoFocus
            label="Team"
            onChange={() => {}}
            searchSource={source}
            tagOverflowBehavior="unfocusedLayer"
            value={people}
          />
        </Dialog>
      );
      const {rerender} = render(renderDialog(isOpenOnMount));
      rerender(renderDialog(true));

      const input = await screen.findByRole('combobox', {name: 'Team'});
      await waitFor(() => expect(input).toHaveFocus());
      const {height, left, top, width} = input.getBoundingClientRect();
      expect(
        document.elementFromPoint(left + width / 2, top + height / 2),
      ).toBe(input);
    },
  );

  it('moves focus through an unfocusedInline field with Tab', async () => {
    const onFocus = vi.fn();
    const {after, before, input} = renderField(
      {onFocus, tagOverflowBehavior: 'unfocusedInline'},
      people,
    );

    await userEvent.click(before);
    await userEvent.tab();
    expect(input).toHaveFocus();
    expect(onFocus).toHaveBeenCalledOnce();

    await userEvent.tab();
    expect(after).toHaveFocus();

    // The expanded tags come before the input.
    await userEvent.tab({shift: true});
    expect(input).toHaveFocus();
    for (const {label} of [...people].reverse()) {
      await userEvent.tab({shift: true});
      expect(
        screen.getByRole('button', {name: `Remove ${label}`}),
      ).toHaveFocus();
    }
    await userEvent.tab({shift: true});
    expect(before).toHaveFocus();
  });
});
