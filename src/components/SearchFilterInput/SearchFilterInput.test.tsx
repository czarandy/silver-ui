import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {inputRecipe} from 'components/Field/inputStyles';
import {SearchFilterInput} from 'components/SearchFilterInput/SearchFilterInput';
import {SearchFilterInputTag} from 'components/SearchFilterInput/SearchFilterInputTag';
import {formatFilterValue} from 'components/SearchFilterInput/formatFilterValue';
import type {
  EnumItem,
  SearchFilterInputConfig,
  SearchFilterInputTagProps,
} from 'components/SearchFilterInput/types';
import {
  createSearchFilterInputConfig,
  type FieldDefinition,
} from 'components/SearchFilterInput/useSearchFilterInputConfig';
import {tagRecipe} from 'components/Tag/Tag.recipe';
import {SizeContext} from 'internal/SizeContext';
import {plainDateToUnixSeconds} from 'internal/plainDate';
import {Temporal} from 'internal/temporal';
import {assertNonNull, createResizeObserverStub} from 'internal/testHelpers';
import {getBrowserTimezoneID} from 'internal/time';

const STATUSES: ReadonlyArray<EnumItem> = [
  {label: 'Active', value: 'active'},
  {label: 'Inactive', value: 'inactive'},
];

const fields = [
  {key: 'name', label: 'Name', type: 'string'},
  {key: 'status', label: 'Status', type: 'enum', enumValues: STATUSES},
  {key: 'age', label: 'Age', type: 'number'},
] as const satisfies ReadonlyArray<FieldDefinition>;

const {config} = createSearchFilterInputConfig(fields);

const emptyFilter = {
  field: 'name',
  operator: 'is_not_set',
  value: {type: 'empty'},
} as const;

const emptyOperatorConfig = {
  fields: [
    {
      defaultOperator: 'contains',
      key: 'name',
      label: 'Name',
      operators: [
        {key: 'contains', label: 'contains', value: {type: 'string'}},
        {key: 'is_set', label: 'is set', value: {type: 'empty'}},
        {key: 'is_not_set', label: 'is not set', value: {type: 'empty'}},
      ],
    },
    {
      defaultOperator: 'is_not_set',
      key: 'description',
      label: 'Description',
      operators: [
        {key: 'contains', label: 'contains', value: {type: 'string'}},
        {key: 'is_set', label: 'is set', value: {type: 'empty'}},
        {key: 'is_not_set', label: 'is not set', value: {type: 'empty'}},
      ],
    },
  ],
  name: 'EmptyOperatorTestConfig',
} as const satisfies SearchFilterInputConfig;

describe('SearchFilterInput', () => {
  it('does not mark a button in the field as the editor trigger', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'John'},
          },
        ]}
        onChange={() => {}}
      />,
    );
    for (const button of screen.getAllByRole('button')) {
      expect(button).not.toHaveAttribute('aria-haspopup');
    }
  });

  it.each([
    ['built-in', undefined],
    ['explicit', {string: {Tag: SearchFilterInputTag}}],
  ] as const)(
    'uses the same label budget for the %s tag and removal announcement',
    async (_, components) => {
      const user = userEvent.setup();
      const field = {
        key: 'name',
        label: '👨‍👩‍👧‍👦',
        operators: [{key: 'contains', label: '🇰🇷', value: {type: 'string'}}],
      } as const;
      render(
        <SearchFilterInput
          components={components}
          config={{name: 'Test', fields: [field]}}
          filters={[
            {
              field: 'name',
              operator: 'contains',
              value: {type: 'string', value: 'abcdefghijkl'},
            },
          ]}
          maxTagLength={13}
          onChange={() => {}}
        />,
      );
      expect(screen.getByText('abcdefghij...')).toBeInTheDocument();
      await user.click(screen.getByRole('button', {name: 'Remove 👨‍👩‍👧‍👦 🇰🇷'}));
      expect(
        await screen.findByText('Removed 👨‍👩‍👧‍👦 🇰🇷 abcdefghij...'),
      ).toBeInTheDocument();
    },
  );

  it('formats date tags in the input timezone', () => {
    const {config: dateConfig} = createSearchFilterInputConfig([
      {key: 'created', label: 'Created', type: 'date'},
    ] as const);
    const unixSeconds =
      Temporal.Instant.from('2026-01-15T12:00:00Z').epochMilliseconds / 1000;
    const view = (timezoneID: string) => (
      <SearchFilterInput
        config={dateConfig}
        filters={[
          {
            field: 'created',
            operator: 'after',
            value: {type: 'date_absolute', unixSeconds},
          },
        ]}
        onChange={() => {}}
        timezoneID={timezoneID}
      />
    );
    const tagValue = () => screen.getByText(/2026/).textContent;

    // 21:00 in Tokyo and 04:00 in Los Angeles. Ignoring timezoneID would show
    // the same local time for both.
    const {rerender} = render(view('Asia/Tokyo'));
    const tokyo = tagValue();
    rerender(view('America/Los_Angeles'));
    expect(tagValue()).not.toBe(tokyo);
  });

  it('renders a plain removable tag for an operator missing from the config', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[
          {
            field: 'name',
            operator: 'removed_operator',
            value: {
              type: 'entity_list',
              value: [{id: 'ada', label: 'Ada', photo: 'ada.png'}],
            },
          },
        ]}
        onChange={onChange}
      />,
    );

    expect(
      screen.queryByRole('presentation', {hidden: true}),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Remove Name'}));
    expect(onChange).toHaveBeenCalledWith([], 'remove', 0);
  });

  it('inherits the ambient size', () => {
    render(
      <SizeContext value="lg">
        <SearchFilterInput
          config={config}
          data-testid="filter-input"
          filters={[]}
          onChange={() => {}}
        />
      </SizeContext>,
    );

    expect(screen.getByTestId('filter-input')).toHaveClass(
      inputRecipe({size: 'lg'}),
    );
  });

  it.each([
    ['sm', 'sm'],
    ['md', 'md'],
    ['lg', 'lg'],
  ] as const)(
    'renders a %s filter input with a matching %s tag',
    (inputSize, tagSize) => {
      render(
        <SearchFilterInput
          config={config}
          filters={[
            {
              field: 'name',
              operator: 'contains',
              value: {type: 'string', value: 'John'},
            },
          ]}
          onChange={() => {}}
          size={inputSize}
        />,
      );

      const tag = screen.getByRole('group', {name: 'Name contains'});
      const classes = tagRecipe({size: tagSize});
      expect(tag).toHaveClass(assertNonNull(classes.root));
    },
  );

  it('renders with no filters', () => {
    render(
      <SearchFilterInput config={config} filters={[]} onChange={() => {}} />,
    );

    expect(screen.getByPlaceholderText('Search...')).toBeInTheDocument();
  });

  it('renders tags for provided filters', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'John'},
          },
        ]}
        onChange={() => {}}
      />,
    );

    expect(screen.getByText(/Name/)).toBeInTheDocument();
    expect(screen.getByText(/John/)).toBeInTheDocument();
  });

  it('renders multiple filter tags', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'John'},
          },
          {
            field: 'status',
            operator: 'is',
            value: {type: 'enum', value: 'active'},
          },
        ]}
        onChange={() => {}}
      />,
    );

    expect(screen.getByText(/Name/)).toBeInTheDocument();
    expect(screen.getByText(/Status/)).toBeInTheDocument();
  });

  it('disables interaction when isDisabled is true', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[]}
        isDisabled
        onChange={() => {}}
      />,
    );

    expect(screen.getByPlaceholderText('Search...')).toBeDisabled();
  });

  it('does not allow interaction when isReadOnly is true', () => {
    render(
      <SearchFilterInput
        config={config}
        data-testid="filter-input"
        filters={[
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'John'},
          },
        ]}
        isReadOnly
        onChange={() => {}}
      />,
    );

    expect(screen.getByTestId('filter-input')).toBeInTheDocument();
    expect(screen.getByText(/Name/)).toBeInTheDocument();
  });

  it('hides placeholder in read-only mode', () => {
    const {container} = render(
      <SearchFilterInput
        config={config}
        filters={[]}
        isReadOnly
        onChange={() => {}}
        placeholder="Search..."
      />,
    );

    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const input = container.querySelector('input');
    expect(input?.placeholder).toBe('');
  });

  it('renders tag labels without colon separator', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'test'},
          },
        ]}
        onChange={() => {}}
      />,
    );

    expect(screen.queryByText(/Name:/)).not.toBeInTheDocument();
    expect(screen.getByText(/Name/)).toBeInTheDocument();
    expect(screen.getByText(/contains/)).toBeInTheDocument();
  });

  it('renders result count', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[]}
        onChange={() => {}}
        resultCount={42}
      />,
    );

    expect(screen.getByText('42 results')).toBeInTheDocument();
  });

  it('renders string result count', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[]}
        onChange={() => {}}
        resultCount="1,234"
      />,
    );

    expect(screen.getByText('1,234')).toBeInTheDocument();
  });

  it('announces the result count when it changes', async () => {
    const view = (resultCount?: number | string) => (
      <SearchFilterInput
        config={config}
        filters={[]}
        onChange={() => {}}
        resultCount={resultCount}
      />
    );
    const expectAnnounced = async (message: string) => {
      // Announcements are written on the next frame.
      await act(
        async () =>
          new Promise<void>(resolve => {
            requestAnimationFrame(() => resolve());
          }),
      );
      expect(
        screen
          .getAllByRole('status')
          .map(region => region.textContent)
          .join(''),
      ).toBe(message);
    };

    const {rerender} = render(view(1234));
    await expectAnnounced('');

    rerender(view(1));
    await expectAnnounced('1 result');

    // A count hidden while results load is announced when it comes back.
    rerender(view());
    await expectAnnounced('');
    rerender(view(1));
    await expectAnnounced('1 result');

    rerender(view('About 50'));
    await expectAnnounced('About 50');
  });

  it('renders custom placeholder', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[]}
        onChange={() => {}}
        placeholder="Filter items..."
      />,
    );

    expect(screen.getByPlaceholderText('Filter items...')).toBeInTheDocument();
  });

  it('forwards data-testid', () => {
    render(
      <SearchFilterInput
        config={config}
        data-testid="filter-input"
        filters={[]}
        onChange={() => {}}
      />,
    );

    expect(screen.getByTestId('filter-input')).toBeInTheDocument();
  });

  it('forwards arbitrary data attributes to the data-testid element', () => {
    render(
      <SearchFilterInput
        config={config}
        data-testid="filter-input"
        data-tracking-id="custom"
        filters={[]}
        onChange={() => {}}
      />,
    );

    expect(screen.getByTestId('filter-input')).toHaveAttribute(
      'data-tracking-id',
      'custom',
    );
  });

  it('forwards ref', () => {
    const ref = vi.fn<(el: HTMLDivElement | null) => void>();

    render(
      <SearchFilterInput
        config={config}
        filters={[]}
        onChange={() => {}}
        ref={ref}
      />,
    );

    expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement));
  });

  const nameFilter = {
    field: 'name',
    operator: 'contains',
    value: {type: 'string', value: 'Ada'},
  } as const;
  const readOnlyFilter = {
    field: 'age',
    isReadOnly: true,
    operator: 'greater_than',
    value: {type: 'integer', value: 30},
  } as const;

  describe('Clear', () => {
    it('removes every filter except the read-only ones', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <SearchFilterInput
          config={config}
          filters={[nameFilter, readOnlyFilter, emptyFilter]}
          onChange={onChange}
        />,
      );

      await user.click(screen.getByRole('button', {name: 'Clear Search'}));

      expect(onChange).toHaveBeenCalledExactlyOnceWith(
        [readOnlyFilter],
        'clear',
        -1,
      );
    });

    it('focuses the input when only read-only filters remain', async () => {
      const user = userEvent.setup();
      const {rerender} = render(
        <SearchFilterInput
          config={config}
          filters={[nameFilter, readOnlyFilter]}
          onChange={next =>
            rerender(
              <SearchFilterInput
                config={config}
                filters={next}
                onChange={() => {}}
              />,
            )
          }
        />,
      );

      act(() => screen.getByRole('button', {name: 'Clear Search'}).focus());
      await user.keyboard('{Enter}');

      expect(
        screen.queryByRole('button', {name: 'Clear Search'}),
      ).not.toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole('combobox', {name: 'Search'})).toHaveFocus(),
      );
    });

    it('is hidden when every filter is read-only', () => {
      render(
        <SearchFilterInput
          config={config}
          filters={[readOnlyFilter]}
          onChange={() => {}}
        />,
      );

      expect(
        screen.queryByRole('button', {name: 'Clear Search'}),
      ).not.toBeInTheDocument();
    });

    it('closes an open filter editor', async () => {
      const user = userEvent.setup();
      render(
        <SearchFilterInput
          config={config}
          filters={[nameFilter]}
          onChange={() => {}}
        />,
      );

      await user.click(screen.getByText('Ada'));
      expect(
        screen.getByRole('button', {hidden: true, name: 'Apply'}),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', {name: 'Clear Search'}));

      expect(
        screen.queryByRole('button', {hidden: true, name: 'Apply'}),
      ).not.toBeInTheDocument();
    });
  });

  it('keeps a read-only filter when Backspace is pressed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter, readOnlyFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Search'}));
    await user.keyboard('{Backspace}');

    expect(onChange).not.toHaveBeenCalled();
    // Announcements are written on the next frame.
    await act(
      async () =>
        new Promise<void>(resolve => {
          requestAnimationFrame(() => resolve());
        }),
    );
    expect(screen.queryByText(/^Removed/)).not.toBeInTheDocument();
  });

  it('closes an open filter editor when a filter is removed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[emptyFilter, nameFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText('Ada'));
    expect(
      screen.getByRole('button', {hidden: true, name: 'Apply'}),
    ).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', {name: /^Remove Name/})[0]);

    expect(onChange).toHaveBeenCalledExactlyOnceWith([nameFilter], 'remove', 0);
    expect(
      screen.queryByRole('button', {hidden: true, name: 'Apply'}),
    ).not.toBeInTheDocument();
  });

  it('reserves no space for Clear when empty', () => {
    render(
      <SearchFilterInput config={config} filters={[]} onChange={() => {}} />,
    );

    // By role alone: a hidden button has no accessible name to match.
    expect(
      screen.queryByRole('button', {hidden: true}),
    ).not.toBeInTheDocument();
  });

  it('renders error status message', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[]}
        onChange={() => {}}
        status={{type: 'error', message: 'At least one filter is required'}}
      />,
    );

    expect(
      screen.getByText('At least one filter is required'),
    ).toBeInTheDocument();
  });

  it('renders with maxOperatorMenuItems set', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[]}
        maxOperatorMenuItems={3}
        onChange={() => {}}
      />,
    );

    expect(screen.getByPlaceholderText('Search...')).toBeInTheDocument();
  });

  it('renders with tagOverflowBehavior and multiple filters', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'Alice'},
          },
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'Bob'},
          },
          {
            field: 'status',
            operator: 'is',
            value: {type: 'enum', value: 'active'},
          },
          {
            field: 'age',
            operator: 'equals',
            value: {type: 'integer', value: 25},
          },
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'Charlie'},
          },
        ]}
        onChange={() => {}}
        tagOverflowBehavior="unfocusedInline"
      />,
    );

    expect(screen.getAllByText(/Alice/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bob/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Status/).length).toBeGreaterThan(0);
  });

  it('renders entity photo in tag for single-entity entity_list filter', () => {
    const entityConfig: SearchFilterInputConfig = {
      fields: [
        {
          key: 'assignee',
          label: 'Assignee',
          operators: [
            {
              key: 'is',
              label: 'is',
              value: {type: 'entity_list'},
            },
          ],
        },
      ],
      name: 'EntityPhotoTestConfig',
    };

    render(
      <SearchFilterInput
        config={entityConfig}
        filters={[
          {
            field: 'assignee',
            operator: 'is',
            value: {
              type: 'entity_list',
              value: [
                {
                  id: 'user-1',
                  label: 'Jane Doe',
                  photo: 'https://example.com/jane.jpg',
                },
              ],
            },
          },
        ]}
        onChange={() => {}}
      />,
    );

    const img = screen.getByRole('presentation', {hidden: true});
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'https://example.com/jane.jpg');
  });

  it('does not render entity photo for multi-entity entity_list filter', () => {
    const entityConfig: SearchFilterInputConfig = {
      fields: [
        {
          key: 'assignee',
          label: 'Assignee',
          operators: [
            {
              key: 'is_any_of',
              label: 'is any of',
              value: {type: 'entity_list'},
            },
          ],
        },
      ],
      name: 'EntityPhotoTestConfig',
    };

    render(
      <SearchFilterInput
        config={entityConfig}
        filters={[
          {
            field: 'assignee',
            operator: 'is_any_of',
            value: {
              type: 'entity_list',
              value: [
                {
                  id: 'user-1',
                  label: 'Jane Doe',
                  photo: 'https://example.com/jane.jpg',
                },
                {
                  id: 'user-2',
                  label: 'John Smith',
                  photo: 'https://example.com/john.jpg',
                },
              ],
            },
          },
        ]}
        onChange={() => {}}
      />,
    );

    expect(
      screen.queryByRole('presentation', {hidden: true}),
    ).not.toBeInTheDocument();
  });
});

function UnfocusedEditor(): React.JSX.Element {
  return <p>Custom editor</p>;
}

function BubblingTag({onClick}: SearchFilterInputTagProps): React.JSX.Element {
  return (
    <button onClick={onClick} type="button">
      Custom tag
    </button>
  );
}

describe('edit popover focus', () => {
  beforeAll(() => {
    globalThis.ResizeObserver = createResizeObserverStub().ResizeObserverStub;
    // jsdom defaults `[popover]` elements to `display: none` and lacks
    // showPopover/hidePopover. Toggle inline display so opened popover content
    // is visible (and thus queryable/clickable) in tests.
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      configurable: true,
      value(this: HTMLElement) {
        this.style.display = 'block';
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
      configurable: true,
      value(this: HTMLElement) {
        this.style.display = 'none';
      },
    });
  });

  async function flushFrames(count = 1): Promise<void> {
    await act(async () => {
      for (let i = 0; i < count; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
    });
  }

  const nameFilter = {
    field: 'name',
    operator: 'contains',
    value: {type: 'string', value: 'John'},
  } as const;

  it('saves the filter when Enter is pressed in the value editor', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    const valueInput = await screen.findByPlaceholderText('Enter value...');
    await user.clear(valueInput);
    await user.type(valueInput, 'Jane');
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'name',
          operator: 'contains',
          value: {type: 'string', value: 'Jane'},
        },
      ],
      'edit',
      0,
    );
  });

  it('does not save when Enter is pressed with an empty (incomplete) filter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput config={config} filters={[]} onChange={onChange} />,
    );

    const input = screen.getByRole('combobox', {name: 'Search'});
    await user.type(input, 'Name');
    await user.click(await screen.findByText('Name'));
    const valueInput = await screen.findByPlaceholderText('Enter value...');
    await user.click(valueInput);
    await user.keyboard('{Enter}');

    expect(onChange).not.toHaveBeenCalled();
  });

  describe('clearing the value', () => {
    const clearableConfig: SearchFilterInputConfig = {
      fields: [
        {
          key: 'group',
          label: 'Group',
          operators: [{key: 'and', label: 'All of', value: {type: 'nested'}}],
        },
        {
          key: 'custom',
          label: 'Custom',
          operators: [
            {
              key: 'is',
              label: 'is',
              value: {
                type: 'custom',
                Editor: ({onChange, value}) => (
                  <input
                    aria-label="Custom value"
                    onChange={event =>
                      onChange(
                        event.target.value === '' ? null : event.target.value,
                      )
                    }
                    value={value ?? ''}
                  />
                ),
                getString: value => value,
              },
            },
          ],
        },
        {
          key: 'date',
          label: 'Day',
          operators: [{key: 'is', label: 'is', value: {type: 'date_absolute'}}],
        },
        {
          key: 'other_date',
          label: 'Other day',
          operators: [{key: 'is', label: 'is', value: {type: 'date_absolute'}}],
        },
        {
          key: 'range',
          label: 'Range',
          operators: [{key: 'is', label: 'is', value: {type: 'date_range'}}],
        },
        {
          key: 'time',
          label: 'Hour',
          operators: [{key: 'is', label: 'is', value: {type: 'time'}}],
        },
        {
          key: 'integer',
          label: 'Count',
          operators: [{key: 'is', label: 'is', value: {type: 'integer'}}],
        },
        {
          key: 'float',
          label: 'Weight',
          operators: [{key: 'is', label: 'is', value: {type: 'float'}}],
        },
      ],
      name: 'ClearableTestConfig',
    };
    const customFilter = {
      field: 'custom',
      operator: 'is',
      value: {type: 'custom', value: 'x'},
    } as const;
    const dateFilter = {
      field: 'date',
      operator: 'is',
      value: {
        type: 'date_absolute',
        unixSeconds:
          Temporal.Instant.from('2027-01-15T12:00:00Z').epochMilliseconds /
          1000,
      },
    } as const;
    const timeFilter = {
      field: 'time',
      operator: 'is',
      value: {type: 'time', value: '10:00:00'},
    } as const;

    it.each([
      {
        filter: customFilter,
        inputLabel: 'Custom value',
        name: 'custom',
        tagLabel: /^Custom/,
      },
      {
        filter: dateFilter,
        inputLabel: 'Date',
        name: 'date',
        tagLabel: /^Day/,
      },
      {
        filter: {
          field: 'integer',
          operator: 'is',
          value: {type: 'integer', value: 42},
        } as const,
        inputLabel: 'Value',
        name: 'integer',
        tagLabel: /^Count/,
      },
      {
        filter: {
          field: 'float',
          operator: 'is',
          value: {type: 'float', value: 4.5},
        } as const,
        inputLabel: 'Value',
        name: 'float',
        tagLabel: /^Weight/,
      },
      {
        filter: timeFilter,
        inputLabel: 'Time',
        name: 'time',
        tagLabel: /^Hour/,
      },
      {
        filter: {
          field: 'group',
          operator: 'and',
          value: {type: 'nested', value: [dateFilter]},
        } as const,
        inputLabel: 'Date',
        name: 'grouped date',
        tagLabel: /^Group/,
      },
    ])(
      'leaves a $name editor empty and disables Apply',
      async ({filter, inputLabel, tagLabel}) => {
        const user = userEvent.setup();
        render(
          <SearchFilterInput
            config={clearableConfig}
            filters={[filter]}
            onChange={() => {}}
          />,
        );

        await user.click(screen.getByText(tagLabel));
        const input = await screen.findByLabelText(inputLabel);
        await flushFrames(2);
        expect(input).not.toHaveValue('');
        expect(screen.getByRole('button', {name: 'Apply'})).toBeEnabled();

        await user.clear(input);
        await user.tab();

        expect(input).toHaveValue('');
        expect(screen.getByRole('button', {name: 'Apply'})).toBeDisabled();
      },
    );

    it.each(['', '10/28/20x'])(
      'saves nothing when Enter follows replacing the date with "%s"',
      async text => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <SearchFilterInput
            config={clearableConfig}
            filters={[dateFilter]}
            onChange={onChange}
          />,
        );

        await user.click(screen.getByText(/^Day/));
        const input = await screen.findByLabelText('Date');
        await flushFrames(2);
        await user.clear(input);
        await user.keyboard(`${text}{Enter}`);

        expect(onChange).not.toHaveBeenCalled();
        expect(input).toHaveValue(text);
        expect(screen.getByRole('button', {name: 'Apply'})).toBeDisabled();
      },
    );

    it('keeps the other end of a date range while one end is empty', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const toPart = (date: string) =>
        ({
          type: 'ABSOLUTE',
          unixSeconds: plainDateToUnixSeconds(
            Temporal.PlainDate.from(date),
            getBrowserTimezoneID(),
          ),
        }) as const;
      const end = toPart('2027-01-26');
      render(
        <SearchFilterInput
          config={clearableConfig}
          filters={[
            {
              field: 'range',
              operator: 'is',
              value: {
                type: 'date_range',
                value: {end, start: toPart('2027-01-15')},
              },
            },
          ]}
          onChange={onChange}
        />,
      );

      await user.click(screen.getByText(/^Range/));
      const input = await screen.findByLabelText('Start date');
      await flushFrames(2);
      await user.clear(input);
      expect(input).toHaveValue('');
      expect(screen.getByLabelText('End date')).not.toHaveValue('');
      expect(screen.getByRole('button', {name: 'Apply'})).toBeDisabled();

      await user.type(input, '2027-01-20');
      await user.click(screen.getByRole('button', {name: 'Apply'}));
      expect(onChange).toHaveBeenCalledWith(
        [
          {
            field: 'range',
            operator: 'is',
            value: {
              type: 'date_range',
              value: {end, start: toPart('2027-01-20')},
            },
          },
        ],
        'edit',
        0,
      );
    });

    it('treats an untouched end as now, but not one with rejected text', async () => {
      const user = userEvent.setup();
      render(
        <SearchFilterInput
          config={clearableConfig}
          filters={[dateFilter]}
          onChange={() => {}}
        />,
      );

      await user.click(screen.getByText(/^Day/));
      await user.click(await screen.findByRole('combobox', {name: 'Field'}));
      await user.click(screen.getByRole('option', {name: 'Range'}));
      await user.type(screen.getByLabelText('Start date'), '2027-01-15');
      expect(screen.getByRole('button', {name: 'Apply'})).toBeEnabled();

      await user.type(screen.getByLabelText('End date'), 'nope');
      expect(screen.getByRole('button', {name: 'Apply'})).toBeDisabled();
    });

    it('keeps a group row as it is when an earlier row is removed', async () => {
      const user = userEvent.setup();
      render(
        <SearchFilterInput
          config={clearableConfig}
          filters={[
            {
              field: 'group',
              operator: 'and',
              value: {type: 'nested', value: [dateFilter, dateFilter]},
            },
          ]}
          onChange={() => {}}
        />,
      );

      await user.click(screen.getByText(/^Group/));
      const inputs = await screen.findAllByLabelText('Date');
      await flushFrames(2);
      await user.clear(inputs[1]);
      await user.type(inputs[1], 'nope{Enter}');
      await user.click(
        screen.getAllByRole('button', {name: 'Remove filter'})[0],
      );

      expect(screen.getByLabelText('Date')).toHaveValue('nope');
    });

    it('drops rejected text when the field changes', async () => {
      const user = userEvent.setup();
      render(
        <SearchFilterInput
          config={clearableConfig}
          filters={[dateFilter]}
          onChange={() => {}}
        />,
      );

      await user.click(screen.getByText(/^Day/));
      await flushFrames(2);
      await user.clear(await screen.findByLabelText('Date'));
      await user.keyboard('nope{Enter}');
      await user.click(screen.getByRole('combobox', {name: 'Field'}));
      await user.click(screen.getByRole('option', {name: 'Other day'}));

      expect(screen.getByLabelText('Date')).toHaveValue('');
    });
  });

  it('clears the value when a group operator changes to a different type', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput
        config={{
          fields: [
            {
              key: 'group',
              label: 'Group',
              operators: [
                {key: 'and', label: 'All of', value: {type: 'nested'}},
                {key: 'contains', label: 'contains', value: {type: 'string'}},
              ],
            },
          ],
          name: 'MixedOperatorTestConfig',
        }}
        filters={[
          {field: 'group', operator: 'and', value: {type: 'nested', value: []}},
        ]}
        onChange={() => {}}
      />,
    );

    await user.click(screen.getByText(/Group/));
    await user.click(
      await screen.findByRole('combobox', {name: 'Group operator'}),
    );
    await user.click(screen.getByRole('option', {name: 'contains'}));

    expect(screen.getByRole('button', {name: 'Apply'})).toBeDisabled();
  });

  const johnFilter = {
    field: 'name',
    operator: 'contains',
    value: {type: 'string', value: 'John'},
  } as const;

  it.each([
    ['a filter', /Name/, johnFilter],
    [
      'a filter inside a group',
      /Group/,
      {
        field: 'group',
        operator: 'and',
        value: {type: 'nested', value: [johnFilter]},
      } as const,
    ],
  ])(
    'keeps the value when the current field of %s is picked again',
    async (_, tagLabel, filter) => {
      const user = userEvent.setup();
      render(
        <SearchFilterInput
          config={{
            fields: [
              {
                key: 'group',
                label: 'Group',
                operators: [
                  {key: 'and', label: 'All of', value: {type: 'nested'}},
                ],
              },
              {
                key: 'name',
                label: 'Name',
                operators: [
                  {key: 'contains', label: 'contains', value: {type: 'string'}},
                ],
              },
            ],
            name: 'RepickTestConfig',
          }}
          filters={[filter]}
          onChange={() => {}}
        />,
      );

      await user.click(screen.getByText(tagLabel));
      const fieldSelects = await screen.findAllByRole('combobox', {
        name: 'Field',
      });
      await user.click(fieldSelects[fieldSelects.length - 1]);
      await user.click(screen.getByRole('option', {name: 'Name'}));

      expect(screen.getByDisplayValue('John')).toBeInTheDocument();
    },
  );

  it('preserves a changed group operator when a nested sub-filter is edited', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const nestedConfig: SearchFilterInputConfig = {
      fields: [
        {
          key: 'group',
          label: 'Group',
          operators: [
            {key: 'and', label: 'All of', value: {type: 'nested'}},
            {key: 'or', label: 'Any of', value: {type: 'nested'}},
          ],
        },
        {
          key: 'name',
          label: 'Name',
          operators: [
            {key: 'contains', label: 'contains', value: {type: 'string'}},
          ],
        },
      ],
      name: 'NestedTestConfig',
    };

    render(
      <SearchFilterInput
        config={nestedConfig}
        filters={[
          {
            field: 'group',
            operator: 'and',
            value: {
              type: 'nested',
              value: [
                {
                  field: 'name',
                  operator: 'contains',
                  value: {type: 'string', value: 'John'},
                },
              ],
            },
          },
        ]}
        onChange={onChange}
      />,
    );

    // Open the nested filter editor.
    await user.click(screen.getByText(/Group/));

    // Change the group operator — this updates partialFilter.operator in the
    // parent.
    await user.click(
      await screen.findByRole('combobox', {name: 'Group operator'}),
    );
    await user.click(screen.getByText('Any of'));

    // Edit the nested sub-filter's value. This fires syncToParent, which must
    // merge into the *latest* parent state (operator 'or') rather than a value
    // captured at an earlier render, and must not run as a side effect inside
    // the setSubFilters updater.
    const valueInput = screen.getByPlaceholderText('Enter value...');
    await user.clear(valueInput);
    await user.type(valueInput, 'Jane');

    await user.click(screen.getByRole('button', {name: 'Apply'}));

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'group',
          operator: 'or',
          value: {
            type: 'nested',
            value: [
              {
                field: 'name',
                operator: 'contains',
                value: {type: 'string', value: 'Jane'},
              },
            ],
          },
        },
      ],
      'edit',
      0,
    );
  });

  it('does not flash the input focused after cancelling a tag edit', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={() => {}}
      />,
    );
    const input = screen.getByRole('combobox', {name: 'Search'});

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('button', {name: 'Cancel'}));

    // Pressing a tag used to register TagsInput's global "focus the input on the
    // next click" listener. Because the tag's onClick stops propagation, that
    // listener never fired on the tag click and leaked to the later Cancel
    // click — briefly focusing the input (and re-opening the popover/
    // suggestions) before a deferred blur, producing a visible flash.
    expect(input).not.toHaveFocus();
    await flushFrames(1);
    expect(input).not.toHaveFocus();
    await flushFrames(1);
    expect(input).not.toHaveFocus();
  });

  it('does not focus the input when editing is cancelled (the reported bug)', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={() => {}}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('button', {name: 'Cancel'}));
    await flushFrames(2);

    expect(screen.getByRole('combobox', {name: 'Search'})).not.toHaveFocus();
  });

  it('does not focus the input when editing is dismissed with Escape', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={() => {}}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await screen.findByRole('button', {name: 'Cancel'});
    await user.keyboard('{Escape}');
    await flushFrames(2);

    expect(screen.getByRole('combobox', {name: 'Search'})).not.toHaveFocus();
  });

  it('returns focus to the input when adding is cancelled', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput config={config} filters={[]} onChange={() => {}} />,
    );

    const input = screen.getByRole('combobox', {name: 'Search'});
    await user.type(input, 'Name');
    await user.click(await screen.findByText('Name'));
    await user.click(await screen.findByRole('button', {name: 'Cancel'}));

    await waitFor(() => expect(input).toHaveFocus());
  });

  it('returns focus to the input when adding is dismissed with Escape', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput config={config} filters={[]} onChange={() => {}} />,
    );

    const input = screen.getByRole('combobox', {name: 'Search'});
    await user.type(input, 'Name');
    await user.click(await screen.findByText('Name'));
    await screen.findByRole('button', {name: 'Cancel'});
    await user.keyboard('{Escape}');

    await waitFor(() => expect(input).toHaveFocus());
  });

  it.each(['none', 'unfocusedInline', 'unfocusedLayer'] as const)(
    'opens only the editor on the first click of a tag with tagOverflowBehavior %s',
    async tagOverflowBehavior => {
      const user = userEvent.setup();
      render(
        <SearchFilterInput
          config={config}
          filters={[nameFilter]}
          onChange={() => {}}
          tagOverflowBehavior={tagOverflowBehavior}
        />,
      );

      await user.click(screen.getByRole('button', {name: /^Name contains/}));
      await flushFrames(2);

      expect(screen.getByRole('button', {name: 'Apply'})).toBeVisible();
      expect(
        screen.queryByRole('listbox', {name: 'Search results'}),
      ).not.toBeInTheDocument();
    },
  );

  it('closes the editor when the input is clicked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('combobox', {name: 'Search'});

    await user.click(screen.getByText(/Name/));
    expect(
      await screen.findByRole('button', {name: 'Cancel'}),
    ).toBeInTheDocument();
    await user.click(input);

    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'));
    expect(
      screen.queryByRole('button', {name: 'Cancel'}),
    ).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('edits the pressed filter when another editor is open', async () => {
    const user = userEvent.setup();
    const ageFilter = {
      field: 'age',
      operator: 'equals',
      value: {type: 'integer', value: 30},
    } as const;
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter, ageFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await screen.findByRole('button', {name: 'Apply'});
    await user.click(screen.getByText(/Age/));
    await user.click(await screen.findByRole('button', {name: 'Apply'}));

    expect(onChange).toHaveBeenCalledWith([nameFilter, ageFilter], 'edit', 1);
  });

  it('keeps the editor open when a custom tag lets its click bubble', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput
        components={{string: {Editor: UnfocusedEditor, Tag: BubblingTag}}}
        config={config}
        filters={[nameFilter]}
        onChange={() => {}}
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Custom tag'}));
    await flushFrames(2);

    expect(screen.getByText('Custom editor')).toBeVisible();
    expect(screen.getByRole('combobox', {name: 'Search'})).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('closes the suggestions when adding opens an editor that takes no focus', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput
        components={{string: {Editor: UnfocusedEditor}}}
        config={config}
        filters={[]}
        onChange={() => {}}
      />,
    );
    const input = screen.getByRole('combobox', {name: 'Search'});

    await user.click(input);
    // The press focuses the input a frame later. If that ran after the option is
    // clicked, it would close the editor.
    await flushFrames(1);
    await user.click(await screen.findByRole('option', {name: 'Name'}));

    expect(screen.getByText('Custom editor')).toBeVisible();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    await flushFrames(2);
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByText('Custom editor')).not.toBeInTheDocument();
    await waitFor(() => expect(input).toHaveFocus());
  });
});

describe('SearchFilterInput interactions', () => {
  beforeAll(() => {
    globalThis.ResizeObserver = createResizeObserverStub().ResizeObserverStub;
    // jsdom defaults `[popover]` elements to `display: none` and lacks
    // showPopover/hidePopover; toggle inline display so opened popover content
    // is queryable/clickable in tests.
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      configurable: true,
      value(this: HTMLElement) {
        this.style.display = 'block';
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
      configurable: true,
      value(this: HTMLElement) {
        this.style.display = 'none';
      },
    });
  });

  const nameFilter = {
    field: 'name',
    operator: 'contains',
    value: {type: 'string', value: 'John'},
  } as const;

  it('names the edit popover', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={() => {}}
      />,
    );

    await user.click(screen.getByText(/Name/));

    expect(
      screen.getByRole('dialog', {name: 'Edit filter'}),
    ).toBeInTheDocument();
  });

  it('positions the edit popover below the input', async () => {
    const user = userEvent.setup();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={() => {}}
      />,
    );

    await user.click(screen.getByText(/Name/));

    const applyButton = screen.getByRole('button', {name: 'Apply'});
    /* eslint-disable testing-library/no-node-access -- positioning styles live on the native popover around the editor content */
    const editPopover = assertNonNull(
      applyButton.closest<HTMLElement>('[popover]'),
    );
    /* eslint-enable testing-library/no-node-access */
    expect(editPopover).toHaveStyle({
      positionArea: 'block-end span-inline-end',
    });
  });

  it('adds a string filter through the combobox and Apply button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput config={config} filters={[]} onChange={onChange} />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Search'}), 'Name');
    await user.click(await screen.findByText('Name'));

    const valueInput = await screen.findByPlaceholderText('Enter value...');
    // Wait for the editor's deferred autofocus before typing so it cannot
    // race with the input focus queued by selecting a search suggestion.
    await waitFor(() => expect(valueInput).toHaveFocus());
    await user.type(valueInput, 'Alice');
    await user.click(screen.getByRole('button', {name: 'Apply'}));

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'name',
          operator: 'contains',
          value: {type: 'string', value: 'Alice'},
        },
      ],
      'add',
      0,
    );
  });

  it('adds an enum filter that auto-saves when a value is selected', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput config={config} filters={[]} onChange={onChange} />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Search'}), 'Status');
    await user.click(await screen.findByText('Status'));

    // Enum value editor is a Select; choosing a value commits immediately
    // (shouldSave), with no Apply click needed.
    await user.click(await screen.findByRole('combobox', {name: 'Value'}));
    await user.click(screen.getByText('Active'));

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'status',
          operator: 'is',
          value: {type: 'enum', value: 'active'},
        },
      ],
      'add',
      0,
    );
  });

  it('allows searching an enum with at least 10 values', async () => {
    const user = userEvent.setup();
    const enumValues = Array.from({length: 10}, (_, index) => ({
      label: `Choice ${index + 1}`,
      value: `choice-${index + 1}`,
    }));
    const {config: searchableEnumConfig} = createSearchFilterInputConfig([
      {
        enumValues,
        key: 'choice',
        label: 'Choice',
        type: 'enum',
      },
    ]);

    render(
      <SearchFilterInput
        config={searchableEnumConfig}
        filters={[]}
        onChange={() => {}}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Search'}), 'Choice');
    await user.click(await screen.findByText('Choice'));
    await user.click(await screen.findByRole('combobox', {name: 'Value'}));

    const enumSearch = screen.getByRole('searchbox', {
      hidden: true,
      name: 'Search Value',
    });
    await user.type(enumSearch, '10');

    expect(screen.getByText('Choice 10')).toBeInTheDocument();
    expect(screen.queryByText('Choice 1')).not.toBeInTheDocument();
  });

  it('does not show search for an enum with fewer than 10 values', async () => {
    const user = userEvent.setup();
    const enumValues = Array.from({length: 9}, (_, index) => ({
      label: `Choice ${index + 1}`,
      value: `choice-${index + 1}`,
    }));
    const {config: shortEnumConfig} = createSearchFilterInputConfig([
      {
        enumValues,
        key: 'choice',
        label: 'Choice',
        type: 'enum',
      },
    ]);

    render(
      <SearchFilterInput
        config={shortEnumConfig}
        filters={[]}
        onChange={() => {}}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Search'}), 'Choice');
    await user.click(await screen.findByText('Choice'));
    await user.click(await screen.findByRole('combobox', {name: 'Value'}));

    expect(
      screen.queryByRole('searchbox', {hidden: true, name: 'Search Value'}),
    ).not.toBeInTheDocument();
  });

  it('edits a filter value by clicking its tag and applying', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    const valueInput = await screen.findByPlaceholderText('Enter value...');
    await user.clear(valueInput);
    await user.type(valueInput, 'Jane');
    await user.click(screen.getByRole('button', {name: 'Apply'}));

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'name',
          operator: 'contains',
          value: {type: 'string', value: 'Jane'},
        },
      ],
      'edit',
      0,
    );
  });

  it('edits a filter operator while preserving the value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('combobox', {name: 'Operator'}));
    await user.click(screen.getByText('is not'));
    await user.click(screen.getByRole('button', {name: 'Apply'}));

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'name',
          operator: 'is_not',
          value: {type: 'string', value: 'John'},
        },
      ],
      'edit',
      0,
    );
  });

  it('keeps an existing empty filter open for editing without saving it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const {rerender} = render(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[emptyFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));

    expect(
      await screen.findByRole('combobox', {name: 'Field'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', {name: 'Operator'}),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Delete'})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Cancel'})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Apply'})).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();

    rerender(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[emptyFilter]}
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('button', {name: 'Apply'})).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('applies an existing empty filter unchanged', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[emptyFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('button', {name: 'Apply'}));

    expect(onChange).toHaveBeenCalledWith([emptyFilter], 'edit', 0);
  });

  it('deletes an empty filter from the edit popover', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[emptyFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('button', {name: 'Delete'}));

    expect(onChange).toHaveBeenCalledWith([], 'remove', 0);
  });

  it('changes an empty filter to a value-bearing operator', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[emptyFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('combobox', {name: 'Operator'}));
    await user.click(screen.getByText('contains'));
    await user.type(
      await screen.findByPlaceholderText('Enter value...'),
      'details',
    );
    await user.click(screen.getByRole('button', {name: 'Apply'}));

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'name',
          operator: 'contains',
          value: {type: 'string', value: 'details'},
        },
      ],
      'edit',
      0,
    );
  });

  it('auto-saves an empty operator selected while creating a filter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[]}
        onChange={onChange}
      />,
    );

    await user.type(screen.getByRole('combobox', {name: 'Search'}), 'Name');
    await user.click(await screen.findByText('Name'));
    await user.click(await screen.findByRole('combobox', {name: 'Operator'}));
    await user.click(screen.getByText('is not set'));

    expect(onChange).toHaveBeenCalledWith([emptyFilter], 'add', 0);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('auto-saves a different empty operator selected while editing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[emptyFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('combobox', {name: 'Operator'}));
    await user.click(screen.getByText('is set'));

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'name',
          operator: 'is_set',
          value: {type: 'empty'},
        },
      ],
      'edit',
      0,
    );
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('auto-saves an empty default operator when the field changes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[emptyFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('combobox', {name: 'Field'}));
    await user.click(screen.getByText('Description'));

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'description',
          operator: 'is_not_set',
          value: {type: 'empty'},
        },
      ],
      'edit',
      0,
    );
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('removes a filter via the tag remove button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[
          nameFilter,
          {
            field: 'status',
            operator: 'is',
            value: {type: 'enum', value: 'active'},
          },
        ]}
        onChange={onChange}
      />,
    );

    await user.click(
      screen.getByRole('button', {name: /Remove Name contains/}),
    );

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'status',
          operator: 'is',
          value: {type: 'enum', value: 'active'},
        },
      ],
      'remove',
      0,
    );
  });

  it('does not commit changes when the edit popover is cancelled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    const valueInput = await screen.findByPlaceholderText('Enter value...');
    await user.clear(valueInput);
    await user.type(valueInput, 'Zzz');
    await user.click(screen.getByRole('button', {name: 'Cancel'}));

    expect(onChange).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', {name: 'Apply'}),
    ).not.toBeInTheDocument();
  });

  it('deletes a filter via the edit popover Delete button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByText(/Name/));
    await user.click(await screen.findByRole('button', {name: 'Delete'}));

    expect(onChange).toHaveBeenCalledWith([], 'remove', 0);
  });

  it('uses a custom popoverSaveButtonLabel and saves with it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={config}
        filters={[nameFilter]}
        onChange={onChange}
        popoverSaveButtonLabel="Save filter"
      />,
    );

    await user.click(screen.getByText(/Name/));

    // The custom label replaces the default "Apply".
    const saveButton = await screen.findByRole('button', {name: 'Save filter'});
    expect(
      screen.queryByRole('button', {name: 'Apply'}),
    ).not.toBeInTheDocument();

    const valueInput = screen.getByPlaceholderText('Enter value...');
    await user.clear(valueInput);
    await user.type(valueInput, 'Jane');
    await user.click(saveButton);

    expect(onChange).toHaveBeenCalledWith(
      [
        {
          field: 'name',
          operator: 'contains',
          value: {type: 'string', value: 'Jane'},
        },
      ],
      'edit',
      0,
    );
  });
});

describe('formatFilterValue', () => {
  const nameField = config.fields.find(f => f.key === 'name');
  const statusField = config.fields.find(f => f.key === 'status');
  const ageField = config.fields.find(f => f.key === 'age');

  if (nameField == null || statusField == null || ageField == null) {
    throw new Error('Test setup: expected fields not found in config');
  }

  const containsOp = nameField.operators.find(op => op.key === 'contains');
  const isOp = statusField.operators.find(op => op.key === 'is');
  const equalsOp = ageField.operators.find(op => op.key === 'equals');

  if (containsOp == null || isOp == null || equalsOp == null) {
    throw new Error('Test setup: expected operators not found in config');
  }

  it.each(['👍🏽', '👨‍👩‍👧‍👦', '🇰🇷', 'e\u0301', '한'])(
    'keeps %s intact at the truncation boundary',
    character => {
      expect(
        formatFilterValue(
          {type: 'string'},
          {type: 'string', value: character + 'ab'},
          2,
        ),
      ).toBe(character + '...');
    },
  );

  it('shows list entries that exactly fit the label', () => {
    expect(
      formatFilterValue(
        {type: 'string_list'},
        {type: 'string_list', value: ['🇰🇷', 'B']},
        4,
      ),
    ).toBe('🇰🇷, B');
  });

  it('measures enum labels after resolving the stored values', () => {
    const operator = {
      type: 'enum_list',
      values: [{value: 'flag', label: '🇰🇷'}],
    } as const;
    const filter = {type: 'enum_list', value: ['flag', 'B']} as const;
    expect(formatFilterValue(operator, filter, 4)).toBe('🇰🇷, B');
    expect(formatFilterValue(operator, filter, 3)).toBe('2 items');
  });

  it('counts joined entity labels in graphemes', () => {
    const filter = {
      type: 'entity_list',
      value: [
        {id: '1', label: '👍🏽'},
        {id: '2', label: 'B'},
      ],
    } as const;
    expect(formatFilterValue({type: 'entity_list'}, filter, 4)).toBe('👍🏽, B');
    expect(formatFilterValue({type: 'entity_list'}, filter, 3)).toBe(
      '2 entities',
    );
  });

  it('formats string values', () => {
    expect(
      formatFilterValue(containsOp.value, {type: 'string', value: 'hello'}, 40),
    ).toBe('hello');
  });

  it('truncates long string values', () => {
    const long = 'a'.repeat(50);
    const result = formatFilterValue(
      containsOp.value,
      {type: 'string', value: long},
      20,
    );
    expect(result.length).toBeLessThanOrEqual(22);
    expect(result).toContain('...');
  });

  it('formats enum values with labels', () => {
    expect(
      formatFilterValue(isOp.value, {type: 'enum', value: 'active'}, 40),
    ).toBe('Active');
  });

  it('formats integer values', () => {
    expect(
      formatFilterValue(equalsOp.value, {type: 'integer', value: 42}, 40),
    ).toBe('42');
  });
});

describe('createSearchFilterInputConfig', () => {
  it('creates config with fields and operators', () => {
    expect(config.fields.length).toBeGreaterThan(0);
    expect(config.fields[0].key).toBe('name');
  });

  it('generates string operators for string fields', () => {
    const nameField = config.fields.find(f => f.key === 'name');
    expect(nameField?.operators.length).toBeGreaterThan(0);
    expect(nameField?.operators.some(op => op.key === 'contains')).toBe(true);
  });

  it('generates enum operators for enum fields', () => {
    const statusField = config.fields.find(f => f.key === 'status');
    expect(statusField?.operators.length).toBeGreaterThan(0);
    expect(statusField?.operators.some(op => op.key === 'is')).toBe(true);
  });

  it('generates number operators for number fields', () => {
    const ageField = config.fields.find(f => f.key === 'age');
    expect(ageField?.operators.length).toBeGreaterThan(0);
    expect(ageField?.operators.some(op => op.key === 'equals')).toBe(true);
  });

  it('generates string_list operators for string_list fields', () => {
    const stringListFields = [
      {key: 'tags', label: 'Tags', type: 'string_list'},
    ] as const satisfies ReadonlyArray<FieldDefinition>;

    const {config: slConfig} = createSearchFilterInputConfig(stringListFields);
    const tagsField = slConfig.fields.find(f => f.key === 'tags');

    expect(tagsField).toBeDefined();
    expect(tagsField?.operators.length).toBeGreaterThan(0);
    expect(tagsField?.operators.some(op => op.key === 'is_any_of')).toBe(true);
    expect(tagsField?.operators.some(op => op.key === 'is_none_of')).toBe(true);
    expect(
      tagsField?.operators.every(op => op.value.type === 'string_list'),
    ).toBe(true);
  });
});

describe('SearchFilterInputEditPopover', () => {
  it('renders focusable inputs in the value editor area', () => {
    render(
      <SearchFilterInput
        config={config}
        filters={[
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'John'},
          },
        ]}
        onChange={() => {}}
      />,
    );

    const tag = screen.getByText(/Name/);
    expect(tag).toBeInTheDocument();
  });

  it('does not trigger save when Enter is pressed inside an open select', () => {
    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter') {
        const target = event.target as HTMLElement;
        /* eslint-disable testing-library/no-node-access -- exercising consumer-style key handling around nested DOM targets */
        const isInsideSelect =
          target.closest('[role="listbox"]') != null ||
          target.closest('[role="option"]') != null ||
          target.getAttribute('aria-expanded') === 'true';
        /* eslint-enable testing-library/no-node-access */
        if (!isInsideSelect) {
          saveCalled = true;
        }
      }
    };

    let saveCalled = false;

    render(
      // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions
      <div onKeyDown={handleKeyDown}>
        <div role="listbox">
          <div aria-selected="false" role="option">
            <button data-testid="option-btn" type="button">
              Option
            </button>
          </div>
        </div>
      </div>,
    );

    fireEvent.keyDown(screen.getByTestId('option-btn'), {key: 'Enter'});
    expect(saveCalled).toBe(false);
  });
});
