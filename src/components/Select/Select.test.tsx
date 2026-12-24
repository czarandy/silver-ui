import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Search, User} from 'lucide-react';
import {useState} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {getButtonSurfaceStyles} from 'components/Button/Button.recipe';
import {inputRecipe} from 'components/Field/inputStyles';
import {InputGroup} from 'components/InputGroup';
import {InputGroupText} from 'components/InputGroup/InputGroupText';
import {
  Select,
  type SelectOptionData,
  type SelectVariant,
} from 'components/Select/Select';
import {
  selectMenuRecipe,
  selectOptionItemRecipe,
  selectTriggerRecipe,
} from 'components/Select/Select.recipe';
import {SelectOption} from 'components/Select/SelectOption';
import {SizeContext} from 'internal/SizeContext';
import {statusMessageRecipe} from 'internal/StatusMessage.recipe';
import {assertNonNull} from 'internal/testHelpers';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import {css} from 'styled-system/css';

function getOptionParts(option: HTMLElement): HTMLElement[] {
  return Array.from(option.children) as HTMLElement[];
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

function getEmptyStateStatus(message: string): HTMLElement {
  const regions = screen
    .getAllByRole('status', {hidden: true})
    .filter(region => region.textContent === message);
  if (regions.length !== 1) {
    throw new Error(
      `Expected one status region reading "${message}", found ${regions.length}.`,
    );
  }
  return regions[0];
}

describe('Select', () => {
  it('attaches its positioning anchor before parent layout effects run', () => {
    const observedAnchorNames: string[] = [];

    function Fixture(): React.JSX.Element {
      useIsomorphicLayoutEffect(() => {
        const trigger = screen.getByRole('combobox', {name: 'Fruit'});
        // eslint-disable-next-line testing-library/no-node-access -- the CSS anchor is the visual wrapper around the semantic combobox
        const wrapper = assertNonNull(trigger.parentElement);
        observedAnchorNames.push(
          (wrapper.style as unknown as Record<string, string>).anchorName,
        );
      }, []);

      return (
        <Select
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value="Apple"
        />
      );
    }

    render(<Fixture />);

    expect(observedAnchorNames).toHaveLength(1);
    expect(observedAnchorNames[0]).toMatch(/^--silver-layer-/);
  });

  it('forwards arbitrary data attributes to the data-testid element', () => {
    render(
      <Select
        data-testid="fruit"
        data-tracking-id="custom"
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    expect(screen.getByTestId('fruit')).toHaveAttribute(
      'data-tracking-id',
      'custom',
    );
  });

  it('uses the default cursor when read-only', () => {
    render(
      <Select
        isReadOnly
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    const classes = selectTriggerRecipe({isReadOnly: true});
    const cursorClass = (slot: string | undefined) =>
      assertNonNull(slot)
        .split(' ')
        .find(className => className.includes('cursor_default'));
    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    expect(trigger).toHaveClass(assertNonNull(cursorClass(classes.trigger)));
    // eslint-disable-next-line testing-library/no-node-access -- the wrapper has its own pointer cursor in the base recipe
    expect(trigger.parentElement).toHaveClass(
      assertNonNull(cursorClass(classes.wrapper)),
    );
  });

  it('submits the selected value with htmlName', () => {
    render(
      <form data-testid="form">
        <Select
          htmlName="fruit"
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value="Banana"
        />
        <Select
          htmlName="empty"
          label="Empty"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value={null}
        />
        <Select
          htmlName="disabled"
          isDisabled
          label="Disabled"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value="Apple"
        />
      </form>,
    );

    const formData = new FormData(screen.getByTestId('form'));
    expect(formData.get('fruit')).toBe('Banana');
    expect(formData.has('empty')).toBe(false);
    expect(formData.has('disabled')).toBe(false);
  });

  it('selects an option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select
        label="Fruit"
        onChange={onChange}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
    await user.click(screen.getByText('Banana'));
    expect(onChange).toHaveBeenCalledWith('Banana', {
      label: 'Banana',
      value: 'Banana',
    });
  });

  it('renders the selected check after the option content by default', async () => {
    const user = userEvent.setup();

    render(
      <Select
        label="Fruit"
        onChange={vi.fn()}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
    const selectedParts = getOptionParts(
      screen.getByRole('option', {hidden: true, name: 'Apple'}),
    );
    const unselectedParts = getOptionParts(
      screen.getByRole('option', {hidden: true, name: 'Banana'}),
    );

    expect(selectedParts).toHaveLength(2);
    expect(selectedParts[0]).toHaveTextContent('Apple');
    expect(selectedParts[1]).toHaveAttribute('aria-hidden', 'true');
    expect(selectedParts[1]).not.toBeEmptyDOMElement();
    expect(unselectedParts).toHaveLength(1);
    expect(unselectedParts[0]).toHaveTextContent('Banana');
  });

  it('renders the check before the option content and reserves its column with indicatorPosition="start"', async () => {
    const user = userEvent.setup();
    const startClasses = selectMenuRecipe({indicatorPosition: 'start'});

    render(
      <Select
        indicatorPosition="start"
        label="Fruit"
        onChange={vi.fn()}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
    const selected = screen.getByRole('option', {hidden: true, name: 'Apple'});
    const selectedParts = getOptionParts(selected);
    const unselectedParts = getOptionParts(
      screen.getByRole('option', {hidden: true, name: 'Banana'}),
    );

    expect(selected).toHaveClass(...(startClasses.option ?? '').split(' '));
    expect(selectedParts).toHaveLength(2);
    expect(selectedParts[0]).toHaveAttribute('aria-hidden', 'true');
    expect(selectedParts[0]).toHaveClass(
      ...(startClasses.check ?? '').split(' '),
    );
    expect(selectedParts[0]).not.toBeEmptyDOMElement();
    expect(selectedParts[1]).toHaveTextContent('Apple');

    expect(unselectedParts).toHaveLength(2);
    expect(unselectedParts[0]).toHaveAttribute('aria-hidden', 'true');
    expect(unselectedParts[0]).toHaveClass(
      ...(startClasses.check ?? '').split(' '),
    );
    expect(unselectedParts[0]).toBeEmptyDOMElement();
    expect(unselectedParts[1]).toHaveTextContent('Banana');
  });

  it('provides typed auxiliary data with the selected option', async () => {
    const user = userEvent.setup();
    type PersonData = {email: string; role: string};
    const graceData = {
      email: 'grace@example.com',
      role: 'Engineer',
    };
    const options: SelectOptionData<PersonData>[] = [
      {
        auxiliaryData: {
          email: 'ada@example.com',
          role: 'Mathematician',
        },
        label: 'Ada Lovelace',
        value: 'ada',
      },
      {
        auxiliaryData: graceData,
        label: 'Grace Hopper',
        value: 'grace',
      },
    ];
    const onChange =
      vi.fn<
        (
          value: string | null,
          option: SelectOptionData<PersonData> | null,
        ) => void
      >();

    render(
      <Select<PersonData>
        label="Person"
        onChange={onChange}
        options={options}
        renderOption={option => (
          <SelectOption
            description={option.auxiliaryData?.role}
            label={option.label ?? option.value}
          />
        )}
        value="ada"
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Person'}));
    expect(screen.getByText('Engineer')).toBeInTheDocument();
    await user.click(screen.getByText('Grace Hopper'));

    expect(onChange).toHaveBeenCalledWith(
      'grace',
      expect.objectContaining({
        auxiliaryData: graceData,
        label: 'Grace Hopper',
        value: 'grace',
      }),
    );
    expect(onChange.mock.calls[0]?.[1]?.auxiliaryData).toBe(graceData);
  });

  it('uses the existing outline trigger by default', () => {
    render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    // eslint-disable-next-line testing-library/no-node-access -- recipe classes are applied to the visual trigger wrapper
    const wrapper = assertNonNull(trigger.parentElement);
    expect(wrapper).toHaveClass(inputRecipe({size: 'md'}));
    expect(wrapper).toHaveClass(
      css(selectTriggerRecipe.raw({variant: 'outline'}).wrapper),
    );
  });

  it.each([
    {
      backgroundClass: 'silver-bg_transparent',
      buttonVariant: 'ghost',
      variant: 'ghost',
    },
    {
      backgroundClass:
        'silver-bg_var(--silver-button-secondary-bg,_var(--silver-colors-surface-gray))',
      buttonVariant: 'secondary',
      variant: 'button',
    },
  ] satisfies ReadonlyArray<{
    backgroundClass: string;
    buttonVariant: 'ghost' | 'secondary';
    variant: SelectVariant;
  }>)(
    'renders the $variant trigger without changing its semantics',
    async ({backgroundClass, buttonVariant, variant}) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <SizeContext value="sm">
          <Select
            label="Fruit"
            onChange={onChange}
            options={['Apple', 'Banana']}
            value="Apple"
            variant={variant}
          />
        </SizeContext>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      // eslint-disable-next-line testing-library/no-node-access -- recipe classes are applied to the visual trigger wrapper
      const wrapper = assertNonNull(trigger.parentElement);
      expect(wrapper).toHaveClass(
        'silver-bd-w_0',
        'silver-min-h_component.sm',
        backgroundClass,
      );
      expect(wrapper).toHaveClass(
        css(selectTriggerRecipe.raw({variant}).wrapper),
      );
      expect(wrapper).toHaveClass(css(getButtonSurfaceStyles(buttonVariant)));
      expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await user.click(screen.getByText('Banana'));
      expect(onChange).toHaveBeenCalledWith('Banana', {
        label: 'Banana',
        value: 'Banana',
      });
    },
  );

  it.each(['ghost', 'button'] as const)(
    'detaches the validation status for the %s trigger',
    variant => {
      render(
        <Select
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          status={{message: 'Choose a fruit', type: 'error'}}
          value={null}
          variant={variant}
        />,
      );

      expect(screen.getByRole('alert')).toHaveClass(
        statusMessageRecipe({statusType: 'error', variant: 'detached'}),
      );
    },
  );

  it('opens when clicking the dropdown icon area', async () => {
    const user = userEvent.setup();

    const {container} = render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- chevron icon is decorative and has no accessible role
    const chevron = container.querySelector('.lucide-chevron-down');
    expect(chevron).toBeInTheDocument();

    if (chevron == null) {
      throw new Error('Expected chevron icon to render');
    }

    await user.click(chevron);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('clears the selected value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select
        hasClear
        label="Fruit"
        onChange={onChange}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Clear Fruit'}));
    expect(onChange).toHaveBeenCalledWith(null, null);
  });

  it('supports custom option rendering', async () => {
    const user = userEvent.setup();

    render(
      <Select
        hasSearch
        label="User"
        onChange={() => {}}
        options={[{label: 'Ada Lovelace', value: 'ada'}]}
        renderOption={option => (
          <SelectOption
            description="Engineer"
            label={option.label ?? option.value}
          />
        )}
        value="ada"
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'User'}));

    expect(screen.getByText('Engineer')).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', {hidden: true, name: 'Search User'}),
    ).toBeInTheDocument();
  });

  it('supports keyboard navigation and selection', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select
        label="Fruit"
        onChange={onChange}
        options={['Apple', 'Banana', 'Cherry']}
        value="Apple"
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute(
      'aria-controls',
      screen.getByRole('listbox', {hidden: true, name: 'Fruit options'}).id,
    );
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-activedescendant');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Apple'}),
    ).toHaveAttribute('id', trigger.getAttribute('aria-activedescendant'));

    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('Banana', {
      label: 'Banana',
      value: 'Banana',
    });
  });

  it('selects options by typing while closed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select
        label="State"
        onChange={onChange}
        options={[
          {label: 'Colorado', value: 'CO'},
          {isDisabled: true, label: 'California disabled', value: 'disabled'},
          {label: 'California', value: 'CA'},
        ]}
        value={null}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'State'});
    trigger.focus();
    await user.keyboard('ca');

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenLastCalledWith('CA', {
      label: 'California',
      value: 'CA',
    });
  });

  it('cycles through options starting with the same typed character', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    function MonthSelect() {
      const [value, setValue] = useState<string | null>(null);
      return (
        <Select
          label="Month"
          onChange={nextValue => {
            onChange(nextValue);
            setValue(nextValue);
          }}
          options={['January', 'March', 'May']}
          value={value}
        />
      );
    }

    render(<MonthSelect />);

    const trigger = screen.getByRole('combobox', {name: 'Month'});
    trigger.focus();

    await user.keyboard('m');
    expect(onChange).toHaveBeenLastCalledWith('March');

    await user.keyboard('m');
    expect(onChange).toHaveBeenLastCalledWith('May');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('scrolls the highlighted option into view during keyboard navigation', async () => {
    const user = userEvent.setup();
    const scrolled: HTMLElement[] = [];
    const scrollSpy = vi
      .spyOn(HTMLElement.prototype, 'scrollIntoView')
      .mockImplementation(function scrollIntoView(this: HTMLElement) {
        scrolled.push(this);
      });

    try {
      render(
        <Select
          label="Fruit"
          onChange={() => {}}
          options={Array.from({length: 30}, (_, index) => `Fruit ${index + 1}`)}
          value={null}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      trigger.focus();

      // Open, then arrow well past the visible fold.
      await user.keyboard('{ArrowDown}');
      for (let index = 0; index < 20; index++) {
        await user.keyboard('{ArrowDown}');
      }

      const activeId = assertNonNull(
        trigger.getAttribute('aria-activedescendant'),
      );
      // eslint-disable-next-line testing-library/no-node-access -- verifying the active option element was scrolled into view
      const activeOption = document.getElementById(activeId);
      expect(scrolled).toContain(activeOption);
      expect(scrollSpy).toHaveBeenCalledWith({block: 'nearest'});
    } finally {
      scrollSpy.mockRestore();
    }
  });

  it('closes with Escape from the keyboard', async () => {
    const user = userEvent.setup();

    render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('ignores navigation and commit keys while composing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select
        label="Fruit"
        onChange={onChange}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const highlightedId = trigger.getAttribute('aria-activedescendant');

    fireEvent.keyDown(trigger, {isComposing: true, key: 'ArrowDown'});
    expect(trigger).toHaveAttribute('aria-activedescendant', highlightedId);

    fireEvent.keyDown(trigger, {isComposing: true, key: 'Enter'});
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.keyDown(trigger, {isComposing: true, key: 'Escape'});
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  describe('empty state', () => {
    it('shows the empty search message outside the listbox when nothing matches', async () => {
      const user = userEvent.setup();

      render(
        <Select
          hasSearch
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value={null}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
      const listbox = screen.getByRole('listbox', {
        hidden: true,
        name: 'Fruit options',
      });
      expect(listbox).not.toHaveAttribute('hidden');
      expect(screen.queryByText('No results found')).not.toBeInTheDocument();

      await user.type(screen.getByLabelText('Search Fruit'), 'zzz');

      const status = getEmptyStateStatus('No results found');
      expect(listbox).not.toContainElement(status);
      expect(listbox).toHaveAttribute('hidden');

      await user.clear(screen.getByLabelText('Search Fruit'));
      expect(screen.queryByText('No results found')).not.toBeInTheDocument();
      expect(listbox).not.toHaveAttribute('hidden');
    });

    it('shows the empty options message when there are no options', async () => {
      const user = userEvent.setup();

      render(
        <Select label="Fruit" onChange={() => {}} options={[]} value={null} />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
      expect(getEmptyStateStatus('No options')).toBeInTheDocument();
      // A `hidden` listbox has no computed accessible name to query by.
      expect(screen.getByRole('listbox', {hidden: true})).toHaveAttribute(
        'hidden',
      );
    });

    it('supports custom empty messages', async () => {
      const user = userEvent.setup();

      const {rerender} = render(
        <Select
          emptyOptionsText="Nothing to pick"
          emptySearchResultsText="No fruit matches"
          hasSearch
          label="Fruit"
          onChange={() => {}}
          options={['Apple']}
          value={null}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
      await user.type(screen.getByLabelText('Search Fruit'), 'zzz');
      expect(getEmptyStateStatus('No fruit matches')).toBeInTheDocument();

      rerender(
        <Select
          emptyOptionsText="Nothing to pick"
          emptySearchResultsText="No fruit matches"
          hasSearch
          label="Fruit"
          onChange={() => {}}
          options={[]}
          value={null}
        />,
      );
      expect(getEmptyStateStatus('Nothing to pick')).toBeInTheDocument();
    });
  });

  it('filters options when search is enabled', async () => {
    const user = userEvent.setup();

    const {container} = render(
      <Select
        hasSearch
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana', 'Cherry']}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruit'}));

    const search = screen.getByLabelText('Search Fruit');
    const listbox = screen.getByRole('listbox', {
      hidden: true,
      name: 'Fruit options',
    });
    expect(search).toHaveAttribute('aria-autocomplete', 'list');
    expect(search).toHaveAttribute('aria-controls', listbox.id);
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the decorative search icon has no accessible role
    expect(container.querySelector('.lucide-search')).toBeInTheDocument();
    // eslint-disable-next-line testing-library/no-node-access -- the standard input recipe is applied to the TextInput wrapper
    expect(search.parentElement).toHaveClass(inputRecipe());

    await user.type(search, 'ba');
    await user.keyboard('{ArrowDown}');

    expect(screen.getByText('Banana')).toBeInTheDocument();
    expect(screen.queryByText('Apple')).not.toBeInTheDocument();
    expect(screen.queryByText('Cherry')).not.toBeInTheDocument();
    expect(search).toHaveAttribute('aria-activedescendant');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Banana'}),
    ).toHaveAttribute('id', search.getAttribute('aria-activedescendant'));

    await user.click(
      screen.getByRole('button', {hidden: true, name: 'Clear Search Fruit'}),
    );
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getByText('Apple')).toBeInTheDocument();
    expect(screen.getByText('Cherry')).toBeInTheDocument();
  });

  it('leaves Home and End to the search caret and jumps with PageUp and PageDown', async () => {
    const user = userEvent.setup();

    render(
      <Select
        hasSearch
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Apricot', 'Grape', 'Cherry']}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruit'}));

    const search = screen.getByLabelText('Search Fruit');
    await user.type(search, 'ap');
    await user.keyboard('{ArrowDown}');

    const highlightedId = search.getAttribute('aria-activedescendant');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Apple'}),
    ).toHaveAttribute('id', highlightedId);

    // Home and End stay with the text caret while the search field has focus.
    await user.keyboard('{Home}');
    expect(search).toHaveProperty('selectionStart', 0);
    expect(search).toHaveAttribute('aria-activedescendant', highlightedId);

    await user.keyboard('{End}');
    expect(search).toHaveProperty('selectionStart', 'ap'.length);
    expect(search).toHaveAttribute('aria-activedescendant', highlightedId);

    // PageUp/PageDown are the jumps the listbox owns everywhere.
    await user.keyboard('{PageDown}');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Grape'}),
    ).toHaveAttribute('id', search.getAttribute('aria-activedescendant'));

    await user.keyboard('{PageUp}');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Apple'}),
    ).toHaveAttribute('id', search.getAttribute('aria-activedescendant'));
  });

  it('does not open when disabled', async () => {
    const user = userEvent.setup();

    render(
      <Select
        isDisabled
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    expect(trigger).toBeDisabled();

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  describe('disabledReason', () => {
    it('keeps the disabled trigger focusable and describes it with the reason', () => {
      render(
        <Select
          description="Pick one"
          disabledReason="Requires administrator access"
          isDisabled
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          status={{message: 'Locked', type: 'warning'}}
          value="Apple"
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      expect(trigger).toBeEnabled();
      expect(trigger).toHaveAttribute('aria-disabled', 'true');

      const tooltip = screen.getByRole('tooltip', {hidden: true});
      expect(tooltip).toHaveTextContent('Requires administrator access');
      const describedBy = trigger.getAttribute('aria-describedby') ?? '';
      expect(describedBy.split(' ')).toContain(tooltip.id);
      expect(trigger).toHaveAccessibleDescription(
        'Pick one Locked Requires administrator access',
      );
    });

    it('keeps the Tab stop and shows the reason on keyboard focus', async () => {
      const user = userEvent.setup();

      render(
        <Select
          disabledReason="Requires administrator access"
          isDisabled
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value="Apple"
        />,
      );

      const tooltip = screen.getByRole('tooltip', {hidden: true});
      expect(tooltip).not.toHaveAttribute('popover-open');

      await user.tab();
      expect(screen.getByRole('combobox', {name: 'Fruit'})).toHaveFocus();
      await waitFor(() => {
        expect(tooltip).toHaveAttribute('popover-open');
      });
    });

    it('shows the reason on hover', async () => {
      const user = userEvent.setup();

      render(
        <Select
          disabledReason="Requires administrator access"
          isDisabled
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value="Apple"
        />,
      );

      await user.hover(screen.getByRole('combobox', {name: 'Fruit'}));
      await waitFor(() => {
        expect(screen.getByRole('tooltip', {hidden: true})).toHaveAttribute(
          'popover-open',
        );
      });
    });

    it('cannot be opened or changed by pointer, keys or type-ahead', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <Select
          disabledReason="Requires administrator access"
          hasEntriesOnFocus
          isDisabled
          label="Fruit"
          onChange={onChange}
          options={['Apple', 'Banana']}
          value="Apple"
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      trigger.focus();
      for (const key of ['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}', 'b']) {
        await user.keyboard(key);
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
      }
      expect(onChange).not.toHaveBeenCalled();
      expect(
        screen.queryByRole('listbox', {name: 'Fruit options'}),
      ).not.toBeInTheDocument();
    });

    it('treats an empty reason as absent', () => {
      render(
        <Select
          disabledReason=""
          isDisabled
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value="Apple"
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      expect(trigger).toBeDisabled();
      expect(trigger).not.toHaveAttribute('aria-disabled');
      expect(
        screen.queryByRole('tooltip', {hidden: true}),
      ).not.toBeInTheDocument();
    });

    it('ignores the reason while enabled', () => {
      render(
        <Select
          disabledReason="Requires administrator access"
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value="Apple"
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      expect(trigger).not.toHaveAttribute('aria-disabled');
      expect(trigger).not.toHaveAttribute('aria-describedby');
      expect(
        screen.queryByRole('tooltip', {hidden: true}),
      ).not.toBeInTheDocument();
    });

    it('applies when an InputGroup disables the select', () => {
      render(
        <InputGroup isDisabled label="Amount">
          <Select
            disabledReason="Prices are locked"
            isLabelHidden
            label="Currency"
            onChange={() => {}}
            options={['USD', 'EUR']}
            value="USD"
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Currency'});
      expect(trigger).toHaveAttribute('aria-disabled', 'true');
      expect(trigger).toHaveAccessibleDescription('Prices are locked');
    });
  });

  it('shows loading state and disables the trigger', () => {
    render(
      <Select
        isLoading
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value="Apple"
      />,
    );

    expect(screen.getByRole('status', {name: 'Loading'})).toBeInTheDocument();
    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    expect(trigger).toBeDisabled();
    expect(trigger).toHaveAttribute('aria-busy', 'true');
  });

  it('renders sections and dividers and selects section options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select
        label="Person"
        onChange={onChange}
        options={[
          {
            title: 'Engineering',
            type: 'section',
            options: [
              {label: 'Ada Lovelace', value: 'ada'},
              {label: 'Grace Hopper', value: 'grace'},
            ],
          },
          {type: 'divider'},
          {
            title: 'Science',
            type: 'section',
            options: [{label: 'Katherine Johnson', value: 'katherine'}],
          },
        ]}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Person'}));

    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByText('Science')).toBeInTheDocument();
    const engineeringGroup = screen.getByRole('group', {
      hidden: true,
      name: 'Engineering',
    });
    const engineeringHeading = screen.getByText('Engineering');
    expect(engineeringGroup).toHaveAttribute(
      'aria-labelledby',
      engineeringHeading.id,
    );
    expect(screen.getByRole('separator', {hidden: true})).toBeInTheDocument();

    await user.click(screen.getByText('Katherine Johnson'));
    expect(onChange).toHaveBeenCalledWith('katherine', {
      label: 'Katherine Johnson',
      value: 'katherine',
    });
  });

  it('hides sections and their dividers when the query filters out every option in them', async () => {
    const user = userEvent.setup();

    render(
      <Select
        hasSearch
        label="Person"
        onChange={() => {}}
        options={[
          {
            title: 'Engineering',
            type: 'section',
            options: [
              {label: 'Ada Lovelace', value: 'ada'},
              {label: 'Grace Hopper', value: 'grace'},
            ],
          },
          {type: 'divider'},
          {
            title: 'Science',
            type: 'section',
            options: [{label: 'Katherine Johnson', value: 'katherine'}],
          },
        ]}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Person'}));
    const search = screen.getByRole('searchbox', {
      hidden: true,
      name: 'Search Person',
    });

    // Only the Science group matches, so its header stays and the Engineering
    // header -- along with the divider that used to separate them -- goes away.
    await user.type(search, 'katherine');
    expect(screen.queryByText('Engineering')).not.toBeInTheDocument();
    expect(screen.getByText('Science')).toBeInTheDocument();
    expect(screen.getByText('Katherine Johnson')).toBeInTheDocument();
    expect(
      screen.queryByRole('separator', {hidden: true}),
    ).not.toBeInTheDocument();

    // Nothing matches, so no orphaned headers are left behind.
    await user.clear(search);
    await user.type(search, 'zzz');
    expect(screen.queryByText('Engineering')).not.toBeInTheDocument();
    expect(screen.queryByText('Science')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('group', {hidden: true})).toHaveLength(0);
    expect(screen.queryAllByRole('option', {hidden: true})).toHaveLength(0);
  });

  it('drops dividers left dangling by the query', async () => {
    const user = userEvent.setup();

    render(
      <Select
        hasSearch
        label="Fruit"
        onChange={() => {}}
        options={[
          'Apple',
          {type: 'divider'},
          'Banana',
          {type: 'divider'},
          'Cherry',
        ]}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruit'}));
    const search = screen.getByRole('searchbox', {
      hidden: true,
      name: 'Search Fruit',
    });

    // Apple and Cherry survive, so the two dividers that surrounded Banana
    // collapse into the single one that still separates them.
    await user.type(search, 'e');
    expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(2);
    expect(screen.getAllByRole('separator', {hidden: true})).toHaveLength(1);

    // A single surviving option needs no divider on either side of it.
    await user.clear(search);
    await user.type(search, 'banana');
    expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(1);
    expect(
      screen.queryByRole('separator', {hidden: true}),
    ).not.toBeInTheDocument();
  });

  it('renders multiple dividers without duplicate key warnings', async () => {
    const user = userEvent.setup();
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    try {
      render(
        <Select
          label="Fruit"
          onChange={() => {}}
          options={[
            'Apple',
            {type: 'divider'},
            'Banana',
            {type: 'divider'},
            'Cherry',
          ]}
          value={null}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Fruit'}));

      expect(screen.getAllByRole('separator', {hidden: true})).toHaveLength(2);
      const messages = consoleError.mock.calls
        .flat()
        .map(message => String(message))
        .join('\n');
      expect(messages).not.toContain(
        'Encountered two children with the same key',
      );
    } finally {
      consoleError.mockRestore();
    }
  });

  it('renders a start icon', () => {
    const {container} = render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        startIcon={Search}
        value="Apple"
      />,
    );

    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- lucide icons are decorative SVGs
    expect(container.querySelector('.lucide-search')).toBeInTheDocument();
  });

  it('renders validation status and aria-invalid', () => {
    render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        status={{message: 'Choose a fruit', type: 'error'}}
        value={null}
      />,
    );

    expect(screen.getByText('Choose a fruit')).toBeInTheDocument();
    expect(screen.getByRole('combobox', {name: 'Fruit'})).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('renders placeholder text when no value is selected', () => {
    render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        placeholder="Pick fruit"
        value={null}
      />,
    );

    expect(screen.getByText('Pick fruit')).toBeInTheDocument();
  });

  it('keeps a disabled option with a tooltip hoverable but not selectable', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select
        label="Fruit"
        onChange={onChange}
        options={[
          {
            isDisabled: true,
            label: 'Banana',
            tooltip: 'Not available on your plan.',
            value: 'banana',
          },
          {label: 'Cherry', value: 'cherry'},
        ]}
        value={null}
      />,
    );

    const combobox = screen.getByRole('combobox', {name: 'Fruit'});
    await user.click(combobox);

    const option = screen.getByRole('option', {hidden: true, name: 'Banana'});
    const tooltip = screen.getByRole('tooltip', {hidden: true});
    expect(tooltip).toHaveTextContent('Not available on your plan.');
    expect(option).toHaveAttribute('aria-disabled', 'true');
    expect(option).toHaveAttribute('aria-describedby', tooltip.id);

    fireEvent.mouseEnter(option);
    await waitFor(() => {
      expect(tooltip).toHaveAttribute('popover-open');
    });

    await user.click(option);
    expect(onChange).not.toHaveBeenCalled();

    // Keyboard navigation still skips the disabled option.
    combobox.focus();
    await user.keyboard('{Home}{Enter}');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toEqual('cherry');
  });

  it('leaves disabled options open to pointer events', () => {
    expect(selectMenuRecipe.raw().option).not.toHaveProperty([
      '&[aria-disabled="true"]',
      'pointerEvents',
    ]);
  });

  it('does not select disabled options', () => {
    const onChange = vi.fn();

    render(
      <Select
        label="Fruit"
        onChange={onChange}
        options={[
          {label: 'Apple', value: 'apple'},
          {isDisabled: true, label: 'Banana', value: 'banana'},
        ]}
        value="apple"
      />,
    );

    fireEvent.click(screen.getByRole('combobox', {name: 'Fruit'}));
    fireEvent.click(screen.getByText('Banana'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('forwards ref to the combobox button', () => {
    const ref = vi.fn<(el: HTMLButtonElement | null) => void>();

    render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        ref={ref}
        value="Apple"
      />,
    );

    expect(ref).toHaveBeenCalledWith(
      screen.getByRole('combobox', {name: 'Fruit'}),
    );
  });

  it('forwards className and style to the field root', () => {
    const {container} = render(
      <Select
        className="custom-field"
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        style={{marginBottom: '8px'}}
        value="Apple"
      />,
    );

    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- className/style land on the Field root, which has no role or testid
    const root = container.querySelector('.custom-field');
    expect(root).toBeInTheDocument();
    expect(root).toHaveStyle({marginBottom: '8px'});
    expect(root).toHaveTextContent('Fruit');
  });

  it('renders description with aria-describedby', () => {
    render(
      <Select
        description="Choose your favorite fruit"
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    expect(screen.getByText('Choose your favorite fruit')).toBeInTheDocument();
    const combobox = screen.getByRole('combobox', {name: 'Fruit'});
    const describedById = assertNonNull(
      combobox.getAttribute('aria-describedby'),
    );
    // eslint-disable-next-line testing-library/no-node-access -- verifying aria-describedby target content
    expect(document.getElementById(describedById)).toHaveTextContent(
      'Choose your favorite fruit',
    );
  });

  it('renders label tooltip', () => {
    render(
      <Select
        label="Fruit"
        labelTooltip="Pick one fruit from the list"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    expect(
      screen.getByRole('button', {name: 'More information'}),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Pick one fruit from the list'),
    ).toBeInTheDocument();
  });

  it('renders labelEnd without changing the accessible name', () => {
    render(
      <Select
        label="Fruit"
        labelEnd={<a href="#help">Help</a>}
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    expect(screen.getByRole('combobox', {name: 'Fruit'})).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Help'})).toBeInTheDocument();
  });
});

describe('SelectOption', () => {
  it('renders label, label tooltip, description, icon, end content, and passthrough props', () => {
    const classes = selectOptionItemRecipe();
    const ref = vi.fn();
    const {container} = render(
      <SelectOption
        className="custom-option"
        data-testid="option-layout"
        description="Engineer"
        endContent={<span>Admin</span>}
        icon={User}
        label="Ada Lovelace"
        labelTooltip="The first computer programmer"
        ref={ref}
        style={{color: 'red'}}
      />,
    );

    const option = screen.getByTestId('option-layout');
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Engineer')).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();
    expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(
      'The first computer programmer',
    );
    expect(option).toHaveClass('custom-option');
    expect(option).toHaveClass(classes.root ?? '');
    expect(classes.root).toContain('silver-px_0');
    expect(classes.root).toContain('silver-py_0');
    expect(option).toHaveStyle({color: 'rgb(255, 0, 0)'});
    expect(ref).toHaveBeenCalledWith(option);
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- lucide icons are decorative SVGs
    expect(container.querySelector('.lucide-user')).toBeInTheDocument();
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- lucide icons are decorative SVGs
    const infoIcon = container.querySelector<SVGElement>('.lucide-info');
    expect(infoIcon).toBeInTheDocument();
    // eslint-disable-next-line testing-library/no-node-access -- verifies that the tooltip icon is inline with the option label
    expect(screen.getByText('Ada Lovelace').parentElement).toContainElement(
      infoIcon,
    );
  });

  it('opens the options when the trigger is focused with hasEntriesOnFocus', () => {
    render(
      <Select
        hasEntriesOnFocus
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.focus(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Apple'}),
    ).toBeInTheDocument();
  });

  it('stays closed on focus without hasEntriesOnFocus', () => {
    render(
      <Select
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    fireEvent.focus(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not open on focus when disabled or read-only', () => {
    const {rerender} = render(
      <Select
        hasEntriesOnFocus
        isDisabled
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    fireEvent.focus(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    rerender(
      <Select
        hasEntriesOnFocus
        isReadOnly
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    fireEvent.focus(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens once when a tap delivers mouse events a frame after pointerdown', async () => {
    render(
      <Select
        hasEntriesOnFocus
        label="Fruit"
        onChange={vi.fn()}
        options={['Apple']}
        value={null}
      />,
    );
    const trigger = screen.getByRole('combobox');
    fireEvent.pointerDown(trigger, {pointerType: 'touch'});
    await nextAnimationFrame();
    fireEvent.mouseDown(trigger);
    act(() => trigger.focus());
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('toggles on pointer clicks with hasEntriesOnFocus', async () => {
    const user = userEvent.setup();

    render(
      <Select
        hasEntriesOnFocus
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});

    // The press focuses the trigger before it clicks it, and that focus must not
    // open the listbox -- the click owns the toggle.
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not reopen when closing returns focus to the trigger', async () => {
    const user = userEvent.setup();

    render(
      <Select
        hasEntriesOnFocus
        hasSearch
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    act(() => {
      trigger.focus();
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // The search field takes focus, so closing restores focus to the trigger.
    await waitFor(() =>
      expect(screen.getByLabelText('Search Fruit')).toHaveFocus(),
    );
    await user.keyboard('{Escape}');

    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('stays closed after selecting an option returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select
        hasEntriesOnFocus
        hasSearch
        label="Fruit"
        onChange={onChange}
        options={['Apple', 'Banana']}
        value={null}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    act(() => {
      trigger.focus();
    });
    await waitFor(() =>
      expect(screen.getByLabelText('Search Fruit')).toHaveFocus(),
    );

    await user.click(
      screen.getByRole('option', {hidden: true, name: 'Banana'}),
    );

    expect(onChange).toHaveBeenCalledWith('Banana', {
      label: 'Banana',
      value: 'Banana',
    });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('reopens on focus after the listbox is dismissed from outside', async () => {
    const user = userEvent.setup();

    render(
      <>
        <Select
          hasEntriesOnFocus
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value={null}
        />
        <button type="button">Elsewhere</button>
      </>,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // A click outside moves focus away and only then light-dismisses the
    // popover, so the close lands after the trigger has already blurred.
    act(() => {
      screen.getByRole('button', {name: 'Elsewhere'}).focus();
    });
    fireEvent(
      // eslint-disable-next-line testing-library/no-node-access -- the native popover element carries the toggle listener and has no accessible role
      assertNonNull(document.querySelector('[popover]')),
      Object.assign(new Event('toggle'), {
        newState: 'closed',
        oldState: 'open',
      }),
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await nextAnimationFrame();

    act(() => {
      trigger.focus();
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('reopens on focus once focus has left the trigger', async () => {
    const user = userEvent.setup();

    render(
      <>
        <Select
          hasEntriesOnFocus
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value={null}
        />
        <button type="button">Elsewhere</button>
      </>,
    );

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    act(() => {
      trigger.focus();
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    act(() => {
      screen.getByRole('button', {name: 'Elsewhere'}).focus();
    });
    await nextAnimationFrame();
    act(() => {
      trigger.focus();
    });

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  describe('inside an InputGroup', () => {
    const noop = () => {};

    it('exposes the label via aria-label rather than a field label', () => {
      render(
        <InputGroup label="Amount">
          <Select
            isLabelHidden
            label="Currency"
            onChange={noop}
            options={['USD', 'EUR']}
            value="USD"
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Currency'});
      expect(trigger).toHaveAttribute('aria-label', 'Currency');
      // The group renders the field label, so no <label> is tied to the trigger.
      // eslint-disable-next-line testing-library/no-node-access
      expect(trigger.closest('label')).toBeNull();
    });

    it('is disabled when the group is disabled even if its own isDisabled is false', () => {
      render(
        <InputGroup isDisabled label="Amount">
          <Select
            isLabelHidden
            label="Currency"
            onChange={noop}
            options={['USD', 'EUR']}
            value="USD"
          />
        </InputGroup>,
      );

      expect(screen.getByRole('combobox', {name: 'Currency'})).toBeDisabled();
    });

    it('does not open when the group is disabled', async () => {
      const user = userEvent.setup();

      render(
        <InputGroup isDisabled label="Amount">
          <Select
            isLabelHidden
            label="Currency"
            onChange={noop}
            options={['USD', 'EUR']}
            value="USD"
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Currency'});
      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('hides the clear button when the group is disabled', () => {
      render(
        <InputGroup isDisabled label="Amount">
          <Select
            hasClear
            isLabelHidden
            label="Currency"
            onChange={noop}
            options={['USD', 'EUR']}
            value="USD"
          />
        </InputGroup>,
      );

      expect(
        screen.queryByRole('button', {name: 'Clear Currency'}),
      ).not.toBeInTheDocument();
    });

    it('inherits the group size', () => {
      render(
        <InputGroup label="Amount" size="lg">
          <Select
            isLabelHidden
            label="Currency"
            onChange={noop}
            options={['USD', 'EUR']}
            size="sm"
            value="USD"
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Currency'});
      // eslint-disable-next-line testing-library/no-node-access -- the recipe classes land on the trigger wrapper, which has no role
      const wrapper = trigger.parentElement;
      expect(wrapper).toHaveClass(inputRecipe({size: 'lg'}));
    });

    it('applies the group status type to the trigger wrapper', () => {
      render(
        <InputGroup label="Amount" status={{message: 'Bad', type: 'error'}}>
          <Select
            isLabelHidden
            label="Currency"
            onChange={noop}
            options={['USD', 'EUR']}
            value="USD"
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Currency'});
      // eslint-disable-next-line testing-library/no-node-access -- the recipe classes land on the trigger wrapper, which has no role
      expect(trigger.parentElement).toHaveClass(inputRecipe({status: 'error'}));
      // Group status styling must not flag the field as invalid.
      expect(trigger).not.toHaveAttribute('aria-invalid');
    });

    it('forwards className and style to the wrapper instead of a field', () => {
      const {container} = render(
        <InputGroup label="Amount">
          <Select
            className="custom-wrapper"
            isLabelHidden
            label="Currency"
            onChange={noop}
            options={['USD', 'EUR']}
            style={{maxWidth: 200}}
            value="USD"
          />
        </InputGroup>,
      );

      // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
      const wrapper = container.querySelector('.custom-wrapper');
      expect(wrapper).toBeInTheDocument();
      expect(wrapper).toHaveStyle({maxWidth: '200px'});
      expect(wrapper).toContainElement(screen.getByRole('combobox'));
      // It must be the trigger wrapper itself, not a Field root wrapped around
      // it -- the group owns the label, so no field should be rendered.
      expect(wrapper).toHaveClass(inputRecipe({size: 'md'}));
    });

    it('renders its popover layer outside the group item flow', () => {
      render(
        <InputGroup label="Amount">
          <InputGroupText>$</InputGroupText>
          <Select
            isLabelHidden
            label="Currency"
            onChange={noop}
            options={['USD', 'EUR']}
            value="USD"
          />
        </InputGroup>,
      );

      const group = screen.getByRole('group');
      /* eslint-disable testing-library/no-node-access -- asserting the group's
         own child structure is the point of this test: the recipe keys its
         border/radius rules off child position, so which nodes are direct
         children of the group is exactly what must be pinned. */
      const children = Array.from(group.children);
      // The menu renders inline as a sibling of the trigger rather than through
      // a portal, so it really is a direct child of the group.
      expect(
        children.filter(child => child.hasAttribute('popover')),
      ).toHaveLength(1);

      // ...but only the addon and the trigger are real group items. The trigger
      // must be the direct child so the group's border/radius rules land on it.
      const items = children.filter(child => !child.hasAttribute('popover'));
      const trigger = screen.getByRole('combobox', {name: 'Currency'});
      expect(items).toHaveLength(2);
      expect(items[1]).toBe(trigger.parentElement);
      expect(items[1]).toHaveClass(inputRecipe({size: 'md'}));
      /* eslint-enable testing-library/no-node-access */
    });
  });
});

describe('Select empty values', () => {
  it('does not label a section group by an empty title', async () => {
    const user = userEvent.setup();

    render(
      <Select
        label="Person"
        onChange={vi.fn()}
        options={[
          {
            options: [{label: 'Ada Lovelace', value: 'ada'}],
            title: '',
            type: 'section',
          },
        ]}
        value={null}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Person'}));

    expect(screen.getByRole('group', {hidden: true})).not.toHaveAttribute(
      'aria-labelledby',
    );
  });
});

describe('Select highlight on open', () => {
  const options = [
    {isDisabled: true, value: 'Apple'},
    {value: 'Banana'},
    {value: 'Cherry'},
    {value: 'Date'},
    {isDisabled: true, value: 'Elderberry'},
  ];
  const props = {label: 'Fruit', onChange: () => {}, options};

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
      render(
        <Select
          {...props}
          hasEntriesOnFocus={method === 'focus'}
          value="Cherry"
        />,
      );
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
      render(<Select {...props} value="Apple" />);
      act(() => screen.getByRole('combobox', {name: 'Fruit'}).focus());
      await user.keyboard(key);
      expect(getHighlightedId()).toBe(getOptionId(expected));
    },
  );

  it('forgets the previous highlight after closing', async () => {
    const user = userEvent.setup();
    render(<Select {...props} value="Banana" />);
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
    render(<Select {...props} hasSearch value={null} />);
    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).not.toHaveAttribute('aria-activedescendant');
  });
});
