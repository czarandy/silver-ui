import {act, render, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {
  AutocompleteInput,
  createStaticSearchSource,
} from 'components/AutocompleteInput';
import {DateInput} from 'components/DateInput/DateInput';
import {DateRangeInput} from 'components/DateRangeInput/DateRangeInput';
import {InputGroup} from 'components/InputGroup';
import {MultiSelect} from 'components/MultiSelect';
import {NumberInput} from 'components/NumberInput/NumberInput';
import {
  SearchFilterInput,
  createSearchFilterInputConfig,
} from 'components/SearchFilterInput';
import {Select} from 'components/Select';
import {TagsInput} from 'components/TagsInput';
import {TimeInput} from 'components/TimeInput/TimeInput';
import {plainDateCreate} from 'internal/plainDate';
import {Temporal} from 'internal/temporal';

const start = plainDateCreate(2026, 5, 10);
const range = {start, end: plainDateCreate(2026, 5, 12)};
const time = Temporal.PlainTime.from('09:00');
const error = {type: 'error'} as const;
const props = {label: 'Value', hasClear: true, onChange: () => {}} as const;

describe('InputEndContent', () => {
  it.each(['TimeInput', 'DateInput', 'DateRangeInput'])(
    'keeps Clear in place when a status appears in %s',
    name => {
      function field(status?: typeof error) {
        if (name === 'TimeInput') {
          return <TimeInput {...props} status={status} value={time} />;
        }
        if (name === 'DateInput') {
          return <DateInput {...props} status={status} value={start} />;
        }
        return <DateRangeInput {...props} status={status} value={range} />;
      }
      const {rerender} = render(field());
      const clear = () =>
        screen
          .getByRole('button', {name: 'Clear Value'})
          .getBoundingClientRect();
      const before = clear();
      expect(before.width).toBeGreaterThan(0);
      rerender(field(error));
      expect(clear().left).toBeCloseTo(before.left);
    },
  );

  it.each(['NumberInput', 'TimeInput', 'DateRangeInput'])(
    'returns focus to %s after pressing Enter on Clear',
    async name => {
      function Example() {
        const [empty, setEmpty] = useState(false);
        const shared = {
          ...props,
          onChange: (value: unknown) => setEmpty(value === null),
        };
        if (name === 'NumberInput') {
          return (
            <NumberInput {...shared} units="kg" value={empty ? null : 42} />
          );
        }
        if (name === 'TimeInput') {
          return (
            <TimeInput {...shared} status={error} value={empty ? null : time} />
          );
        }
        return (
          <DateRangeInput
            {...shared}
            status={error}
            value={empty ? null : range}
          />
        );
      }
      render(<Example />);
      const clear = screen.getByRole('button', {name: 'Clear Value'});
      act(() => clear.focus());
      expect(clear).toHaveFocus();
      // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keyboard events update React state.
      await act(async () => {
        await userEvent.keyboard('{Enter}');
      });
      expect(clear).not.toBeVisible();
      expect(screen.getByLabelText('Value')).toHaveFocus();
    },
  );
});

describe('Clear in a combobox field', () => {
  const items = [{id: 'ada', label: 'Ada'}];
  const source = createStaticSearchSource(items);

  it.each([
    'AutocompleteInput',
    'MultiSelect',
    'Select',
    'TagsInput',
    // Its input is disabled until the cleared value renders.
    'TagsInput at maxEntries',
  ])('returns focus to %s after pressing Enter', async name => {
    function Example() {
      const [empty, setEmpty] = useState(false);
      const shared = {...props, onChange: () => setEmpty(true)};
      if (name === 'AutocompleteInput') {
        return (
          <AutocompleteInput
            {...shared}
            searchSource={source}
            value={empty ? null : items[0]}
          />
        );
      }
      if (name === 'MultiSelect') {
        return (
          <MultiSelect
            {...shared}
            options={['Ada']}
            value={empty ? [] : ['Ada']}
          />
        );
      }
      if (name === 'Select') {
        return (
          <Select {...shared} options={['Ada']} value={empty ? null : 'Ada'} />
        );
      }
      return (
        <TagsInput
          {...shared}
          maxEntries={name === 'TagsInput' ? undefined : 1}
          searchSource={source}
          value={empty ? [] : items}
        />
      );
    }
    render(<Example />);
    act(() => screen.getByRole('button', {name: 'Clear Value'}).focus());
    // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keyboard events update React state.
    await act(async () => {
      await userEvent.keyboard('{Enter}');
    });
    expect(
      screen.queryByRole('button', {name: 'Clear Value'}),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
  });
});

describe('status icon', () => {
  const options = ['Ada', 'Grace'];
  const items = options.map(label => ({id: label, label}));
  const source = createStaticSearchSource(items);
  const {config: filterConfig} = createSearchFilterInputConfig([
    {key: 'name', label: 'Name', type: 'string'},
  ] as const);
  const shared = {...props, status: error} as const;
  const fields: Record<string, React.ReactElement> = {
    AutocompleteInput: (
      <AutocompleteInput {...shared} searchSource={source} value={items[0]} />
    ),
    MultiSelect: <MultiSelect {...shared} options={options} value={['Ada']} />,
    SearchFilterInput: (
      <SearchFilterInput
        {...shared}
        config={filterConfig}
        filters={[
          {
            field: 'name',
            operator: 'contains',
            value: {type: 'string', value: 'Ada'},
          },
        ]}
      />
    ),
    Select: <Select {...shared} options={options} value="Ada" />,
    TagsInput: <TagsInput {...shared} searchSource={source} value={items} />,
    'truncated TagsInput': (
      <TagsInput
        {...shared}
        searchSource={source}
        tagOverflowBehavior="unfocusedInline"
        value={items}
      />
    ),
  };

  // `unfocusedLayer` also keeps a copy inside its closed layer, so only rendered
  // icons count.
  function getStatusIconRect(root: HTMLElement): DOMRect {
    // eslint-disable-next-line testing-library/no-node-access -- the status icon is aria-hidden, so it has no queryable role
    const rects = Array.from(root.querySelectorAll('.lucide-circle-x'))
      .map(icon => icon.getBoundingClientRect())
      .filter(rect => rect.width > 0);
    expect(rects).toHaveLength(1);
    return rects[0];
  }

  // An InputGroup shows no message for its children, so there the icon is the
  // only cue besides color.
  it.each(Object.keys(fields))(
    'sits directly before Clear in %s inside an InputGroup',
    name => {
      const {container} = render(
        <InputGroup label="Group">{fields[name]}</InputGroup>,
      );
      const icon = getStatusIconRect(container);
      const clear = screen
        .getByRole('button', {name: 'Clear Value'})
        .getBoundingClientRect();
      expect(clear.left - icon.right).toBeCloseTo(8);
      expect(clear.top + clear.height / 2).toBeCloseTo(
        icon.top + icon.height / 2,
        0,
      );
    },
  );

  it.each(['unfocusedInline', 'unfocusedLayer'] as const)(
    'stays at the end edge of a TagsInput collapsed with %s',
    tagOverflowBehavior => {
      render(
        <div data-testid="frame" style={{width: 400}}>
          <TagsInput
            {...shared}
            hasClear={false}
            searchSource={source}
            tagOverflowBehavior={tagOverflowBehavior}
            value={items}
          />
        </div>,
      );
      const frame = screen.getByTestId('frame');
      // 12px padding and 1px border.
      expect(
        frame.getBoundingClientRect().right - getStatusIconRect(frame).right,
      ).toBeCloseTo(13, 0);
    },
  );
});
