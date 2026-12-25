import {act, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {
  AutocompleteInput,
  createStaticSearchSource,
} from 'components/AutocompleteInput';
import {DateInput} from 'components/DateInput/DateInput';
import {DateRangeInput} from 'components/DateRangeInput/DateRangeInput';
import {FileInput} from 'components/FileInput';
import {InputGroup} from 'components/InputGroup';
import {MultiSelect} from 'components/MultiSelect';
import {NumberInput} from 'components/NumberInput/NumberInput';
import {
  SearchFilterInput,
  createSearchFilterInputConfig,
} from 'components/SearchFilterInput';
import {Select} from 'components/Select';
import {TagsInput} from 'components/TagsInput';
import {TextInput} from 'components/TextInput';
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

  const people = [{id: 'ada', label: 'Ada'}];
  const source = createStaticSearchSource(people);
  type Shared = Omit<typeof props, 'onChange'> & {onChange: () => void};
  const fields: Record<
    string,
    (shared: Shared, isEmpty: boolean) => React.JSX.Element
  > = {
    AutocompleteInput: (shared, isEmpty) => (
      <AutocompleteInput
        {...shared}
        searchSource={source}
        value={isEmpty ? null : people[0]}
      />
    ),
    DateRangeInput: (shared, isEmpty) => (
      <DateRangeInput
        {...shared}
        status={error}
        value={isEmpty ? null : range}
      />
    ),
    MultiSelect: (shared, isEmpty) => (
      <MultiSelect
        {...shared}
        options={['Ada']}
        value={isEmpty ? [] : ['Ada']}
      />
    ),
    NumberInput: (shared, isEmpty) => (
      <NumberInput {...shared} units="kg" value={isEmpty ? null : 42} />
    ),
    Select: (shared, isEmpty) => (
      <Select {...shared} options={['Ada']} value={isEmpty ? null : 'Ada'} />
    ),
    TagsInput: (shared, isEmpty) => (
      <TagsInput
        {...shared}
        searchSource={source}
        value={isEmpty ? [] : people}
      />
    ),
    // Its input is disabled until the cleared value renders.
    'TagsInput at maxEntries': (shared, isEmpty) => (
      <TagsInput
        {...shared}
        maxEntries={1}
        searchSource={source}
        value={isEmpty ? [] : people}
      />
    ),
    TimeInput: (shared, isEmpty) => (
      <TimeInput {...shared} status={error} value={isEmpty ? null : time} />
    ),
  };

  it.each(Object.keys(fields))(
    'returns focus to %s after pressing Enter on Clear',
    async name => {
      function Example() {
        const [isEmpty, setIsEmpty] = useState(false);
        return fields[name](
          {...props, onChange: () => setIsEmpty(true)},
          isEmpty,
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
      // The selector skips TagsInput's group, which has the same label.
      const control = screen.getByLabelText('Value', {
        selector: 'button, input',
      });
      // TagsInput focuses on the next frame, which can take over a second to
      // come in CI, so wait for a frame rather than for a fixed time.
      await act(
        async () =>
          new Promise<void>(resolve => {
            requestAnimationFrame(() => resolve());
          }),
      );
      expect(control).toHaveFocus();
    },
  );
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

describe('sm height', () => {
  const items = [{id: 'ada', label: 'Ada'}];
  const source = createStaticSearchSource(items);
  const shared = {...props, size: 'sm'} as const;
  const fields: Record<string, React.ReactElement> = {
    AutocompleteInput: (
      <AutocompleteInput {...shared} searchSource={source} value={items[0]} />
    ),
    DateInput: <DateInput {...shared} value={start} />,
    DateRangeInput: <DateRangeInput {...shared} value={range} />,
    FileInput: (
      <FileInput
        label="Value"
        onChange={() => {}}
        size="sm"
        value={new File([], 'ada.txt')}
      />
    ),
    MultiSelect: <MultiSelect {...shared} options={['Ada']} value={['Ada']} />,
    NumberInput: <NumberInput {...shared} value={42} />,
    Select: <Select {...shared} options={['Ada']} value="Ada" />,
    TagsInput: <TagsInput {...shared} searchSource={source} value={items} />,
    TextInput: <TextInput {...shared} value="Ada" />,
    TimeInput: <TimeInput {...shared} value={time} />,
  };

  it.each(Object.keys(fields))(
    'is not stretched by the Clear button in %s',
    name => {
      render(fields[name]);
      const clear = screen.getByRole('button', {name: 'Clear Value'});
      // The bordered wrapper has no role, and Clear's depth in it varies.
      let wrapper: HTMLElement = clear;
      while (getComputedStyle(wrapper).borderTopWidth !== '1px') {
        // eslint-disable-next-line testing-library/no-node-access
        wrapper = wrapper.parentElement!;
      }
      const {height, top} = wrapper.getBoundingClientRect();
      const button = clear.getBoundingClientRect();
      expect(height).toBeCloseTo(28);
      expect(button.height).toBeCloseTo(28);
      expect(button.top).toBeCloseTo(top);
    },
  );
});
