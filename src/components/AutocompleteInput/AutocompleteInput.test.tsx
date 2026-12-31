import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Search, User} from 'lucide-react';
import {useState} from 'react';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {AutocompleteInput} from 'components/AutocompleteInput/AutocompleteInput';
import {autocompleteItemRecipe} from 'components/AutocompleteInput/AutocompleteInput.recipe';
import {AutocompleteInputItem} from 'components/AutocompleteInput/AutocompleteInputItem';
import {
  createRemoteSearchSource,
  createStaticSearchSource,
} from 'components/AutocompleteInput/searchSources';
import type {SearchableItem} from 'components/AutocompleteInput/types';
import {inputRecipe, inputStyles} from 'components/Field/inputStyles';
import {InputGroup} from 'components/InputGroup';
import {InputGroupText} from 'components/InputGroup/InputGroupText';
import {SizeContext} from 'internal/SizeContext';
import {assertNonNull} from 'internal/testHelpers';

const items: SearchableItem[] = [
  {id: 'ada', label: 'Ada Lovelace'},
  {id: 'grace', label: 'Grace Hopper'},
  {id: 'katherine', label: 'Katherine Johnson'},
];
const itemsWithDisabledResult: SearchableItem[] = items.map(item =>
  item.id === 'grace' ? {...item, isDisabled: true} : item,
);

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value(this: HTMLElement) {
      this.setAttribute('popover-open', '');
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
    configurable: true,
    value(this: HTMLElement) {
      this.removeAttribute('popover-open');
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

function getStyleProperty(element: HTMLElement, property: string): string {
  const style = element.style as unknown as Record<string, string | undefined>;
  return style[property] ?? '';
}

// The menu layer is a native popover element with no accessible role to query
// by, so reach for the `[popover]` attribute directly.
function getMenuLayer(): HTMLElement {
  return assertNonNull(document.querySelector<HTMLElement>('[popover]'));
}

describe('AutocompleteInput', () => {
  it('names the results popup', async () => {
    render(
      <AutocompleteInput
        label="Person"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    await userEvent.type(screen.getByRole('combobox', {name: 'Person'}), 'a');

    expect(
      await screen.findByRole('dialog', {hidden: true, name: 'Search results'}),
    ).toBeInTheDocument();
  });

  it('inherits the ambient size', () => {
    render(
      <SizeContext value="lg">
        <AutocompleteInput
          data-testid="autocomplete"
          label="Person"
          onChange={() => {}}
          searchSource={createStaticSearchSource(items)}
          value={null}
        />
      </SizeContext>,
    );

    expect(screen.getByTestId('autocomplete')).toHaveClass(
      inputRecipe({size: 'lg'}),
    );
  });

  it('selects a searched item', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={onChange}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'gr');
    const option = screen.getByRole('option', {hidden: true});
    expect(option).toHaveTextContent('Grace Hopper');
    await user.click(option);

    expect(onChange).toHaveBeenCalledWith(items[1]);
  });

  it('forwards arbitrary data attributes to the data-testid element', () => {
    render(
      <AutocompleteInput
        data-testid="assignee"
        data-tracking-id="custom"
        label="Assignee"
        onChange={vi.fn()}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    expect(screen.getByTestId('assignee')).toHaveAttribute(
      'data-tracking-id',
      'custom',
    );
  });

  it('anchors the menu to the wrapper and keeps the anchor while open', async () => {
    const user = userEvent.setup();

    render(
      <AutocompleteInput
        data-testid="assignee"
        label="Assignee"
        onChange={vi.fn()}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    // The wrapper is an ancestor of the menu's Popover, so its ref is only
    // populated after the Popover's layout effects have run.
    const wrapper = screen.getByTestId('assignee');
    const anchorName = getStyleProperty(wrapper, 'anchorName');
    expect(anchorName).not.toBe('');
    expect(getStyleProperty(getMenuLayer(), 'positionAnchor')).toBe(anchorName);

    const assignedAnchorNames: string[] = [];
    Object.defineProperty(wrapper.style, 'anchorName', {
      configurable: true,
      get: () => anchorName,
      set: (value: string) => assignedAnchorNames.push(value),
    });

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'gr');
    expect(screen.getByRole('option', {hidden: true})).toHaveTextContent(
      'Grace Hopper',
    );

    expect(assignedAnchorNames).not.toContain('');
  });

  it('closes the menu after selecting an item', async () => {
    const user = userEvent.setup();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await user.type(input, 'gr');
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('option', {hidden: true}));

    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu after selecting an item with hasEntriesOnFocus', async () => {
    const user = userEvent.setup();

    render(
      <AutocompleteInput
        hasEntriesOnFocus
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await user.type(input, 'gr');
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('option', {hidden: true}));

    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the query and menu open when a disabled result is activated', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={onChange}
        searchSource={createStaticSearchSource(itemsWithDisabledResult)}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await user.type(input, 'gr');

    const option = screen.getByRole('option', {
      hidden: true,
      name: 'Grace Hopper',
    });
    expect(option).toHaveAttribute('aria-disabled', 'true');

    await user.keyboard('{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('gr');
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await user.click(option);

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('gr');
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('skips disabled results during keyboard navigation', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={onChange}
        searchSource={createStaticSearchSource(itemsWithDisabledResult)}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await user.type(input, 'a');
    await user.keyboard('{ArrowDown}');

    const disabledOption = screen.getByRole('option', {
      hidden: true,
      name: 'Grace Hopper',
    });
    const nextEnabledOption = screen.getByRole('option', {
      hidden: true,
      name: 'Katherine Johnson',
    });
    expect(input).not.toHaveAttribute(
      'aria-activedescendant',
      disabledOption.id,
    );
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      nextEnabledOption.id,
    );

    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith(itemsWithDisabledResult[2]);
  });

  it('clears the selected item', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={onChange}
        searchSource={createStaticSearchSource(items)}
        value={items[0]}
      />,
    );

    const clearButton = screen.getByRole('button', {
      name: 'Clear Assignee',
    });
    expect(clearButton).toHaveClass(inputStyles.clearButton);
    await user.click(clearButton);

    expect(onChange).toHaveBeenCalledWith(null);
  });

  // jsdom has no layout engine, so the right-alignment is asserted structurally:
  // the tag sits in a slot that absorbs the free space, pushing the clear button
  // to the trailing edge. It must not rely on an auto margin, which a consumer
  // reset (`* {margin: 0}`) in a layer after Panda's `utilities` would zero out.
  it('right-aligns the clear button without relying on an auto margin', () => {
    render(
      <AutocompleteInput
        data-testid="assignee"
        label="Assignee"
        onChange={vi.fn()}
        searchSource={createStaticSearchSource(items)}
        value={items[0]}
      />,
    );

    const wrapper = screen.getByTestId('assignee');
    const clearButton = screen.getByRole('button', {name: 'Clear Assignee'});

    expect(clearButton).not.toHaveClass('silver-ms_auto');

    // eslint-disable-next-line testing-library/no-node-access -- verifying the tag slot grows to push the clear button to the trailing edge
    const tagSlot = assertNonNull(wrapper.firstElementChild);
    expect(tagSlot).toHaveClass('silver-flex_1');
    expect(tagSlot).toHaveTextContent('Ada Lovelace');

    expect(wrapper).toContainElement(clearButton);
    expect(
      tagSlot.compareDocumentPosition(clearButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('clicking the tag enters edit mode with the label text in the input', async () => {
    const user = userEvent.setup();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={items[0]}
      />,
    );

    // A tag should be visible for the selected value.
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();

    // Click the tag to enter edit mode.
    await user.click(screen.getByText('Ada Lovelace'));

    // The input should now be visible with the label text pre-filled.
    const input = screen.getByRole<HTMLInputElement>('combobox', {
      name: 'Assignee',
    });
    await waitFor(() => {
      expect(input).toHaveValue('Ada Lovelace');
    });
    // Cursor should be at the end of the text.
    expect(input.selectionStart).toBe('Ada Lovelace'.length);
    expect(input.selectionEnd).toBe('Ada Lovelace'.length);
  });

  it('shows search results after clicking the tag to edit', async () => {
    const user = userEvent.setup();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={items[0]}
      />,
    );

    await user.click(screen.getByText('Ada Lovelace'));

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
  });

  it('clicking the wrapper area enters edit mode when a value is selected', async () => {
    const user = userEvent.setup();

    render(
      <AutocompleteInput
        data-testid="wrapper"
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={items[0]}
      />,
    );

    // Click the wrapper div (not the tag itself).
    await user.click(screen.getByTestId('wrapper'));

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await waitFor(() => {
      expect(input).toHaveValue('Ada Lovelace');
    });
  });

  it('navigates results with the keyboard and closes with Escape', async () => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
    });
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={onChange}
        onOpenChange={onOpenChange}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await user.type(input, 'a');

    expect(
      screen.getByRole('listbox', {hidden: true, name: 'Search results'}),
    ).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowUp}');
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith(items[1]);
    expect(input).toHaveAttribute('aria-expanded', 'false');

    // Typing again is a later activation, after the selection's dismissal
    // guard clears. userEvent alone does not guarantee a frame between calls.
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    await user.type(input, 'a');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('jumps results with PageUp and PageDown while Home and End keep the caret', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={onChange}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await user.type(input, 'a');

    const highlightedId = input.getAttribute('aria-activedescendant');
    expect(
      screen.getByRole('option', {hidden: true, name: /Ada Lovelace/}),
    ).toHaveAttribute('id', highlightedId);

    await user.keyboard('{Home}');
    expect(input).toHaveProperty('selectionStart', 0);
    expect(input).toHaveAttribute('aria-activedescendant', highlightedId);

    await user.keyboard('{End}');
    expect(input).toHaveProperty('selectionStart', 1);
    expect(input).toHaveAttribute('aria-activedescendant', highlightedId);

    await user.keyboard('{PageDown}');
    expect(
      screen.getByRole('option', {hidden: true, name: /Katherine Johnson/}),
    ).toHaveAttribute('id', input.getAttribute('aria-activedescendant'));

    await user.keyboard('{PageUp}');
    expect(
      screen.getByRole('option', {hidden: true, name: /Ada Lovelace/}),
    ).toHaveAttribute('id', input.getAttribute('aria-activedescendant'));

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith(items[0]);
  });

  it('does not select or close results while composing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={onChange}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await user.type(input, 'a');
    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    const activeDescendant = input.getAttribute('aria-activedescendant');

    fireEvent.keyDown(input, {isComposing: true, key: 'ArrowDown'});
    expect(input).toHaveAttribute('aria-activedescendant', activeDescendant);

    fireEvent.keyDown(input, {isComposing: true, key: 'Enter'});
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.keyDown(input, {isComposing: true, key: 'Escape'});
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('scrolls the highlighted result into view during keyboard navigation', async () => {
    const user = userEvent.setup();
    const manyItems: SearchableItem[] = Array.from(
      {length: 30},
      (_, index) => ({id: `person-${index}`, label: `Person ${index}`}),
    );
    const scrolled: HTMLElement[] = [];
    const scrollSpy = vi
      .spyOn(HTMLElement.prototype, 'scrollIntoView')
      .mockImplementation(function scrollIntoView(this: HTMLElement) {
        scrolled.push(this);
      });

    try {
      render(
        <AutocompleteInput
          label="Assignee"
          maxMenuItems={30}
          onChange={() => {}}
          searchSource={createStaticSearchSource(manyItems)}
          value={null}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Assignee'});
      await user.type(input, 'Person');

      // Arrow well past the visible fold.
      for (let index = 0; index < 15; index++) {
        await user.keyboard('{ArrowDown}');
      }

      const activeId = assertNonNull(
        input.getAttribute('aria-activedescendant'),
      );
      // eslint-disable-next-line testing-library/no-node-access -- verifying the active option element was scrolled into view
      const activeOption = document.getElementById(activeId);
      expect(scrolled).toContain(activeOption);
      expect(scrollSpy).toHaveBeenCalledWith({block: 'nearest'});
    } finally {
      scrollSpy.mockRestore();
    }
  });

  it('keeps focus on the input during arrow navigation and moves focus out on Tab', async () => {
    const user = userEvent.setup();

    render(
      <>
        <AutocompleteInput
          label="Assignee"
          onChange={() => {}}
          searchSource={createStaticSearchSource(items)}
          value={null}
        />
        <button type="button">Next field</button>
      </>,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    await user.type(input, 'a');

    const options = await screen.findAllByRole('option', {hidden: true});
    expect(options.length).toBeGreaterThan(0);

    // Arrow keys move the highlight via aria-activedescendant, not DOM focus:
    // focus stays on the input and the active option is referenced by id.
    await user.keyboard('{ArrowDown}');
    expect(input).toHaveFocus();
    expect(options.map(option => option.id)).toContain(
      input.getAttribute('aria-activedescendant'),
    );

    // Options are never in the tab sequence.
    for (const option of options) {
      expect(option).toHaveAttribute('tabindex', '-1');
    }

    // Tab leaves the combobox for the next control instead of entering the
    // listbox popover.
    await user.tab();
    expect(screen.getByRole('button', {name: 'Next field'})).toHaveFocus();
    expect(input).not.toHaveFocus();
  });

  it('debounces search calls', async () => {
    vi.useFakeTimers();
    const search = vi.fn((_query: string) => []);
    const source = createRemoteSearchSource(search, {debounceMs: 300});

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        searchSource={source}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    fireEvent.change(input, {target: {value: 'a'}});
    fireEvent.change(input, {target: {value: 'ad'}});
    fireEvent.change(input, {target: {value: 'ada'}});

    expect(search).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith('ada', expect.any(AbortSignal));
  });

  it('shows loading and async search results', async () => {
    const user = userEvent.setup();
    let resolveSearch: (value: SearchableItem[]) => void = () => {};
    const search = vi.fn(
      async () =>
        new Promise<SearchableItem[]>(resolve => {
          resolveSearch = resolve;
        }),
    );
    const source = createRemoteSearchSource(search, {debounceMs: 0});

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        searchSource={source}
        value={null}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'gr');
    expect(screen.getByRole('status', {name: 'Loading'})).toBeInTheDocument();

    act(() => {
      resolveSearch([items[1]]);
    });

    expect(await screen.findByRole('option', {hidden: true})).toHaveTextContent(
      'Grace Hopper',
    );
  });

  it('shows error text when search fails', async () => {
    const user = userEvent.setup();
    let rejectSearch: (error: Error) => void = () => {};
    const source = createRemoteSearchSource(
      async () =>
        new Promise<SearchableItem[]>((_, reject) => {
          rejectSearch = reject;
        }),
      {debounceMs: 0},
    );

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        searchSource={source}
        value={null}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'gr');

    act(() => {
      rejectSearch(new Error('Network error'));
    });

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
  });

  it('shows custom error text when search fails', async () => {
    const user = userEvent.setup();
    let rejectSearch: (error: Error) => void = () => {};
    const source = createRemoteSearchSource(
      async () =>
        new Promise<SearchableItem[]>((_, reject) => {
          rejectSearch = reject;
        }),
      {debounceMs: 0},
    );

    render(
      <AutocompleteInput
        errorText="Search unavailable"
        label="Assignee"
        onChange={() => {}}
        searchSource={source}
        value={null}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'gr');

    act(() => {
      rejectSearch(new Error('Network error'));
    });

    expect(await screen.findByText('Search unavailable')).toBeInTheDocument();
  });

  it('does not open or search when disabled', async () => {
    const user = userEvent.setup();
    const source = {preload: vi.fn(), query: vi.fn()};

    render(
      <AutocompleteInput
        isDisabled
        label="Assignee"
        onChange={() => {}}
        searchSource={source}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});
    expect(input).toBeDisabled();

    await user.click(input);
    await user.keyboard('a');

    expect(source.preload).not.toHaveBeenCalled();
    expect(source.query).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows entries on focus', async () => {
    const user = userEvent.setup();
    render(
      <AutocompleteInput
        hasEntriesOnFocus
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Assignee'}));

    expect(screen.getAllByRole('option', {hidden: true})[0]).toHaveTextContent(
      'Ada Lovelace',
    );
    expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
  });

  it('keeps menu open when clicking the input while results are shown', async () => {
    const user = userEvent.setup();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Assignee'});

    // Type to open the menu with results.
    await user.type(input, 'a');

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    // Click the input again (e.g. to reposition cursor). The menu must
    // stay open — the popover's light-dismiss must not close it.
    await user.click(input);

    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option', {hidden: true})[0]).toHaveTextContent(
      'Ada Lovelace',
    );
  });

  it('opens menu on focus when hasEntriesOnFocus is true', async () => {
    const onOpenChange = vi.fn();

    render(
      <AutocompleteInput
        hasEntriesOnFocus
        label="Assignee"
        onChange={() => {}}
        onOpenChange={onOpenChange}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    fireEvent.focus(screen.getByRole('combobox', {name: 'Assignee'}));

    await act(async () => {
      await Promise.resolve();
    });

    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it('renders custom empty text for empty results', async () => {
    const user = userEvent.setup();
    render(
      <AutocompleteInput
        emptySearchResultsText="No matching people"
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'zzz');

    expect(screen.getByText('No matching people')).toBeInTheDocument();
  });

  it('limits the number of rendered menu items', async () => {
    const user = userEvent.setup();
    render(
      <AutocompleteInput
        hasEntriesOnFocus
        label="Assignee"
        maxMenuItems={1}
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Assignee'}));

    expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(1);
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.queryByText('Grace Hopper')).not.toBeInTheDocument();
  });

  it('calls onQueryChange and onOpenChange', async () => {
    const user = userEvent.setup();
    const onQueryChange = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        onOpenChange={onOpenChange}
        onQueryChange={onQueryChange}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'gr');

    expect(onQueryChange).toHaveBeenLastCalledWith('gr');
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it('renders custom items and a start icon', async () => {
    const user = userEvent.setup();
    const renderItem = vi.fn((item: SearchableItem, query: string) => (
      <AutocompleteInputItem
        description="Engineer"
        icon={User}
        item={item}
        query={query}
      />
    ));
    const {container} = render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        renderItem={renderItem}
        searchSource={createStaticSearchSource(items)}
        startIcon={Search}
        value={null}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'gr');

    expect(screen.getByText('Engineer')).toBeInTheDocument();
    expect(renderItem).toHaveBeenCalledWith(items[1], 'gr');
    expect(screen.getByText('Gr').tagName).toBe('MARK');
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- lucide icons are decorative SVGs
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('highlights the active query in default result labels', async () => {
    const user = userEvent.setup();
    render(
      <AutocompleteInput
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Assignee'}), 'gr');

    const mark = screen.getByText('Gr');
    expect(mark.tagName).toBe('MARK');
    expect(screen.getByRole('option', {hidden: true})).toContainElement(mark);
  });

  it('renders validation status and hides clear button when hasClear is false', () => {
    render(
      <AutocompleteInput
        hasClear={false}
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        status={{message: 'Select an assignee', type: 'error'}}
        value={items[0]}
      />,
    );

    expect(screen.getByText('Select an assignee')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Clear Assignee'}),
    ).not.toBeInTheDocument();
  });

  it('sets aria-required on the combobox when isRequired is true', () => {
    render(
      <AutocompleteInput
        isRequired
        label="Assignee"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={null}
      />,
    );

    expect(screen.getByRole('combobox', {name: /Assignee/})).toBeRequired();
  });
});

describe('AutocompleteInputItem', () => {
  it('renders label, description, icon, and passthrough props', () => {
    const ref = vi.fn();
    const {container} = render(
      <AutocompleteInputItem
        className="custom-item"
        data-testid="item"
        description="Mathematician"
        icon={User}
        item={items[0]}
        ref={ref}
        style={{color: 'red'}}
      />,
    );

    const item = screen.getByTestId('item');
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Mathematician')).toBeInTheDocument();
    expect(item).toHaveClass('custom-item');
    expect(item).toHaveStyle({color: 'rgb(255, 0, 0)'});
    expect(ref).toHaveBeenCalledWith(item);
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- lucide icons are decorative SVGs
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('renders custom item element content', () => {
    render(
      <AutocompleteInputItem
        item={{
          element: <span data-testid="custom-element">Custom</span>,
          id: 'custom',
          label: 'Custom',
        }}
        query="Custom"
      />,
    );

    expect(screen.getByTestId('custom-element')).toBeInTheDocument();
    expect(
      screen.queryByText('Custom', {selector: 'mark'}),
    ).not.toBeInTheDocument();
  });

  it('derives disabled styling from the item', () => {
    render(
      <AutocompleteInputItem
        data-testid="disabled-item"
        item={{...items[0], isDisabled: true}}
      />,
    );

    expect(screen.getByTestId('disabled-item')).toHaveClass(
      assertNonNull(autocompleteItemRecipe({isDisabled: true}).root),
    );
  });
});

describe('createStaticSearchSource', () => {
  describe('inside an InputGroup', () => {
    const noop = () => {};

    it('exposes the label via aria-label rather than a field label', () => {
      render(
        <InputGroup label="Assignee">
          <AutocompleteInput
            isLabelHidden
            label="Person"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={null}
          />
        </InputGroup>,
      );

      const input = screen.getByRole('combobox', {name: 'Person'});
      expect(input).toHaveAttribute('aria-label', 'Person');
      // eslint-disable-next-line testing-library/no-node-access -- the group renders the field label, so no <label> is tied to the input
      expect(input.closest('label')).toBeNull();
    });

    it('is disabled when the group is disabled even if its own isDisabled is false', () => {
      render(
        <InputGroup isDisabled label="Assignee">
          <AutocompleteInput
            isLabelHidden
            label="Person"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={null}
          />
        </InputGroup>,
      );

      expect(screen.getByRole('combobox', {name: 'Person'})).toBeDisabled();
    });

    it('hides the clear button when the group is disabled', () => {
      render(
        <InputGroup isDisabled label="Assignee">
          <AutocompleteInput
            isLabelHidden
            label="Person"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={items[0]}
          />
        </InputGroup>,
      );

      expect(
        screen.queryByRole('button', {name: 'Clear Person'}),
      ).not.toBeInTheDocument();
    });

    it('inherits the group size', () => {
      render(
        <InputGroup label="Assignee" size="lg">
          <AutocompleteInput
            data-testid="ac"
            isLabelHidden
            label="Person"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            size="sm"
            value={null}
          />
        </InputGroup>,
      );

      expect(screen.getByTestId('ac')).toHaveClass(inputRecipe({size: 'lg'}));
    });

    it('applies the group status type to the input wrapper', () => {
      render(
        <InputGroup label="Assignee" status={{message: 'Bad', type: 'error'}}>
          <AutocompleteInput
            data-testid="ac"
            isLabelHidden
            label="Person"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={null}
          />
        </InputGroup>,
      );

      expect(screen.getByTestId('ac')).toHaveClass(
        inputRecipe({status: 'error'}),
      );
      // Group status styling must not flag the field as invalid.
      expect(
        screen.getByRole('combobox', {name: 'Person'}),
      ).not.toHaveAttribute('aria-invalid');
    });

    it('forwards className, style and ref to the wrapper instead of a field', () => {
      const ref = vi.fn<(element: HTMLDivElement | null) => void>();
      const {container} = render(
        <InputGroup label="Assignee">
          <AutocompleteInput
            className="custom-wrapper"
            isLabelHidden
            label="Person"
            onChange={noop}
            ref={ref}
            searchSource={createStaticSearchSource(items)}
            style={{maxWidth: 200}}
            value={null}
          />
        </InputGroup>,
      );

      // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
      const wrapper = container.querySelector('.custom-wrapper');
      expect(wrapper).toBeInTheDocument();
      expect(wrapper).toHaveStyle({maxWidth: '200px'});
      expect(wrapper).toContainElement(screen.getByRole('combobox'));
      // It must be the input wrapper itself, not a Field root around it.
      expect(wrapper).toHaveClass(inputRecipe({size: 'md'}));
      // There is no Field in a group, so the ref retargets to the wrapper
      // rather than being silently dropped.
      expect(ref).toHaveBeenCalledWith(wrapper);
    });

    it('keeps its menu nested inside the wrapper, not as a group item', () => {
      render(
        <InputGroup label="Assignee">
          <InputGroupText>@</InputGroupText>
          <AutocompleteInput
            data-testid="ac"
            isLabelHidden
            label="Person"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={null}
          />
        </InputGroup>,
      );

      // Unlike Select, this menu renders nested inside the wrapper, so the
      // group only ever sees the addon and the wrapper as children.
      // eslint-disable-next-line testing-library/no-node-access -- asserting the group's own child structure is the point of this test
      const children = Array.from(screen.getByRole('group').children);
      expect(children).toHaveLength(2);
      expect(children[1]).toBe(screen.getByTestId('ac'));
    });
  });
});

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
  await userEvent.tab();
  expect(screen.getByRole('button', {name: person.label})).toHaveFocus();

  return {input: screen.getByRole('combobox', {name: 'Assignee'}), onChange};
}

describe('AutocompleteInput selected value keyboard shortcuts', () => {
  it.each(['Backspace', 'Delete'])(
    '%s clears and announces the selection and focuses the empty input',
    async key => {
      const {input, onChange} = await renderWithFocusedTag(true);

      await userEvent.keyboard(`{${key}}`);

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

      await userEvent.keyboard(`{${key}}`);

      await waitFor(() => expect(input).toHaveFocus());
      expect(input).toHaveValue(person.label);
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it('ignores modified deletion and a rejected controlled clear', async () => {
    const onChange = vi.fn();
    render(
      <AutocompleteInput
        label="Assignee"
        onChange={onChange}
        searchSource={searchSource}
        value={person}
      />,
    );
    await userEvent.tab();
    await userEvent.keyboard('{Control>}{Delete}{/Control}');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Delete}');
    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.getByRole('button', {name: person.label})).toBeVisible();
    expect(screen.getByRole('combobox')).toHaveFocus();
    expect(
      screen.queryByText('Removed ' + person.label),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // The search result count already has a status region.
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('resets the search results and query when Clear is accepted', async () => {
    const onQueryChange = vi.fn();
    function Example(): React.JSX.Element {
      const [value, setValue] = useState<SearchableItem | null>(person);
      return (
        <AutocompleteInput
          label="Assignee"
          onChange={setValue}
          onQueryChange={onQueryChange}
          searchSource={searchSource}
          value={value}
        />
      );
    }
    render(<Example />);
    await userEvent.click(screen.getByRole('button', {name: person.label}));
    await screen.findByRole('option', {hidden: true});
    await userEvent.click(screen.getByRole('button', {name: 'Clear Assignee'}));
    expect(onQueryChange).toHaveBeenLastCalledWith('');
    expect(screen.getByRole('combobox')).toHaveFocus();
    expect(screen.getByRole('combobox')).toHaveValue('');
    expect(
      screen.queryByRole('option', {hidden: true}),
    ).not.toBeInTheDocument();
  });

  it('disables the selected tag when the field is disabled', () => {
    render(
      <AutocompleteInput
        isDisabled
        label="Assignee"
        onChange={vi.fn()}
        searchSource={searchSource}
        value={person}
      />,
    );
    expect(screen.getByRole('button', {name: person.label})).toBeDisabled();
  });

  it('prevents deletion of a read-only selection', () => {
    const onChange = vi.fn();
    render(
      <AutocompleteInput
        isReadOnly
        label="Assignee"
        onChange={onChange}
        searchSource={searchSource}
        value={person}
      />,
    );
    // Read-only fields blur on focus, so send the key to the tag directly.
    fireEvent.keyDown(screen.getByRole('button', {name: person.label}), {
      key: 'Delete',
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(['keyboard', 'unfocused click'])(
    'does not steal focus on Reset after a rejected clear via %s',
    async method => {
      const onChange = vi.fn();
      function Example() {
        const [value, setValue] = useState<SearchableItem | null>(person);
        return (
          <>
            <AutocompleteInput
              label="Assignee"
              onChange={onChange}
              searchSource={searchSource}
              value={value}
            />
            <button onClick={() => setValue(null)} type="button">
              Reset form
            </button>
          </>
        );
      }
      render(<Example />);
      if (method === 'keyboard') {
        await userEvent.tab();
        await userEvent.keyboard('{Backspace}');
      } else {
        // Safari does not focus buttons on mouse click.
        const clear = screen.getByRole('button', {name: 'Clear Assignee'});
        clear.addEventListener('mousedown', event => event.preventDefault());
        await userEvent.click(clear);
      }
      expect(screen.getByRole('combobox')).toHaveFocus();
      expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
      const reset = screen.getByRole('button', {name: 'Reset form'});
      await userEvent.click(reset);
      expect(reset).toHaveFocus();
      expect(
        screen.queryByText('Removed ' + person.label),
      ).not.toBeInTheDocument();
    },
  );

  it('shows the tag again after clearing during editing and restoring the value', async () => {
    function Example() {
      const [value, setValue] = useState<SearchableItem | null>(person);
      return (
        <>
          <AutocompleteInput
            label="Assignee"
            onChange={setValue}
            searchSource={searchSource}
            value={value}
          />
          <button onClick={() => setValue(person)} type="button">
            Undo
          </button>
        </>
      );
    }
    render(<Example />);
    await userEvent.click(screen.getByRole('button', {name: person.label}));
    await userEvent.click(screen.getByRole('button', {name: 'Clear Assignee'}));
    expect(screen.getByRole('combobox')).toHaveValue('');
    await userEvent.click(screen.getByRole('button', {name: 'Undo'}));
    expect(
      screen.getByRole('button', {name: person.label}),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Removed ' + person.label),
    ).not.toBeInTheDocument();
  });

  it('tabs from the selected tag to Clear and then to the next field', async () => {
    render(
      <>
        <AutocompleteInput
          label="Assignee"
          onChange={vi.fn()}
          searchSource={searchSource}
          value={person}
        />
        <input aria-label="Next" />
      </>,
    );
    await userEvent.tab();
    expect(screen.getByRole('button', {name: person.label})).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', {name: 'Clear Assignee'})).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('textbox', {name: 'Next'})).toHaveFocus();
  });

  it.each(['tag', 'Clear button'])(
    'keeps focus in the field when the parent applies a clear from the %s late',
    async origin => {
      const props = {label: 'Assignee', searchSource, onChange: vi.fn()};
      const {rerender} = render(
        <AutocompleteInput {...props} value={person} />,
      );
      await userEvent.tab();
      if (origin === 'tag') {
        await userEvent.keyboard('{Delete}');
      } else {
        await userEvent.tab();
        await userEvent.keyboard('{Enter}');
      }
      expect(props.onChange).toHaveBeenCalledExactlyOnceWith(null);
      rerender(<AutocompleteInput {...props} value={null} />);
      expect(screen.getByRole('combobox')).toHaveFocus();
      expect(screen.getByRole('combobox')).toHaveValue('');
      expect(
        screen.queryByText('Removed ' + person.label),
      ).not.toBeInTheDocument();
    },
  );

  it('closes the menu when a clear during editing is rejected', async () => {
    render(
      <AutocompleteInput
        label="Assignee"
        onChange={vi.fn()}
        searchSource={searchSource}
        value={person}
      />,
    );
    await userEvent.click(screen.getByRole('button', {name: person.label}));
    const input = screen.getByRole('combobox');
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'));
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.getByRole('button', {name: person.label}),
    ).toBeInTheDocument();
  });

  it.each(['isDisabled', 'isReadOnly'] as const)(
    'keeps the menu closed when accepting a clear makes the field %s',
    async prop => {
      const search = vi.fn(() => [person]);
      const source = createRemoteSearchSource(search, {
        debounceMs: 0,
        minQueryLength: 0,
      });
      function Example() {
        const [value, setValue] = useState<SearchableItem | null>(person);
        return (
          <AutocompleteInput
            hasEntriesOnFocus
            isDisabled={prop === 'isDisabled' && value == null}
            isReadOnly={prop === 'isReadOnly' && value == null}
            label="Assignee"
            onChange={setValue}
            searchSource={source}
            value={value}
          />
        );
      }
      render(<Example />);
      await userEvent.tab();
      await userEvent.keyboard('{Delete}');
      await act(async () => {
        await new Promise(resolve => {
          setTimeout(resolve, 20);
        });
      });
      expect(
        screen.queryByRole('button', {name: person.label}),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('combobox')).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    },
  );

  it('shows text typed after a rejected clear', async () => {
    render(
      <AutocompleteInput
        label="Assignee"
        onChange={vi.fn()}
        searchSource={searchSource}
        value={person}
      />,
    );
    await userEvent.tab();
    await userEvent.keyboard('{Delete}Bo');
    expect(screen.getByRole('combobox')).toHaveValue('Bo');
    expect(
      screen.queryByRole('button', {name: person.label}),
    ).not.toBeInTheDocument();
  });

  it('shows a value the parent sets after the user typed in an empty field', async () => {
    const props = {label: 'Assignee', searchSource, onChange: vi.fn()};
    const {rerender} = render(<AutocompleteInput {...props} value={null} />);
    await userEvent.type(screen.getByRole('combobox'), 'Bo');
    rerender(<AutocompleteInput {...props} value={person} />);
    expect(
      screen.getByRole('button', {name: person.label}),
    ).toBeInTheDocument();
  });

  it('shows a value the parent sets after a late clear and more typing', async () => {
    const props = {label: 'Assignee', searchSource, onChange: vi.fn()};
    const {rerender} = render(<AutocompleteInput {...props} value={person} />);
    await userEvent.tab();
    await userEvent.keyboard('{Delete}Bo');
    rerender(<AutocompleteInput {...props} value={null} />);
    expect(screen.getByRole('combobox')).toHaveValue('Bo');
    rerender(<AutocompleteInput {...props} value={person} />);
    expect(
      screen.getByRole('button', {name: person.label}),
    ).toBeInTheDocument();
  });

  it('moves focus to the input synchronously when editing starts', async () => {
    await renderWithFocusedTag(false);
    fireEvent.keyDown(screen.getByRole('button', {name: person.label}), {
      key: 'Delete',
    });
    const input = screen.getByRole<HTMLInputElement>('combobox');
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(person.label.length);
  });

  it.each([true, false])(
    'handles Backspace right after picking an option with hasClear: %s',
    async hasClear => {
      function Example() {
        const [value, setValue] = useState<SearchableItem | null>(null);
        return (
          <AutocompleteInput
            hasClear={hasClear}
            label="Assignee"
            onChange={setValue}
            searchSource={searchSource}
            value={value}
          />
        );
      }
      render(<Example />);
      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'Ada');
      await screen.findByRole('option', {hidden: true});
      await userEvent.keyboard('{Enter}');
      expect(
        screen.getByRole('button', {name: person.label}),
      ).toBeInTheDocument();
      expect(input).toHaveFocus();
      await userEvent.keyboard('{Backspace}');
      expect(
        screen.queryByRole('button', {name: person.label}),
      ).not.toBeInTheDocument();
      expect(input).toHaveFocus();
      expect(input).toHaveValue(hasClear ? '' : person.label);
    },
  );

  it('lists the entries after a clear with hasEntriesOnFocus', async () => {
    const source = {
      query: vi.fn<typeof searchSource.query>((_query, {onResults}) => {
        onResults({isLoading: false, items: [person]});
      }),
    };
    function Example() {
      const [value, setValue] = useState<SearchableItem | null>(person);
      return (
        <AutocompleteInput
          hasEntriesOnFocus
          label="Assignee"
          onChange={setValue}
          searchSource={source}
          value={value}
        />
      );
    }
    render(<Example />);
    await userEvent.tab();
    await userEvent.keyboard('{Delete}');
    expect(source.query).toHaveBeenCalledExactlyOnceWith('', expect.anything());
    expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(
      screen.getByRole('option', {hidden: true, name: person.label}),
    ).toBeInTheDocument();
  });

  it('exposes the field context on the selected tag', async () => {
    const props = {label: 'Assignee', searchSource, onChange: vi.fn()};
    const {rerender} = render(
      <AutocompleteInput
        {...props}
        description="Who owns this"
        isRequired
        status={{type: 'error', message: 'User is inactive'}}
        value={person}
      />,
    );
    const group = screen.getByRole('group', {name: 'Assignee Required'});
    expect(group).toHaveAccessibleDescription('Who owns this User is inactive');
    expect(group).toContainElement(
      screen.getByRole('button', {name: person.label}),
    );

    rerender(
      <InputGroup label="Ticket">
        <AutocompleteInput {...props} isRequired value={person} />
      </InputGroup>,
    );
    expect(
      screen.getByRole('group', {name: 'Assignee Required'}),
    ).toBeInTheDocument();

    // The input takes over once it is visible.
    await userEvent.click(screen.getByRole('button', {name: person.label}));
    expect(
      screen.queryByRole('group', {name: 'Assignee Required'}),
    ).not.toBeInTheDocument();
  });

  it('accepts an immediate clear even when the click does not focus Clear', async () => {
    function Example() {
      const [value, setValue] = useState<SearchableItem | null>(person);
      return (
        <AutocompleteInput
          label="Assignee"
          onChange={setValue}
          searchSource={searchSource}
          value={value}
        />
      );
    }
    render(<Example />);
    const clear = screen.getByRole('button', {name: 'Clear Assignee'});
    clear.addEventListener('mousedown', event => event.preventDefault());
    await userEvent.click(clear);
    expect(screen.getByRole('combobox')).toHaveFocus();
    expect(screen.getByText('Removed ' + person.label)).toBeInTheDocument();
  });

  it('preloads when Clear focuses the input without opening the menu', async () => {
    const source = {preload: vi.fn(), query: vi.fn()};
    function Example() {
      const [value, setValue] = useState<SearchableItem | null>(person);
      return (
        <AutocompleteInput
          label="Assignee"
          onChange={setValue}
          searchSource={source}
          value={value}
        />
      );
    }
    render(<Example />);
    await userEvent.click(screen.getByRole('button', {name: 'Clear Assignee'}));
    expect(screen.getByRole('combobox')).toHaveFocus();
    expect(source.preload).toHaveBeenCalledOnce();
    expect(source.query).not.toHaveBeenCalled();
  });
});
