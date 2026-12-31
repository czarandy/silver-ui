import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  createStaticSearchSource,
  type SearchableItem,
} from 'components/AutocompleteInput';
import {inputRecipe, inputStyles} from 'components/Field/inputStyles';
import {InputGroup} from 'components/InputGroup';
import {InputGroupText} from 'components/InputGroup/InputGroupText';
import {TagsInput} from 'components/TagsInput/TagsInput';
import {SizeContext} from 'internal/SizeContext';
import {
  assertNonNull,
  createResizeObserverStub,
  stubTokenizedGapComputedStyle,
} from 'internal/testHelpers';

const items: SearchableItem[] = [
  {id: 'ada', label: 'Ada Lovelace'},
  {id: 'grace', label: 'Grace Hopper'},
  {id: 'katherine', label: 'Katherine Johnson'},
];

const emptySource = createStaticSearchSource<SearchableItem>([]);
const showPopover = vi.fn(function (this: HTMLElement) {
  this.setAttribute('popover-open', '');
});
const hidePopover = vi.fn(function (this: HTMLElement) {
  this.removeAttribute('popover-open');
});

async function tick(): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, 50);
  });
}

beforeAll(() => {
  globalThis.ResizeObserver = createResizeObserverStub().ResizeObserverStub;
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value: showPopover,
  });
  Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
    configurable: true,
    value: hidePopover,
  });
});

beforeEach(() => {
  showPopover.mockClear();
  hidePopover.mockClear();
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

describe('TagsInput', () => {
  it('does not open the menu when a tag is removed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TagsInput
        label="People"
        onChange={onChange}
        searchSource={emptySource}
        value={items.slice(0, 2)}
      />,
    );

    const remove = screen.getByRole('button', {name: 'Remove Ada Lovelace'});
    showPopover.mockClear();
    await user.click(remove);
    await act(tick);

    expect(onChange).toHaveBeenCalledOnce();
    expect(showPopover).not.toHaveBeenCalled();
    expect(remove).not.toHaveAttribute('aria-haspopup');
  });

  it('inherits the ambient size', () => {
    render(
      <SizeContext value="lg">
        <TagsInput
          data-testid="tags"
          label="People"
          onChange={() => {}}
          searchSource={createStaticSearchSource(items)}
          value={[]}
        />
      </SizeContext>,
    );

    expect(screen.getByTestId('tags')).toHaveClass(inputRecipe({size: 'lg'}));
  });

  it('submits each selected item ID with htmlName', () => {
    render(
      <form data-testid="form">
        <TagsInput
          htmlName="team"
          label="Team"
          onChange={() => {}}
          searchSource={emptySource}
          value={[items[0], items[2]]}
        />
        <TagsInput
          htmlName="disabled"
          isDisabled
          label="Disabled"
          onChange={() => {}}
          searchSource={emptySource}
          value={[items[1]]}
        />
      </form>,
    );

    const formData = new FormData(screen.getByTestId('form'));
    expect(formData.getAll('team')).toEqual(['ada', 'katherine']);
    expect(formData.has('disabled')).toBe(false);
  });

  it('adds a selected item', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TagsInput
        label="Team"
        onChange={onChange}
        searchSource={createStaticSearchSource(items)}
        value={[]}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Team'}), 'ada');
    await user.click(screen.getByText('Ada Lovelace'));

    expect(onChange).toHaveBeenCalledWith([items[0]], {
      item: items[0],
      type: 'add',
    });
  });

  it('forwards arbitrary data attributes to the data-testid element', () => {
    render(
      <TagsInput
        data-testid="team"
        data-tracking-id="custom"
        label="Team"
        onChange={vi.fn()}
        searchSource={createStaticSearchSource(items)}
        value={[]}
      />,
    );

    expect(screen.getByTestId('team')).toHaveAttribute(
      'data-tracking-id',
      'custom',
    );
  });

  it('anchors the menu to the wrapper and keeps the anchor while open', async () => {
    const user = userEvent.setup();

    render(
      <TagsInput
        data-testid="team"
        label="Team"
        onChange={vi.fn()}
        searchSource={createStaticSearchSource(items)}
        value={[]}
      />,
    );

    // The wrapper is an ancestor of the menu's Popover, so its ref is only
    // populated after the Popover's layout effects have run.
    const wrapper = screen.getByTestId('team');
    const anchorName = getStyleProperty(wrapper, 'anchorName');
    expect(anchorName).not.toBe('');
    expect(getStyleProperty(getMenuLayer(), 'positionAnchor')).toBe(anchorName);

    const assignedAnchorNames: string[] = [];
    Object.defineProperty(wrapper.style, 'anchorName', {
      configurable: true,
      get: () => anchorName,
      set: (value: string) => assignedAnchorNames.push(value),
    });

    await user.type(screen.getByRole('combobox', {name: 'Team'}), 'ada');
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();

    expect(assignedAnchorNames).not.toContain('');
  });

  it('clears the typed query after selecting an item', async () => {
    const user = userEvent.setup();

    function ControlledTagsInput(): React.JSX.Element {
      const [value, setValue] = useState<SearchableItem[]>([]);
      return (
        <TagsInput
          label="Team"
          onChange={setValue}
          searchSource={createStaticSearchSource(items)}
          value={value}
        />
      );
    }

    render(<ControlledTagsInput />);

    const input = screen.getByRole('combobox', {name: 'Team'});
    await user.type(input, 'ada');
    await user.click(screen.getByText('Ada Lovelace'));

    expect(input).toHaveValue('');
  });

  it('removes a selected tag', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TagsInput
        label="Team"
        onChange={onChange}
        searchSource={createStaticSearchSource(items)}
        value={[items[0]]}
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Remove Ada Lovelace'}));

    expect(onChange).toHaveBeenCalledWith([], {
      item: items[0],
      type: 'remove',
    });
  });

  // Several controls inside TagsInput carry `role="status"` (Button hosts one
  // for its loading state), so these assert on the announced text itself and
  // check that it landed in a polite live region.
  describe('screen reader announcements', () => {
    it('announces a removed tag', async () => {
      const user = userEvent.setup();

      render(
        <TagsInput
          label="Team"
          onChange={vi.fn()}
          searchSource={createStaticSearchSource(items)}
          value={[items[0]]}
        />,
      );

      await user.click(
        screen.getByRole('button', {name: 'Remove Ada Lovelace'}),
      );

      await waitFor(() => {
        expect(screen.getByText('Removed Ada Lovelace')).toHaveAttribute(
          'aria-live',
          'polite',
        );
      });
    });

    it('announces an added tag', async () => {
      const user = userEvent.setup();

      render(
        <TagsInput
          label="Team"
          onChange={vi.fn()}
          searchSource={createStaticSearchSource(items)}
          value={[]}
        />,
      );

      await user.type(screen.getByRole('combobox', {name: 'Team'}), 'ada');
      await user.click(screen.getByText('Ada Lovelace'));

      await waitFor(() => {
        expect(screen.getByText('Added Ada Lovelace')).toHaveAttribute(
          'aria-live',
          'polite',
        );
      });
    });

    it('announces clearing every tag', async () => {
      const user = userEvent.setup();

      render(
        <TagsInput
          hasClear
          label="Team"
          onChange={vi.fn()}
          searchSource={createStaticSearchSource(items)}
          value={[items[0], items[1]]}
        />,
      );

      await user.click(screen.getByRole('button', {name: 'Clear Team'}));

      await waitFor(() => {
        expect(screen.getByText('Cleared tags')).toHaveAttribute(
          'aria-live',
          'polite',
        );
      });
    });
  });

  it.each(['sm', 'md', 'lg'] as const)(
    'uses centered symmetric vertical inset for selected tags in the %s size',
    size => {
      render(
        <TagsInput
          data-testid="tags"
          label="Team"
          onChange={() => {}}
          searchSource={emptySource}
          size={size}
          value={[items[0]]}
        />,
      );

      expect(screen.getByTestId('tags')).toHaveClass('silver-py_1px');
      // eslint-disable-next-line testing-library/no-node-access -- the anonymous layout wrapper has no accessible role; its direct-child position is what this assertion pins
      const tag = assertNonNull(screen.getByText('Ada Lovelace').parentElement);
      // eslint-disable-next-line testing-library/no-node-access -- see above
      expect(assertNonNull(tag.parentElement)).toHaveClass(
        'silver-d_inline-flex',
        'silver-ai_center',
      );
    },
  );

  it('removes last tag on backspace when input is empty', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TagsInput
        label="Team"
        onChange={onChange}
        searchSource={createStaticSearchSource(items)}
        value={[items[0], items[1]]}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Team'});
    await user.click(input);
    await user.keyboard('{Backspace}');

    expect(onChange).toHaveBeenCalledWith([items[0]], {
      item: items[1],
      type: 'remove',
    });
  });

  it('offers the cleared tags in the menu that opens after Clear', async () => {
    const user = userEvent.setup();

    function ControlledTagsInput(): React.JSX.Element {
      const [value, setValue] = useState<SearchableItem[]>([
        items[0],
        items[1],
      ]);
      return (
        <TagsInput
          hasClear
          hasEntriesOnFocus
          label="Team"
          onChange={setValue}
          searchSource={createStaticSearchSource(items)}
          value={value}
        />
      );
    }

    render(<ControlledTagsInput />);
    act(() => screen.getByRole('button', {name: 'Clear Team'}).focus());
    await user.keyboard('{Enter}');

    await waitFor(() =>
      expect(
        screen
          .getAllByRole('option', {hidden: true})
          .map(option => option.textContent),
      ).toEqual(items.map(item => item.label)),
    );
  });

  it('leaves focus where onChange moved it and keeps the menu closed', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TagsInput
          hasEntriesOnFocus
          label="Team"
          onChange={() => screen.getByRole('button', {name: 'Next'}).focus()}
          searchSource={createStaticSearchSource(items)}
          value={[]}
        />
        <button type="button">Next</button>
      </>,
    );
    const input = screen.getByRole('combobox', {name: 'Team'});

    await user.tab();
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'));
    await user.keyboard('{Enter}');
    await act(async () => {
      await tick();
    });

    expect(screen.getByRole('button', {name: 'Next'})).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  describe('when the tags change after a search', () => {
    const query = vi.fn();
    const staticSource = createStaticSearchSource(items);
    const countingSource: typeof staticSource = {
      ...staticSource,
      query: (...args) => {
        query(...args);
        staticSource.query(...args);
      },
    };

    function Example({
      hasCreate,
      maxMenuItems,
      value,
    }: {
      hasCreate?: boolean;
      maxMenuItems?: number;
      value: SearchableItem[];
    }): React.JSX.Element {
      const [tags, setTags] = useState(value);
      return (
        <>
          <TagsInput
            hasClear
            hasCreate={hasCreate}
            hasEntriesOnFocus
            label="Team"
            maxMenuItems={maxMenuItems}
            onChange={setTags}
            searchSource={countingSource}
            value={tags}
          />
          <button onClick={() => setTags([items[0], items[1]])} type="button">
            Add Grace
          </button>
          <button onClick={() => setTags(items)} type="button">
            Add all
          </button>
        </>
      );
    }

    function getHighlighted(input: HTMLElement): string | null | undefined {
      const id = input.getAttribute('aria-activedescendant');
      return screen
        .queryAllByRole('option', {hidden: true})
        .find(option => option.id === id)?.textContent;
    }

    function getOptions(): (string | null)[] {
      return screen
        .queryAllByRole('option', {hidden: true})
        .map(option => option.textContent);
    }

    beforeEach(() => {
      query.mockClear();
    });

    it('offers a tag removed with Backspace again, without searching', async () => {
      const user = userEvent.setup();
      render(<Example value={[items[0]]} />);
      await user.click(screen.getByRole('combobox', {name: 'Team'}));
      expect(getOptions()).toEqual(['Grace Hopper', 'Katherine Johnson']);
      const searches = query.mock.calls.length;

      await user.keyboard('{Backspace}');

      expect(getOptions()).toEqual(items.map(item => item.label));
      expect(query).toHaveBeenCalledTimes(searches);
    });

    it('keeps the same option highlighted when others appear above it', async () => {
      const user = userEvent.setup();
      render(<Example value={[items[0]]} />);
      const input = screen.getByRole('combobox', {name: 'Team'});
      await user.click(input);
      expect(getHighlighted(input)).toBe('Grace Hopper');

      await user.keyboard('{Backspace}');

      expect(getHighlighted(input)).toBe('Grace Hopper');
    });

    it('drops a tag added from outside and highlights the next option', async () => {
      const user = userEvent.setup();
      render(<Example value={[items[0]]} />);
      const input = screen.getByRole('combobox', {name: 'Team'});
      await user.click(input);

      fireEvent.click(screen.getByRole('button', {name: 'Add Grace'}));

      expect(getOptions()).toEqual(['Katherine Johnson']);
      expect(getHighlighted(input)).toBe('Katherine Johnson');
    });

    it('closes the list when no option is left', async () => {
      const user = userEvent.setup();
      render(<Example value={[items[0]]} />);
      const input = screen.getByRole('combobox', {name: 'Team'});
      await user.click(input);
      expect(input).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(screen.getByRole('button', {name: 'Add all'}));

      expect(input).toHaveAttribute('aria-expanded', 'false');
    });

    it('fills the list back up to maxMenuItems', async () => {
      const user = userEvent.setup();
      render(<Example maxMenuItems={1} value={[items[0]]} />);
      await user.click(screen.getByRole('combobox', {name: 'Team'}));
      expect(getOptions()).toEqual(['Grace Hopper']);

      fireEvent.click(screen.getByRole('button', {name: 'Add Grace'}));

      expect(getOptions()).toEqual(['Katherine Johnson']);
    });

    it('highlights the first option when Clear refills an empty list', async () => {
      const user = userEvent.setup();
      render(<Example value={items} />);
      const input = screen.getByRole('combobox', {name: 'Team'});
      await user.click(input);
      expect(getOptions()).toEqual([]);

      await user.click(screen.getByRole('button', {name: 'Clear Team'}));

      await waitFor(() => expect(getHighlighted(input)).toBe('Ada Lovelace'));
    });

    it('keeps the create option listed and highlighted', async () => {
      const user = userEvent.setup();
      render(<Example hasCreate value={[items[0]]} />);
      const input = screen.getByRole('combobox', {name: 'Team'});
      await user.type(input, 'hopper');
      expect(getOptions()).toEqual(['Create "hopper"', 'Grace Hopper']);
      expect(getHighlighted(input)).toBe('Create "hopper"');

      fireEvent.click(screen.getByRole('button', {name: 'Add Grace'}));

      expect(getOptions()).toEqual(['Create "hopper"']);
      expect(getHighlighted(input)).toBe('Create "hopper"');
    });

    it('offers a tag that was picked from the menu and then cleared', async () => {
      const user = userEvent.setup();
      render(<Example value={[]} />);
      await user.click(screen.getByRole('combobox', {name: 'Team'}));
      await user.click(screen.getByText('Ada Lovelace'));
      await user.click(screen.getByRole('button', {name: 'Clear Team'}));

      await waitFor(() =>
        expect(getOptions()).toEqual(items.map(item => item.label)),
      );
    });
  });

  describe('getIsItemRemovable', () => {
    const getIsItemRemovable = (item: SearchableItem) => item.id !== 'ada';

    it('keeps the tag on Backspace without announcing a removal', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <TagsInput
          getIsItemRemovable={getIsItemRemovable}
          label="Team"
          onChange={onChange}
          searchSource={emptySource}
          value={[items[1], items[0]]}
        />,
      );

      expect(
        screen.queryByRole('button', {name: 'Remove Ada Lovelace'}),
      ).not.toBeInTheDocument();
      await user.click(screen.getByRole('combobox', {name: 'Team'}));
      await user.keyboard('{Backspace}');

      // Announcements are written on the next frame.
      await act(
        async () =>
          new Promise<void>(resolve => {
            requestAnimationFrame(() => resolve());
          }),
      );
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.queryByText(/^Removed/)).not.toBeInTheDocument();
    });

    it('clears only the removable tags', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <TagsInput
          getIsItemRemovable={getIsItemRemovable}
          hasClear
          label="Team"
          onChange={onChange}
          searchSource={emptySource}
          value={items}
        />,
      );

      await user.click(screen.getByRole('button', {name: 'Clear Team'}));

      expect(onChange).toHaveBeenCalledExactlyOnceWith([items[0]], {
        items: [items[1], items[2]],
        type: 'remove-all',
      });
    });

    it('hides Clear when no tag is removable', () => {
      render(
        <TagsInput
          getIsItemRemovable={getIsItemRemovable}
          hasClear
          label="Team"
          onChange={() => {}}
          searchSource={emptySource}
          value={[items[0]]}
        />,
      );

      expect(
        screen.queryByRole('button', {name: 'Clear Team'}),
      ).not.toBeInTheDocument();
    });
  });

  it('clears all tags with clear button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const selected = [items[0], items[1]];

    render(
      <TagsInput
        hasClear
        label="Team"
        onChange={onChange}
        searchSource={createStaticSearchSource(items)}
        value={selected}
      />,
    );

    const clearButton = screen.getByRole('button', {name: 'Clear Team'});
    expect(clearButton).toHaveClass(inputStyles.clearButton);
    await user.click(clearButton);

    expect(onChange).toHaveBeenCalledWith([], {
      items: selected,
      type: 'remove-all',
    });
  });

  it('does not show clear button when no tags', () => {
    render(
      <TagsInput
        hasClear
        label="Team"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={[]}
      />,
    );

    expect(
      screen.queryByRole('button', {name: 'Clear Team'}),
    ).not.toBeInTheDocument();
  });

  it('disables all inputs when isDisabled is true', () => {
    render(
      <TagsInput
        isDisabled
        label="Team"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={[items[0]]}
      />,
    );

    expect(screen.getByRole('combobox', {name: 'Team'})).toBeDisabled();
  });

  it('keeps the input focusable but not editable at maxEntries', () => {
    render(
      <TagsInput
        label="Team"
        maxEntries={2}
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={[items[0], items[1]]}
      />,
    );

    const input = screen.getByRole('combobox', {name: 'Team'});
    expect(input).toBeEnabled();
    expect(input).toHaveAttribute('readonly');
  });

  it.each([
    [1, 'Added Ada Lovelace. Limit of 1 reached.'],
    [2, 'Added Ada Lovelace'],
  ])(
    'announces the limit only when the added tag reaches maxEntries (%i)',
    async (maxEntries, message) => {
      const user = userEvent.setup();
      render(
        <TagsInput
          hasEntriesOnFocus
          label="Team"
          maxEntries={maxEntries}
          onChange={() => {}}
          searchSource={createStaticSearchSource(items)}
          value={[]}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Team'}));
      await user.click(await screen.findByText('Ada Lovelace'));

      expect(await screen.findByText(message)).toHaveAttribute(
        'aria-live',
        'polite',
      );
    },
  );

  it('announces the limit when a created tag reaches maxEntries', async () => {
    const user = userEvent.setup();
    render(
      <TagsInput
        hasCreate
        label="Team"
        maxEntries={1}
        onChange={() => {}}
        searchSource={emptySource}
        value={[]}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Team'}), 'new');
    await user.click(await screen.findByText('Create "new"'));

    expect(
      await screen.findByText('Added new. Limit of 1 reached.'),
    ).toHaveAttribute('aria-live', 'polite');
  });

  it.each([
    ['Remove Grace Hopper', [items[0]]],
    ['Clear Team', []],
  ])(
    'makes room with the "%s" button at maxEntries',
    async (name, expected) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <TagsInput
          hasClear
          label="Team"
          maxEntries={2}
          onChange={onChange}
          searchSource={emptySource}
          value={[items[0], items[1]]}
        />,
      );

      await user.click(screen.getByRole('button', {name}));

      expect(onChange).toHaveBeenCalledExactlyOnceWith(
        expected,
        expect.anything(),
      );
    },
  );

  it('shows create option for free-text when hasCreate is true', async () => {
    const user = userEvent.setup();

    render(
      <TagsInput
        hasCreate
        label="Tags"
        onChange={() => {}}
        searchSource={emptySource}
        value={[]}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Tags'}), 'new-tag');
    await act(async () => {
      await tick();
    });

    expect(screen.getByText('Create "new-tag"')).toBeInTheDocument();
  });

  it('fires onChange with create type when create option is selected', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TagsInput
        hasCreate
        label="Tags"
        onChange={onChange}
        searchSource={emptySource}
        value={[]}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Tags'}), 'new-tag');
    await act(async () => {
      await tick();
    });
    await user.click(screen.getByText('Create "new-tag"'));

    const call = onChange.mock.calls[0] as [
      SearchableItem[],
      {item: SearchableItem; type: string},
    ];
    expect(call[0][0].id).toBe('new-tag');
    expect(call[0][0].label).toBe('new-tag');
    expect(call[1].type).toBe('create');
    expect(call[1].item.id).toBe('new-tag');
  });

  it('creates a tag from the text without its outer spaces', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TagsInput
        hasCreate
        label="Tags"
        onChange={onChange}
        searchSource={emptySource}
        value={[]}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Tags'}), ' foo ');
    await user.click(screen.getByText('Create "foo"'));

    const item = {id: 'foo', label: 'foo'};
    expect(onChange).toHaveBeenCalledExactlyOnceWith([item], {
      item,
      type: 'create',
    });
  });

  describe('creating a tag that is already selected', () => {
    async function typeQuery(
      query: string,
      props: Pick<
        React.ComponentProps<typeof TagsInput>,
        'createItem' | 'createItemOnBlur' | 'searchSource' | 'value'
      >,
    ) {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <TagsInput hasCreate label="Tags" onChange={onChange} {...props} />,
      );
      await user.type(screen.getByRole('combobox', {name: 'Tags'}), query);
      return onChange;
    }

    it.each([
      ['a created tag', emptySource, {id: 'foo', label: 'foo'}, 'foo'],
      [
        'a tag from the source, ignoring case and outer spaces',
        createStaticSearchSource(items),
        items[0],
        'ada lovelace ',
      ],
    ])(
      'does not offer to create the label of %s',
      async (_, searchSource, tag, query) => {
        await typeQuery(query, {searchSource, value: [tag]});

        expect(screen.getByText('No results found')).toBeInTheDocument();
        expect(screen.queryByText(/^Create/)).not.toBeInTheDocument();
      },
    );

    it('does not offer to create an item whose id is selected', async () => {
      await typeQuery('Countess', {
        createItem: label => ({id: 'ada', label}),
        searchSource: emptySource,
        value: [items[0]],
      });

      expect(screen.queryByText(/^Create/)).not.toBeInTheDocument();
    });

    it('adds nothing on Enter and keeps the text', async () => {
      const onChange = await typeQuery('foo', {
        searchSource: emptySource,
        value: [{id: 'foo', label: 'foo'}],
      });
      const input = screen.getByRole('combobox', {name: 'Tags'});
      fireEvent.keyDown(input, {key: 'Enter'});

      expect(onChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('foo');
    });

    it('adds nothing on blur when the label is selected, and clears the text', async () => {
      const onChange = await typeQuery('ada lovelace', {
        createItemOnBlur: label => ({id: label, label}),
        searchSource: emptySource,
        value: [items[0]],
      });
      const input = screen.getByRole('combobox', {name: 'Tags'});
      act(() => input.blur());

      expect(onChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('');
    });

    it('adds nothing if createItem returns a selected id on commit', async () => {
      let id = 'new';
      const onChange = await typeQuery('Countess', {
        createItem: label => ({id, label}),
        searchSource: emptySource,
        value: [items[0]],
      });
      id = 'ada';
      // Not user.click: hovering renders again and withdraws the option.
      fireEvent.click(screen.getByText('Create "Countess"'));

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  it('adds the typed text and clears it when focus leaves with createItemOnBlur', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onQueryChange = vi.fn();

    render(
      <>
        <TagsInput
          createItemOnBlur={rawValue => ({id: rawValue, label: rawValue})}
          label="Tags"
          onChange={onChange}
          onQueryChange={onQueryChange}
          searchSource={emptySource}
          value={[]}
        />
        <button type="button">Elsewhere</button>
      </>,
    );

    const input = screen.getByRole('combobox', {name: 'Tags'});
    await user.type(input, ' new-tag ');
    await user.click(screen.getByRole('button', {name: 'Elsewhere'}));

    expect(onChange).toHaveBeenCalledWith([{id: 'new-tag', label: 'new-tag'}], {
      item: {id: 'new-tag', label: 'new-tag'},
      type: 'create',
    });
    expect(input).toHaveValue('');
    expect(onQueryChange).toHaveBeenLastCalledWith('');
  });

  it('keeps the typed text when createItemOnBlur returns null', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <>
        <TagsInput
          createItemOnBlur={() => null}
          label="Tags"
          onChange={onChange}
          searchSource={emptySource}
          value={[]}
        />
        <button type="button">Elsewhere</button>
      </>,
    );

    const input = screen.getByRole('combobox', {name: 'Tags'});
    await user.type(input, 'not valid');
    await user.click(screen.getByRole('button', {name: 'Elsewhere'}));

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('not valid');
  });

  it('clears an already-selected entry on blur without adding it again', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <>
        <TagsInput
          createItemOnBlur={rawValue => ({id: rawValue, label: rawValue})}
          label="Tags"
          onChange={onChange}
          searchSource={emptySource}
          value={[{id: 'new-tag', label: 'new-tag'}]}
        />
        <button type="button">Elsewhere</button>
      </>,
    );

    const input = screen.getByRole('combobox', {name: 'Tags'});
    await user.type(input, 'new-tag');
    await user.click(screen.getByRole('button', {name: 'Elsewhere'}));

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('');
  });

  it('uses createItem to build the committed item when provided', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TagsInput
        createItem={rawValue => ({
          id: `custom-${rawValue}`,
          label: rawValue.toUpperCase(),
        })}
        hasCreate
        label="Tags"
        onChange={onChange}
        searchSource={emptySource}
        value={[]}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Tags'}), 'new-tag');
    await act(async () => {
      await tick();
    });
    await user.click(screen.getByText('Create "new-tag"'));

    const call = onChange.mock.calls[0] as [
      SearchableItem[],
      {item: SearchableItem; type: string},
    ];
    expect(call[0][0].id).toBe('custom-new-tag');
    expect(call[0][0].label).toBe('NEW-TAG');
    expect(call[1].type).toBe('create');
  });

  describe('when createItem declines the typed text', () => {
    const maxLength = 5;
    const createShortItem = (rawValue: string): SearchableItem | null =>
      rawValue.length > maxLength ? null : {id: rawValue, label: rawValue};

    it('leaves out the create option and keeps the text on Enter', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <TagsInput
          createItem={createShortItem}
          hasCreate
          label="Tags"
          onChange={onChange}
          searchSource={emptySource}
          value={[]}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Tags'});
      await user.type(input, 'short');
      await act(async () => {
        await tick();
      });
      expect(screen.getByText('Create "short"')).toBeInTheDocument();

      await user.type(input, 'er');
      await act(async () => {
        await tick();
      });
      expect(screen.queryByText(/^Create/)).not.toBeInTheDocument();
      expect(screen.getByText('No results found')).toBeInTheDocument();

      await user.keyboard('{Enter}');

      expect(onChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('shorter');
    });

    it('still creates once the text is accepted again', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <TagsInput
          createItem={createShortItem}
          hasCreate
          label="Tags"
          onChange={onChange}
          searchSource={emptySource}
          value={[]}
        />,
      );

      const input = screen.getByRole('combobox', {name: 'Tags'});
      await user.type(input, 'shorter');
      await user.type(input, '{Backspace}{Backspace}');
      await act(async () => {
        await tick();
      });
      await user.keyboard('{Enter}');

      expect(onChange).toHaveBeenCalledWith([{id: 'short', label: 'short'}], {
        item: {id: 'short', label: 'short'},
        type: 'create',
      });
      expect(input).toHaveValue('');
    });

    it('keeps other results selectable for an item type that requires createItem', async () => {
      type Person = SearchableItem & {email: string};
      const people: Person[] = [
        {email: 'ada@example.com', id: 'ada', label: 'Ada Lovelace'},
      ];
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <TagsInput<Person>
          createItem={() => null}
          hasCreate
          label="People"
          onChange={onChange}
          searchSource={createStaticSearchSource(people)}
          value={[]}
        />,
      );

      await user.type(screen.getByRole('combobox', {name: 'People'}), 'Ada');
      await act(async () => {
        await tick();
      });
      expect(screen.queryByText(/^Create/)).not.toBeInTheDocument();
      await user.click(screen.getByText('Ada Lovelace'));

      expect(onChange).toHaveBeenCalledWith(people, {
        item: people[0],
        type: 'add',
      });
    });
  });

  describe('unfocusedInline truncation measurement', () => {
    const TAG_WIDTH = 60;
    const INDICATOR_WIDTH = 40;
    // Chosen so the real 4px token gap (gap={1}) decides the outcome: two
    // 60px tags plus the reserved 40px indicator need 160px at gap 0 (fits)
    // but 168px at 4px gaps (overflows) — a shim resolving gap to 0 would
    // wrongly keep two tags visible.
    const WRAPPER_WIDTH = 164;

    // A tag token's text is exactly its label (the remove button is
    // icon-only), so exact text equality identifies the measured wrappers
    // without touching real layout.
    function truncationWidthFor(element: HTMLElement): number {
      const text = element.textContent;
      if (/^\+\d+ more$/.test(text)) {
        return INDICATOR_WIDTH;
      }
      if (items.some(item => text === item.label)) {
        return TAG_WIDTH;
      }
      return 0;
    }

    beforeEach(() => {
      stubTokenizedGapComputedStyle();
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
        function (this: HTMLElement) {
          return truncationWidthFor(this);
        },
      );
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
        function (this: HTMLElement) {
          return this.dataset.testid === 'tags' ? WRAPPER_WIDTH : 0;
        },
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    function renderTruncated(): void {
      render(
        <TagsInput
          data-testid="tags"
          label="Team"
          onChange={() => {}}
          searchSource={createStaticSearchSource(items)}
          tagOverflowBehavior="unfocusedInline"
          value={[items[0], items[1], items[2]]}
        />,
      );
    }

    // The OverflowList inside TagsInput has no test id; its visible row is
    // the sibling after the inert measurement row.
    function getVisibleRow(): HTMLElement {
      const wrapper = screen.getByTestId('tags');
      // eslint-disable-next-line testing-library/no-node-access -- locate OverflowList's rows structurally; they carry no test ids
      const measureRow = assertNonNull(wrapper.querySelector('[inert]'));
      // eslint-disable-next-line testing-library/no-node-access -- see above
      return assertNonNull(measureRow.nextElementSibling) as HTMLElement;
    }

    it('collapses tags that exceed the wrapper width into "+N more"', () => {
      renderTruncated();

      // 164px wrapper, 60px tags, 4px token gap (gap={1}), 40px indicator:
      // one tag fits alongside the reserved indicator, two collapse.
      const visibleRow = getVisibleRow();
      expect(within(visibleRow).getByText('Ada Lovelace')).toBeInTheDocument();
      expect(within(visibleRow).getByText('+2 more')).toBeInTheDocument();
      expect(
        within(visibleRow).queryByText('Grace Hopper'),
      ).not.toBeInTheDocument();
      expect(
        within(visibleRow).queryByText('Katherine Johnson'),
      ).not.toBeInTheDocument();
    });

    it('expands the collapsed tags on focus', async () => {
      const user = userEvent.setup();
      renderTruncated();

      expect(within(getVisibleRow()).getByText('+2 more')).toBeInTheDocument();

      await user.click(screen.getByRole('combobox', {name: 'Team'}));

      // Focus leaves truncation mode entirely: every tag renders once and
      // no overflow indicator remains.
      expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
      expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
      expect(screen.getByText('Katherine Johnson')).toBeInTheDocument();
      expect(screen.queryByText(/^\+\d+ more$/)).not.toBeInTheDocument();
    });
  });

  it('opens popover when clicking the wrapper area', async () => {
    const user = userEvent.setup();

    render(
      <TagsInput
        data-testid="tags"
        hasEntriesOnFocus
        label="Team"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        value={[items[0]]}
      />,
    );

    const wrapper = screen.getByTestId('tags');
    await user.click(wrapper);
    await act(async () => {
      await tick();
    });

    const input = screen.getByRole('combobox', {name: 'Team'});
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('renders a top-layer popover for tagOverflowBehavior unfocusedLayer', () => {
    render(
      <TagsInput
        data-testid="tags"
        label="Team"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        tagOverflowBehavior="unfocusedLayer"
        value={[items[0], items[1], items[2]]}
      />,
    );

    expect(screen.getByTestId('tags')).toBeInTheDocument();
    expect(screen.getByTestId('tags-layer')).toBeInTheDocument();
  });

  it('opens and closes the layer when tagOverflowBehavior is unfocusedLayer', () => {
    render(
      <TagsInput
        data-testid="tags"
        label="Team"
        onChange={() => {}}
        searchSource={createStaticSearchSource(items)}
        tagOverflowBehavior="unfocusedLayer"
        value={[items[0], items[1], items[2]]}
      />,
    );

    const placeholder = screen.getAllByRole('group', {name: 'Team'})[0];

    act(() => placeholder.focus());
    expect(showPopover).toHaveBeenCalled();

    const input = screen.getByRole('combobox', {name: 'Team', hidden: true});
    expect(input).toHaveFocus();
    act(() => input.blur());
    expect(hidePopover).toHaveBeenCalled();
  });

  it.each(['unfocusedInline', 'unfocusedLayer'] as const)(
    'removes a tag on the first click with tagOverflowBehavior %s',
    async tagOverflowBehavior => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <TagsInput
          label="Team"
          onChange={onChange}
          searchSource={emptySource}
          tagOverflowBehavior={tagOverflowBehavior}
          value={[items[0]]}
        />,
      );

      await user.click(
        screen.getByRole('button', {name: 'Remove Ada Lovelace'}),
      );

      expect(onChange).toHaveBeenCalledWith([], {
        item: items[0],
        type: 'remove',
      });
    },
  );

  it.each(['unfocusedInline', 'unfocusedLayer'] as const)(
    'focuses the input when a tag is clicked with tagOverflowBehavior %s',
    async tagOverflowBehavior => {
      const user = userEvent.setup();
      render(
        <TagsInput
          label="Team"
          onChange={() => {}}
          renderTag={item => <span data-testid="tag">{item.label}</span>}
          searchSource={emptySource}
          tagOverflowBehavior={tagOverflowBehavior}
          value={[items[0]]}
        />,
      );

      // The first copy is the hidden one OverflowList measures.
      await user.click(screen.getAllByTestId('tag')[1]);

      await waitFor(() =>
        expect(
          screen.getByRole('combobox', {name: 'Team', hidden: true}),
        ).toHaveFocus(),
      );
    },
  );

  it('opens a layer that closes on blur when clicked at maxEntries', async () => {
    const user = userEvent.setup();
    render(
      <TagsInput
        label="Team"
        maxEntries={1}
        onChange={() => {}}
        renderTag={item => <span data-testid="tag">{item.label}</span>}
        searchSource={emptySource}
        tagOverflowBehavior="unfocusedLayer"
        value={[items[0]]}
      />,
    );

    // The first copy is the hidden one OverflowList measures.
    await user.click(screen.getAllByTestId('tag')[1]);
    await waitFor(() =>
      expect(
        screen.getByRole('combobox', {name: 'Team', hidden: true}),
      ).toHaveFocus(),
    );
    expect(showPopover).toHaveBeenCalled();
    hidePopover.mockClear();

    await user.tab();
    expect(hidePopover).toHaveBeenCalled();
  });

  it('re-bootstraps results after selecting an item with hasEntriesOnFocus', async () => {
    const user = userEvent.setup();
    const source = createStaticSearchSource(items);

    function Controlled(): React.JSX.Element {
      const [value, setValue] = useState<SearchableItem[]>([]);
      return (
        <TagsInput
          hasEntriesOnFocus
          label="Team"
          onChange={setValue}
          searchSource={source}
          value={value}
        />
      );
    }

    render(<Controlled />);

    const input = screen.getByRole('combobox', {name: 'Team'});
    await user.click(input);
    await act(async () => {
      await tick();
    });

    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();

    await user.click(screen.getByText('Ada Lovelace'));
    await act(async () => {
      await tick();
    });

    expect(input).toHaveAttribute('aria-expanded', 'true');
    const options = screen.getAllByRole('option', {hidden: true});
    const optionLabels = options.map(o => o.textContent);
    expect(optionLabels).not.toContain('Ada Lovelace');
    expect(optionLabels).toContain('Grace Hopper');
    expect(optionLabels).toContain('Katherine Johnson');
  });

  describe('inside an InputGroup', () => {
    const noop = () => {};

    it('names the input via aria-label rather than a field label', () => {
      render(
        <InputGroup label="Recipients">
          <TagsInput
            isLabelHidden
            label="People"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={[]}
          />
        </InputGroup>,
      );

      const input = screen.getByRole('combobox', {name: 'People'});
      expect(input).toHaveAttribute('aria-label', 'People');
      // eslint-disable-next-line testing-library/no-node-access -- the group renders the field label, so no <label> is tied to the input
      expect(input.closest('label')).toBeNull();
    });

    it('is disabled when the group is disabled even if its own isDisabled is false', () => {
      render(
        <InputGroup isDisabled label="Recipients">
          <TagsInput
            isLabelHidden
            label="People"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={[]}
          />
        </InputGroup>,
      );

      expect(screen.getByRole('combobox', {name: 'People'})).toBeDisabled();
    });

    it('hides the clear button when the group is disabled', () => {
      render(
        <InputGroup isDisabled label="Recipients">
          <TagsInput
            hasClear
            isLabelHidden
            label="People"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={[items[0]]}
          />
        </InputGroup>,
      );

      expect(
        screen.queryByRole('button', {name: 'Clear People'}),
      ).not.toBeInTheDocument();
    });

    it('inherits the group size', () => {
      render(
        <InputGroup label="Recipients" size="lg">
          <TagsInput
            data-testid="tags"
            isLabelHidden
            label="People"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            size="sm"
            value={[]}
          />
        </InputGroup>,
      );

      expect(screen.getByTestId('tags')).toHaveClass(inputRecipe({size: 'lg'}));
    });

    it('applies the group status type to the input wrapper', () => {
      render(
        <InputGroup label="Recipients" status={{message: 'Bad', type: 'error'}}>
          <TagsInput
            data-testid="tags"
            isLabelHidden
            label="People"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={[]}
          />
        </InputGroup>,
      );

      expect(screen.getByTestId('tags')).toHaveClass(
        inputRecipe({status: 'error'}),
      );
      expect(
        screen.getByRole('combobox', {name: 'People'}),
      ).not.toHaveAttribute('aria-invalid');
    });

    it('forwards className, style and ref to the wrapper instead of a field', () => {
      const ref = vi.fn<(element: HTMLDivElement | null) => void>();
      const {container} = render(
        <InputGroup label="Recipients">
          <TagsInput
            className="custom-wrapper"
            isLabelHidden
            label="People"
            onChange={noop}
            ref={ref}
            searchSource={createStaticSearchSource(items)}
            style={{maxWidth: 200}}
            value={[]}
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
      // There is no Field in a group, so the ref retargets to the wrapper.
      expect(ref).toHaveBeenCalledWith(wrapper);
    });

    it('keeps its own tag group nested inside the input group', () => {
      render(
        <InputGroup label="Recipients">
          <TagsInput
            data-testid="tags"
            isLabelHidden
            label="People"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            value={[]}
          />
        </InputGroup>,
      );

      // TagsInput's wrapper is itself a role="group" naming the tag
      // collection, so grouping it nests two groups. Both must stay
      // addressable by their own accessible names.
      const group = screen.getByRole('group', {name: 'Recipients'});
      const tagGroup = screen.getByRole('group', {name: 'People'});
      expect(group).toContainElement(tagGroup);
      expect(tagGroup).toBe(screen.getByTestId('tags'));
      // The tag group must be a *direct* child of the input group -- if a Field
      // root were still rendered in between, the group's border and radius
      // rules would land on the field instead of the control.
      // eslint-disable-next-line testing-library/no-node-access -- direct-child position is exactly what this pins
      expect(Array.from(group.children)).toContain(tagGroup);
    });

    it('makes the collapsed placeholder the group item in layer mode', () => {
      render(
        <InputGroup label="Recipients">
          <InputGroupText>To</InputGroupText>
          <TagsInput
            className="custom-wrapper"
            isLabelHidden
            label="People"
            onChange={noop}
            searchSource={createStaticSearchSource(items)}
            tagOverflowBehavior="unfocusedLayer"
            value={[items[0]]}
          />
        </InputGroup>,
      );

      const group = screen.getByRole('group', {name: 'Recipients'});
      /* eslint-disable testing-library/no-node-access -- asserting the group's
         own child structure is the point: in layer mode the in-flow
         placeholder, not the wrapper, must be the styled group item. */
      const children = Array.from(group.children);
      const items_ = children.filter(child => !child.hasAttribute('popover'));
      // The addon and the collapsed placeholder are the only in-flow items;
      // the layer popover holding the real wrapper must not count as one.
      expect(items_).toHaveLength(2);
      expect(items_[1]).toHaveClass('custom-wrapper');
      expect(children.some(child => child.hasAttribute('popover'))).toBe(true);
      /* eslint-enable testing-library/no-node-access */
    });
  });
});
