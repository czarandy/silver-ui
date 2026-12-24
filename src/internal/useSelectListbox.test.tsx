import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {MultiSelect} from 'components/MultiSelect';
import {Select} from 'components/Select';
import {
  useSelectListbox,
  type UseSelectListboxOptions,
} from 'internal/useSelectListbox';

type Option = {value: string};

function createOptions(
  overrides: Partial<UseSelectListboxOptions<Option>> = {},
): UseSelectListboxOptions<Option> {
  return {
    description: null,
    isOpen: false,
    onClose: () => {},
    onCommitOption: () => {},
    onOpen: () => {},
    options: ['Apple', 'Banana'],
    selectedValues: new Set(),
    status: undefined,
    ...overrides,
  };
}

async function nextAnimationFrame(): Promise<void> {
  await act(async () => {
    await new Promise(resolve => {
      requestAnimationFrame(() => resolve(undefined));
    });
  });
}

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value: () => {},
  });
  Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
    configurable: true,
    value: () => {},
  });
});

describe('useSelectListbox', () => {
  it('delegates trigger toggles to the controlled layer', () => {
    const onClose = vi.fn();
    const onOpen = vi.fn();
    const {result, rerender} = renderHook(
      ({isOpen}: {isOpen: boolean}) =>
        useSelectListbox(createOptions({isOpen, onClose, onOpen})),
      {initialProps: {isOpen: false}},
    );

    act(() => result.current.handleTriggerClick());
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();

    rerender({isOpen: true});
    act(() => result.current.handleTriggerClick());
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('routes close-on-commit through the controlled layer', () => {
    const onClose = vi.fn();
    const onCommitOption = vi.fn(() => true);
    function Fixture(): React.JSX.Element {
      const {handleOptionClick} = useSelectListbox(
        createOptions({
          isListboxClosedOnCommit: true,
          isOpen: true,
          onClose,
          onCommitOption,
        }),
      );
      return (
        <button data-value="Apple" onClick={handleOptionClick} type="button">
          Apple
        </button>
      );
    }

    render(<Fixture />);
    fireEvent.click(screen.getByRole('button', {name: 'Apple'}));

    expect(onCommitOption).toHaveBeenCalledWith({
      label: 'Apple',
      value: 'Apple',
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('suppresses focus-to-open after a browser-driven close until blur', async () => {
    const onOpen = vi.fn();
    const {result, rerender} = renderHook(
      ({isOpen}: {isOpen: boolean}) =>
        useSelectListbox(
          createOptions({hasEntriesOnFocus: true, isOpen, onOpen}),
        ),
      {initialProps: {isOpen: true}},
    );

    rerender({isOpen: false});
    act(() => result.current.handleTriggerFocus());
    expect(onOpen).not.toHaveBeenCalled();

    act(() => result.current.handleTriggerBlur());
    await nextAnimationFrame();
    act(() => result.current.handleTriggerFocus());
    expect(onOpen).toHaveBeenCalledOnce();
  });
});

describe.each(['Select', 'MultiSelect'])('%s highlight on open', kind => {
  const options = [
    {isDisabled: true, value: 'Apple'},
    {value: 'Banana'},
    {value: 'Cherry'},
    {value: 'Date'},
    {isDisabled: true, value: 'Elderberry'},
  ];

  function Fruit({
    value = null,
    ...props
  }: {
    hasEntriesOnFocus?: boolean;
    hasSearch?: boolean;
    value?: string | null;
  }): React.JSX.Element {
    const common = {...props, label: 'Fruit', onChange: () => {}, options};
    return kind === 'Select' ? (
      <Select {...common} value={value} />
    ) : (
      <MultiSelect {...common} value={value == null ? [] : [value]} />
    );
  }

  function getHighlightedId(): string | null {
    return screen
      .getByRole('combobox', {name: 'Fruit'})
      .getAttribute('aria-activedescendant');
  }

  function getOptionId(name: string): string {
    return screen.getByRole('option', {hidden: true, name}).id;
  }

  it.each(['click', '{Enter}', ' ', '{ArrowDown}', '{ArrowUp}', 'focus'])(
    'starts on the selected option when opened by %j',
    async method => {
      const user = userEvent.setup();
      render(<Fruit hasEntriesOnFocus={method === 'focus'} value="Cherry" />);
      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      if (method === 'click') {
        await user.click(trigger);
      } else {
        act(() => trigger.focus());
        if (method !== 'focus') {
          await user.keyboard(method);
        }
      }
      expect(getHighlightedId()).toBe(getOptionId('Cherry'));
    },
  );

  it.each([
    ['{Enter}', 'Banana'],
    ['{ArrowDown}', 'Banana'],
    ['{ArrowUp}', 'Date'],
  ])(
    'skips a disabled selection and disabled edges when opened by %s',
    async (key, expected) => {
      const user = userEvent.setup();
      render(<Fruit value="Apple" />);
      act(() => screen.getByRole('combobox', {name: 'Fruit'}).focus());
      await user.keyboard(key);
      expect(getHighlightedId()).toBe(getOptionId(expected));
    },
  );

  it('forgets the previous highlight after closing', async () => {
    const user = userEvent.setup();
    render(<Fruit value="Banana" />);
    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    act(() => trigger.focus());
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(getHighlightedId()).toBe(getOptionId('Date'));

    await user.keyboard('{Escape}');
    expect(trigger).not.toHaveAttribute('aria-activedescendant');
    await nextAnimationFrame();
    await user.click(trigger);
    expect(getHighlightedId()).toBe(getOptionId('Banana'));
  });

  it('leaves a searchable list unhighlighted when opened by click', async () => {
    const user = userEvent.setup();
    render(<Fruit hasSearch />);
    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).not.toHaveAttribute('aria-activedescendant');
  });
});

it('highlights the selected option when MultiSelect isDefaultOpen is set', () => {
  render(
    <MultiSelect
      isDefaultOpen
      label="Fruit"
      onChange={() => {}}
      options={['Apple', 'Banana']}
      value={['Banana']}
    />,
  );
  expect(screen.getByRole('combobox', {name: 'Fruit'})).toHaveAttribute(
    'aria-activedescendant',
    screen.getByRole('option', {hidden: true, name: 'Banana'}).id,
  );
});
