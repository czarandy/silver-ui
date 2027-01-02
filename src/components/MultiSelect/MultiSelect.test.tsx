import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState, type ReactNode} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {getButtonSurfaceStyles} from 'components/Button/Button.recipe';
import {inputRecipe} from 'components/Field/inputStyles';
import {Fieldset} from 'components/Fieldset';
import {InputGroup} from 'components/InputGroup';
import {InputGroupText} from 'components/InputGroup/InputGroupText';
import {
  MultiSelect,
  type MultiSelectProps,
  type MultiSelectVariant,
} from 'components/MultiSelect/MultiSelect';
import {
  multiSelectMenuRecipe,
  multiSelectTriggerRecipe,
} from 'components/MultiSelect/MultiSelect.recipe';
import {SelectOption} from 'components/Select';
import {TYPEAHEAD_TIMEOUT_MS} from 'hooks/useTypeahead';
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

describe('MultiSelect', () => {
  it.each([false, true])(
    'names the open popup after the field when hasSearch is %s',
    hasSearch => {
      render(
        <MultiSelect
          hasSearch={hasSearch}
          label="Fruit"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value={[]}
        />,
      );

      fireEvent.click(screen.getByRole('combobox', {name: 'Fruit'}));

      expect(
        screen.getByRole('dialog', {hidden: true, name: 'Fruit'}),
      ).toBeInTheDocument();
    },
  );

  it('attaches its positioning anchor before parent layout effects run', () => {
    const observedAnchorNames: string[] = [];

    function Fixture(): React.JSX.Element {
      useIsomorphicLayoutEffect(() => {
        const trigger = screen.getByRole('combobox', {name: 'Columns'});
        // eslint-disable-next-line testing-library/no-node-access -- the CSS anchor is the visual wrapper around the semantic combobox
        const wrapper = assertNonNull(trigger.parentElement);
        observedAnchorNames.push(
          (wrapper.style as unknown as Record<string, string>).anchorName,
        );
      }, []);

      return (
        <MultiSelect
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          value={['Name']}
        />
      );
    }

    render(<Fixture />);

    expect(observedAnchorNames).toHaveLength(1);
    expect(observedAnchorNames[0]).toMatch(/^--silver-layer-/);
  });

  it('forwards arbitrary data attributes to the data-testid element', () => {
    render(
      <MultiSelect
        data-testid="columns"
        data-tracking-id="custom"
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={[]}
      />,
    );

    expect(screen.getByTestId('columns')).toHaveAttribute(
      'data-tracking-id',
      'custom',
    );
  });

  it('uses the default cursor when read-only', () => {
    render(
      <MultiSelect
        isReadOnly
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={['Name']}
      />,
    );

    const classes = multiSelectTriggerRecipe({isReadOnly: true});
    const cursorClass = (slot: string | undefined) =>
      assertNonNull(slot)
        .split(' ')
        .find(className => className.includes('cursor_default'));
    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    expect(trigger).toHaveClass(assertNonNull(cursorClass(classes.trigger)));
    // eslint-disable-next-line testing-library/no-node-access -- the wrapper has its own pointer cursor in the base recipe
    expect(trigger.parentElement).toHaveClass(
      assertNonNull(cursorClass(classes.wrapper)),
    );
  });

  it('inherits the ambient size', () => {
    render(
      <SizeContext value="lg">
        <MultiSelect
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          value={[]}
        />
      </SizeContext>,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    // eslint-disable-next-line testing-library/no-node-access -- the size recipe is applied to the trigger wrapper
    expect(trigger.parentElement).toHaveClass(inputRecipe({size: 'lg'}));
  });

  it('submits each selected value with htmlName', () => {
    render(
      <form data-testid="form">
        <MultiSelect
          htmlName="columns"
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email', 'Role']}
          value={['Name', 'Role']}
        />
        <MultiSelect
          htmlName="disabled"
          isDisabled
          label="Disabled"
          onChange={() => {}}
          options={['Name']}
          value={['Name']}
        />
      </form>,
    );

    const formData = new FormData(screen.getByTestId('form'));
    expect(formData.getAll('columns')).toEqual(['Name', 'Role']);
    expect(formData.has('disabled')).toBe(false);
  });

  it('toggles an option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={['Name', 'Email']}
        value={['Name']}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Columns'}));
    await user.click(screen.getByText('Email'));

    expect(onChange).toHaveBeenCalledWith(['Name', 'Email']);
  });

  it('renders the checkbox before the option content by default', async () => {
    const user = userEvent.setup();

    render(
      <MultiSelect
        hasSelectAll
        label="Fruits"
        onChange={vi.fn()}
        options={['Apple', 'Banana']}
        value={['Apple']}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruits'}));
    for (const name of ['Select all', 'Apple', 'Banana']) {
      const parts = getOptionParts(
        screen.getByRole('option', {hidden: true, name}),
      );
      expect(parts).toHaveLength(2);
      expect(parts[0]).toHaveAttribute('aria-hidden', 'true');
      expect(parts[1]).toHaveTextContent(name);
    }
  });

  it('renders the checkbox after the option content with indicatorPosition="end"', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        hasSelectAll
        indicatorPosition="end"
        label="Fruits"
        onChange={onChange}
        options={['Apple', 'Banana']}
        value={['Apple']}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Fruits'}));
    for (const name of ['Select all', 'Apple', 'Banana']) {
      const parts = getOptionParts(
        screen.getByRole('option', {hidden: true, name}),
      );
      expect(parts).toHaveLength(2);
      expect(parts[0]).toHaveTextContent(name);
      expect(parts[1]).toHaveAttribute('aria-hidden', 'true');
    }
    expect(
      getOptionParts(
        screen.getByRole('option', {hidden: true, name: 'Apple'}),
      )[1],
    ).not.toBeEmptyDOMElement();
    expect(
      getOptionParts(
        screen.getByRole('option', {hidden: true, name: 'Banana'}),
      )[1],
    ).toBeEmptyDOMElement();

    await user.click(screen.getByText('Banana'));
    expect(onChange).toHaveBeenCalledWith(['Apple', 'Banana']);
  });

  it('uses the existing outline trigger by default', () => {
    render(
      <MultiSelect
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={['Name']}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    // eslint-disable-next-line testing-library/no-node-access -- recipe classes are applied to the visual trigger wrapper
    const wrapper = assertNonNull(trigger.parentElement);
    expect(wrapper).toHaveClass(inputRecipe({size: 'md'}));
    expect(wrapper).toHaveClass(
      css(multiSelectTriggerRecipe.raw({variant: 'outline'}).wrapper),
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
    variant: MultiSelectVariant;
  }>)(
    'renders the $variant trigger without changing its semantics',
    async ({backgroundClass, buttonVariant, variant}) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <SizeContext value="sm">
          <MultiSelect
            label="Columns"
            onChange={onChange}
            options={['Name', 'Email']}
            value={['Name']}
            variant={variant}
          />
        </SizeContext>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      // eslint-disable-next-line testing-library/no-node-access -- recipe classes are applied to the visual trigger wrapper
      const wrapper = assertNonNull(trigger.parentElement);
      expect(wrapper).toHaveClass(
        'silver-bd-w_0',
        'silver-min-h_component.sm',
        backgroundClass,
      );
      expect(wrapper).toHaveClass(
        css(multiSelectTriggerRecipe.raw({variant}).wrapper),
      );
      expect(wrapper).toHaveClass(css(getButtonSurfaceStyles(buttonVariant)));
      expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await user.click(screen.getByText('Email'));
      expect(onChange).toHaveBeenCalledWith(['Name', 'Email']);
    },
  );

  it.each(['ghost', 'button'] as const)(
    'detaches the validation status for the %s trigger',
    variant => {
      render(
        <MultiSelect
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          status={{message: 'Choose columns', type: 'error'}}
          value={[]}
          variant={variant}
        />,
      );

      expect(screen.getByRole('alert')).toHaveClass(
        statusMessageRecipe({statusType: 'error', variant: 'detached'}),
      );
    },
  );

  it('deselects an already selected option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={['Name', 'Email']}
        value={['Name', 'Email']}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Columns'}));
    await user.click(screen.getByText('Email'));

    expect(onChange).toHaveBeenCalledWith(['Name']);
  });

  it('clears all selected options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        hasClear
        label="Columns"
        onChange={onChange}
        options={['Name', 'Email']}
        value={['Name']}
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Clear Columns'}));

    expect(onChange).toHaveBeenCalledWith([]);
  });

  describe('closed-trigger typeahead', () => {
    async function waitForTypeaheadReset(): Promise<void> {
      await new Promise(resolve => {
        setTimeout(resolve, TYPEAHEAD_TIMEOUT_MS + 50);
      });
    }

    const noValues: string[] = [];

    function StatefulMultiSelect({
      initialValue = noValues,
      label,
      onChange,
      options,
    }: {
      initialValue?: string[];
      label: string;
      onChange: (value: string[]) => void;
      options: MultiSelectProps['options'];
    }) {
      const [value, setValue] = useState(initialValue);
      return (
        <MultiSelect
          label={label}
          onChange={nextValue => {
            onChange(nextValue);
            setValue(nextValue);
          }}
          options={options}
          value={value}
        />
      );
    }

    it('toggles the matching option without opening, refining as more characters are typed', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <StatefulMultiSelect
          label="State"
          onChange={onChange}
          options={[
            {label: 'Colorado', value: 'CO'},
            {isDisabled: true, label: 'California disabled', value: 'x'},
            {label: 'California', value: 'CA'},
          ]}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'State'});
      trigger.focus();

      await user.keyboard('c');
      expect(onChange).toHaveBeenLastCalledWith(['CO']);

      // "ca" refines the same search to California, undoing Colorado rather
      // than leaving both selected, and skipping the disabled option.
      await user.keyboard('a');
      expect(onChange).toHaveBeenLastCalledWith(['CA']);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('cycles through options starting with the same typed character', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <StatefulMultiSelect
          initialValue={['January']}
          label="Month"
          onChange={onChange}
          options={['January', 'March', 'May']}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Month'});
      trigger.focus();

      await user.keyboard('m');
      expect(onChange).toHaveBeenLastCalledWith(['January', 'March']);

      await user.keyboard('m');
      expect(onChange).toHaveBeenLastCalledWith(['January', 'May']);

      await user.keyboard('m');
      expect(onChange).toHaveBeenLastCalledWith(['January', 'March']);
      expect(onChange).toHaveBeenCalledTimes(3);
    });

    it('keeps each finished search and deselects already selected matches', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <StatefulMultiSelect
          initialValue={['Banana']}
          label="Fruits"
          onChange={onChange}
          options={['Apple', 'Banana', 'Cherry']}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Fruits'});
      trigger.focus();

      await user.keyboard('a');
      expect(onChange).toHaveBeenLastCalledWith(['Banana', 'Apple']);

      await waitForTypeaheadReset();
      await user.keyboard('c');
      expect(onChange).toHaveBeenLastCalledWith(['Banana', 'Apple', 'Cherry']);

      await waitForTypeaheadReset();
      await user.keyboard('b');
      expect(onChange).toHaveBeenLastCalledWith(['Apple', 'Cherry']);
    });

    it('does not run typeahead while open or from the search field', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <MultiSelect
          hasSearch
          label="Fruits"
          onChange={onChange}
          options={['Apple', 'Banana']}
          value={[]}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Fruits'}));
      await user.type(
        screen.getByRole('searchbox', {hidden: true, name: 'Search Fruits'}),
        'b',
      );

      expect(onChange).not.toHaveBeenCalled();
      expect(
        screen.queryByRole('option', {hidden: true, name: 'Apple'}),
      ).not.toBeInTheDocument();
    });

    it('does not run typeahead when read-only', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <MultiSelect
          isReadOnly
          label="Fruits"
          onChange={onChange}
          options={['Apple', 'Banana']}
          value={[]}
        />,
      );

      screen.getByRole('combobox', {name: 'Fruits'}).focus();
      await user.keyboard('a');

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  it('supports keyboard navigation and selection', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={['Name', 'Email', 'Role']}
        value={['Name']}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute(
      'aria-controls',
      screen.getByRole('listbox', {hidden: true, name: 'Columns options'}).id,
    );
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-activedescendant');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Name'}),
    ).toHaveAttribute('id', trigger.getAttribute('aria-activedescendant'));

    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith(['Name', 'Email']);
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
        <MultiSelect
          label="Columns"
          onChange={() => {}}
          options={Array.from(
            {length: 30},
            (_, index) => `Column ${index + 1}`,
          )}
          value={[]}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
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

  it('keeps the current option highlighted after keyboard selection', async () => {
    const user = userEvent.setup();

    render(
      <MultiSelect
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email', 'Role']}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowDown}');
    const highlightedId = trigger.getAttribute('aria-activedescendant');
    const highlightedOption = screen.getByRole('option', {
      hidden: true,
      name: 'Email',
    });

    expect(highlightedOption).toHaveAttribute('id', highlightedId);

    await user.keyboard('{Enter}');

    expect(trigger).toHaveAttribute('aria-activedescendant', highlightedId);
    expect(highlightedOption).toHaveAttribute('tabindex', '0');
  });

  it('supports Home, End, and Escape keyboard behavior', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={['Name', 'Email', 'Role']}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    await user.keyboard('{End}');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Role'}),
    ).toHaveAttribute('id', trigger.getAttribute('aria-activedescendant'));

    await user.keyboard('{Home}');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Name'}),
    ).toHaveAttribute('id', trigger.getAttribute('aria-activedescendant'));

    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('jumps to an edge with Home, End, and PageUp/PageDown past the selection', async () => {
    const user = userEvent.setup();

    render(
      <MultiSelect
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email', 'Role']}
        value={['Email']}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    trigger.focus();

    // Opening lands on the selection so the user resumes where they left off.
    await user.keyboard('{ArrowDown}');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Email'}),
    ).toHaveAttribute('id', trigger.getAttribute('aria-activedescendant'));

    // An explicit jump means the edge of the list, not the selection.
    await user.keyboard('{Home}');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Name'}),
    ).toHaveAttribute('id', trigger.getAttribute('aria-activedescendant'));

    await user.keyboard('{PageDown}');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Role'}),
    ).toHaveAttribute('id', trigger.getAttribute('aria-activedescendant'));

    await user.keyboard('{PageUp}');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Name'}),
    ).toHaveAttribute('id', trigger.getAttribute('aria-activedescendant'));
  });

  it('ignores navigation and commit keys while composing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={['Name', 'Email']}
        value={['Name']}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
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
    it('shows the empty search message and hides select-all when nothing matches', async () => {
      const user = userEvent.setup();

      render(
        <MultiSelect
          hasSearch
          hasSelectAll
          label="Fruits"
          onChange={() => {}}
          options={['Apple', 'Banana']}
          value={[]}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Fruits'}));
      const listbox = screen.getByRole('listbox', {
        hidden: true,
        name: 'Fruits options',
      });
      expect(
        screen.getByRole('option', {hidden: true, name: 'Select all'}),
      ).toBeInTheDocument();

      await user.type(screen.getByLabelText('Search Fruits'), 'zzz');

      const status = getEmptyStateStatus('No results found');
      expect(listbox).not.toContainElement(status);
      expect(listbox).toHaveAttribute('hidden');
      expect(
        screen.queryByRole('option', {hidden: true, name: 'Select all'}),
      ).not.toBeInTheDocument();
    });

    it('hides select-all when every visible option is disabled', async () => {
      const user = userEvent.setup();

      render(
        <MultiSelect
          hasSelectAll
          label="Fruits"
          onChange={() => {}}
          options={[{isDisabled: true, label: 'Apple', value: 'apple'}]}
          value={[]}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Fruits'}));
      expect(
        screen.getByRole('option', {hidden: true, name: 'Apple'}),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('option', {hidden: true, name: 'Select all'}),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('No options')).not.toBeInTheDocument();
    });

    it('shows a custom empty options message when there are no options', async () => {
      const user = userEvent.setup();

      render(
        <MultiSelect
          emptyOptionsText="No columns available"
          hasSelectAll
          label="Columns"
          onChange={() => {}}
          options={[]}
          value={[]}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Columns'}));
      expect(getEmptyStateStatus('No columns available')).toBeInTheDocument();
      // A `hidden` listbox has no computed accessible name to query by.
      expect(screen.getByRole('listbox', {hidden: true})).toHaveAttribute(
        'hidden',
      );
      expect(
        screen.queryByRole('option', {hidden: true, name: 'Select all'}),
      ).not.toBeInTheDocument();
    });
  });

  it('filters options when search is enabled', async () => {
    const user = userEvent.setup();

    const {container} = render(
      <MultiSelect
        hasSearch
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email', 'Role']}
        value={[]}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Columns'}));

    const search = screen.getByLabelText('Search Columns');
    const listbox = screen.getByRole('listbox', {
      hidden: true,
      name: 'Columns options',
    });
    expect(search).toHaveAttribute('aria-autocomplete', 'list');
    expect(search).toHaveAttribute('aria-controls', listbox.id);
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the decorative search icon has no accessible role
    expect(container.querySelector('.lucide-search')).toBeInTheDocument();
    // eslint-disable-next-line testing-library/no-node-access -- the standard input recipe is applied to the TextInput wrapper
    expect(search.parentElement).toHaveClass(inputRecipe());

    await user.type(search, 'ro');
    await user.keyboard('{ArrowDown}');

    expect(screen.getByText('Role')).toBeInTheDocument();
    expect(screen.queryByText('Name')).not.toBeInTheDocument();
    expect(screen.queryByText('Email')).not.toBeInTheDocument();
    expect(search).toHaveAttribute('aria-activedescendant');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Role'}),
    ).toHaveAttribute('id', search.getAttribute('aria-activedescendant'));

    await user.click(
      screen.getByRole('button', {
        hidden: true,
        name: 'Clear Search Columns',
      }),
    );
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
  });

  it('selects and deselects all enabled options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    function ControlledMultiSelect() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <MultiSelect
          hasSelectAll
          label="Columns"
          onChange={nextValue => {
            onChange(nextValue);
            setValue(nextValue);
          }}
          options={[
            {label: 'Name', value: 'name'},
            {label: 'Email', value: 'email'},
            {isDisabled: true, label: 'Status', value: 'status'},
          ]}
          value={value}
        />
      );
    }

    render(<ControlledMultiSelect />);

    await user.click(screen.getByRole('combobox', {name: 'Columns'}));
    await user.click(screen.getByText('Select all'));
    expect(onChange).toHaveBeenLastCalledWith(['name', 'email']);
    expect(screen.getByText('2 selected')).toBeInTheDocument();

    await user.click(screen.getByText('Select all'));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(screen.getByText('Select...')).toBeInTheDocument();
  });

  it('selects and deselects only visible options when search is filtered', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    function ControlledMultiSelect() {
      const [value, setValue] = useState<string[]>(['user']);
      return (
        <MultiSelect
          hasSearch
          hasSelectAll
          label="Roles"
          onChange={nextValue => {
            onChange(nextValue);
            setValue(nextValue);
          }}
          options={[
            {label: 'Administrator', value: 'administrator'},
            {label: 'Admin Assistant', value: 'admin-assistant'},
            {isDisabled: true, label: 'Admin Audit', value: 'admin-audit'},
            {label: 'User', value: 'user'},
          ]}
          value={value}
        />
      );
    }

    render(<ControlledMultiSelect />);

    await user.click(screen.getByRole('combobox', {name: 'Roles'}));
    await user.type(screen.getByLabelText('Search Roles'), 'admin');
    await user.click(screen.getByText('Select all'));

    expect(onChange).toHaveBeenLastCalledWith([
      'user',
      'administrator',
      'admin-assistant',
    ]);

    await user.click(screen.getByText('Select all'));
    expect(onChange).toHaveBeenLastCalledWith(['user']);
  });

  it('keeps a disabled option with a tooltip hoverable but not selectable', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={[
          {
            isDisabled: true,
            label: 'Email',
            tooltip: 'Not available on your plan.',
            value: 'email',
          },
          {label: 'Role', value: 'role'},
        ]}
        value={[]}
      />,
    );

    const combobox = screen.getByRole('combobox', {name: 'Columns'});
    await user.click(combobox);

    const option = screen.getByRole('option', {hidden: true, name: 'Email'});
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
    expect(onChange.mock.calls[0]?.[0]).toEqual(['role']);
  });

  it('leaves disabled options open to pointer events', () => {
    expect(multiSelectMenuRecipe.raw().option).not.toHaveProperty([
      '&[aria-disabled="true"]',
      'pointerEvents',
    ]);
  });

  it('does not select disabled options', () => {
    const onChange = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={[
          {label: 'Name', value: 'name'},
          {isDisabled: true, label: 'Email', value: 'email'},
        ]}
        value={[]}
      />,
    );

    fireEvent.click(screen.getByRole('combobox', {name: 'Columns'}));
    fireEvent.click(screen.getByText('Email'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(['count', 'labels'] as const)(
    'formats %s summaries from selected items and updates with values and options',
    triggerDisplay => {
      const formatSelectedValue = vi.fn<
        NonNullable<MultiSelectProps['formatSelectedValue']>
      >(items =>
        items.map(item => `${item.label} (${item.value})`).join(' / '),
      );
      const props: MultiSelectProps = {
        formatSelectedValue,
        label: 'Columns',
        onChange: () => {},
        options: [
          'Name',
          {type: 'divider'},
          {
            type: 'section',
            options: [
              {value: 'email'},
              {label: 'Role', value: 'role', isDisabled: true},
            ],
          },
        ],
        triggerDisplay,
        value: ['role', 'email', 'missing'],
      };
      const {rerender} = render(<MultiSelect {...props} />);
      expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveTextContent(
        'email (email) / Role (role)',
      );
      expect(formatSelectedValue).toHaveBeenLastCalledWith([
        {label: 'email', value: 'email'},
        {label: 'Role', value: 'role', isDisabled: true},
      ]);

      rerender(<MultiSelect {...props} value={['Name']} />);
      expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveTextContent(
        'Name (Name)',
      );

      rerender(
        <MultiSelect
          {...props}
          options={[{label: 'Updated email', value: 'email'}]}
        />,
      );
      expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveTextContent(
        'Updated email (email)',
      );
    },
  );

  it.each(['count', 'labels', 'badges'] as const)(
    'shows the placeholder without formatting empty selections in %s mode',
    triggerDisplay => {
      const formatSelectedValue = vi.fn(() => 'Custom summary');
      const props: MultiSelectProps = {
        formatSelectedValue,
        label: 'Columns',
        onChange: () => {},
        options: ['Name'],
        placeholder: 'Choose columns',
        triggerDisplay,
        value: [],
      };
      const {rerender} = render(<MultiSelect {...props} />);
      expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveTextContent(
        'Choose columns',
      );
      rerender(<MultiSelect {...props} value={['missing']} />);
      expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveTextContent(
        'Choose columns',
      );
      expect(formatSelectedValue).not.toHaveBeenCalled();
    },
  );

  it('keeps badges and overflow independent of the formatter', () => {
    const formatSelectedValue = vi.fn(() => 'Custom summary');
    render(
      <MultiSelect
        formatSelectedValue={formatSelectedValue}
        label="Columns"
        maxBadges={1}
        onChange={() => {}}
        options={['Name', 'Email']}
        triggerDisplay="badges"
        value={['Name', 'Email']}
      />,
    );
    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    expect(within(trigger).getByText('Name')).toBeInTheDocument();
    expect(within(trigger).getByText('+1')).toBeInTheDocument();
    expect(formatSelectedValue).not.toHaveBeenCalled();
  });

  it('preserves the accessible name for a custom summary in an input group', () => {
    render(
      <InputGroup label="Column settings">
        <MultiSelect
          formatSelectedValue={items => `${items.length} columns selected`}
          label="Columns"
          onChange={() => {}}
          options={['Name']}
          value={['Name']}
        />
      </InputGroup>,
    );
    expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveTextContent(
      '1 columns selected',
    );
  });

  it('renders trigger display modes', () => {
    const options = [
      {label: 'Name', value: 'name'},
      {label: 'Email', value: 'email'},
    ];

    const {rerender} = render(
      <MultiSelect
        label="Columns"
        onChange={() => {}}
        options={options}
        value={['name', 'email']}
      />,
    );

    expect(screen.getByText('2 selected')).toBeInTheDocument();

    rerender(
      <MultiSelect
        label="Columns"
        onChange={() => {}}
        options={options}
        triggerDisplay="labels"
        value={['name', 'email']}
      />,
    );
    expect(screen.getByText('Name, Email')).toBeInTheDocument();

    rerender(
      <MultiSelect
        label="Columns"
        maxBadges={1}
        onChange={() => {}}
        options={options}
        triggerDisplay="badges"
        value={['name', 'email']}
      />,
    );
    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    expect(within(trigger).getByText('Name')).toBeInTheDocument();
    expect(within(trigger).getByText('+1')).toBeInTheDocument();
  });

  it('renders sections and dividers and selects section options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={onChange}
        options={[
          {
            title: 'Visible',
            type: 'section',
            options: [
              {label: 'Name', value: 'name'},
              {label: 'Email', value: 'email'},
            ],
          },
          {type: 'divider'},
          {
            title: 'Metadata',
            type: 'section',
            options: [{label: 'Status', value: 'status'}],
          },
        ]}
        value={[]}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Columns'}));

    expect(screen.getByText('Visible')).toBeInTheDocument();
    expect(screen.getByText('Metadata')).toBeInTheDocument();
    const visibleGroup = screen.getByRole('group', {
      hidden: true,
      name: 'Visible',
    });
    const visibleHeading = screen.getByText('Visible');
    expect(visibleGroup).toHaveAttribute('aria-labelledby', visibleHeading.id);
    // Decorative only: a listbox may not expose separators as children.
    expect(screen.getByRole('separator', {hidden: true})).toHaveAttribute(
      'aria-hidden',
      'true',
    );

    await user.click(screen.getByText('Status'));
    expect(onChange).toHaveBeenCalledWith(['status']);
  });

  it('hides sections and their dividers when the query filters out every option in them', async () => {
    const user = userEvent.setup();

    render(
      <MultiSelect
        hasSearch
        label="Columns"
        onChange={() => {}}
        options={[
          {
            title: 'Visible',
            type: 'section',
            options: [
              {label: 'Name', value: 'name'},
              {label: 'Email', value: 'email'},
            ],
          },
          {type: 'divider'},
          {
            title: 'Metadata',
            type: 'section',
            options: [{label: 'Status', value: 'status'}],
          },
        ]}
        value={[]}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Columns'}));
    const search = screen.getByLabelText('Search Columns');

    // Only the Metadata group matches, so its header stays and the Visible
    // header -- along with the divider that used to separate them -- goes away.
    await user.type(search, 'status');
    expect(screen.queryByText('Visible')).not.toBeInTheDocument();
    expect(screen.getByText('Metadata')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(
      screen.queryByRole('separator', {hidden: true}),
    ).not.toBeInTheDocument();

    // Nothing matches, so no orphaned headers are left behind.
    await user.clear(search);
    await user.type(search, 'zzz');
    expect(screen.queryByText('Visible')).not.toBeInTheDocument();
    expect(screen.queryByText('Metadata')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('group', {hidden: true})).toHaveLength(0);
  });

  it('renders multiple dividers without duplicate key warnings', async () => {
    const user = userEvent.setup();
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    try {
      render(
        <MultiSelect
          label="Columns"
          onChange={() => {}}
          options={[
            'Name',
            {type: 'divider'},
            'Email',
            {type: 'divider'},
            'Role',
          ]}
          value={[]}
        />,
      );

      await user.click(screen.getByRole('combobox', {name: 'Columns'}));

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

  it.each(['isDisabled', 'isLoading'] as const)(
    'closes and ignores option clicks once %s is set while open',
    prop => {
      const onChange = vi.fn();
      const example = (props: {isDisabled?: boolean; isLoading?: boolean}) => (
        <MultiSelect
          hasSelectAll
          label="Fruit"
          onChange={onChange}
          options={['Apple', 'Banana']}
          value={[]}
          {...props}
        />
      );
      const {rerender} = render(example({}));
      const trigger = screen.getByRole('combobox', {name: 'Fruit'});
      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      rerender(example({[prop]: true}));
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      // The list stays mounted, and a click can already be on its way.
      fireEvent.click(
        screen.getByRole('option', {hidden: true, name: 'Apple'}),
      );
      fireEvent.click(
        screen.getByRole('option', {hidden: true, name: 'Select all'}),
      );
      expect(onChange).not.toHaveBeenCalled();

      rerender(example({}));
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    },
  );

  it('hides the clear button while loading', () => {
    const example = (isLoading: boolean) => (
      <MultiSelect
        hasClear
        isLoading={isLoading}
        label="Fruit"
        onChange={() => {}}
        options={['Apple', 'Banana']}
        value={['Apple']}
      />
    );
    const {rerender} = render(example(false));
    expect(
      screen.getByRole('button', {name: 'Clear Fruit'}),
    ).toBeInTheDocument();

    rerender(example(true));
    expect(
      screen.queryByRole('button', {name: 'Clear Fruit'}),
    ).not.toBeInTheDocument();
  });

  it('shows loading state and disables the trigger', () => {
    render(
      <MultiSelect
        isLoading
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={['Name']}
      />,
    );

    expect(screen.getByRole('status', {name: 'Loading'})).toBeInTheDocument();
    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    expect(trigger).toBeDisabled();
    expect(trigger).toHaveAttribute('aria-busy', 'true');
  });

  it('does not open and hides the clear button when disabled', async () => {
    const user = userEvent.setup();

    render(
      <MultiSelect
        hasClear
        isDisabled
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={['Name']}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    expect(trigger).toBeDisabled();
    expect(
      screen.queryByRole('button', {name: 'Clear Columns'}),
    ).not.toBeInTheDocument();

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  describe('disabledReason', () => {
    it('keeps the disabled trigger focusable and describes it with the reason', () => {
      render(
        <MultiSelect
          description="Pick columns"
          disabledReason="Requires administrator access"
          isDisabled
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          status={{message: 'Locked', type: 'warning'}}
          value={['Name']}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      expect(trigger).toBeEnabled();
      expect(trigger).toHaveAttribute('aria-disabled', 'true');

      const tooltip = screen.getByRole('tooltip', {hidden: true});
      expect(tooltip).toHaveTextContent('Requires administrator access');
      const describedBy = trigger.getAttribute('aria-describedby') ?? '';
      expect(describedBy.split(' ')).toContain(tooltip.id);
      expect(trigger).toHaveAccessibleDescription(
        'Pick columns Locked Requires administrator access',
      );
    });

    it('keeps the Tab stop and shows the reason on keyboard focus', async () => {
      const user = userEvent.setup();

      render(
        <MultiSelect
          disabledReason="Requires administrator access"
          isDisabled
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          value={[]}
        />,
      );

      await user.tab();
      expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveFocus();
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
        <MultiSelect
          disabledReason="Requires administrator access"
          hasEntriesOnFocus
          isDisabled
          label="Columns"
          onChange={onChange}
          options={['Name', 'Email']}
          value={[]}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      trigger.focus();
      for (const key of ['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}', 'e']) {
        await user.keyboard(key);
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
      }
      expect(onChange).not.toHaveBeenCalled();
    });

    it('does not open by default while disabled', () => {
      render(
        <MultiSelect
          disabledReason="Requires administrator access"
          isDefaultOpen
          isDisabled
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          value={[]}
        />,
      );

      expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });

    it('treats an empty reason as absent', () => {
      render(
        <MultiSelect
          disabledReason=""
          isDisabled
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          value={[]}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      expect(trigger).toBeDisabled();
      expect(trigger).not.toHaveAttribute('aria-disabled');
      expect(
        screen.queryByRole('tooltip', {hidden: true}),
      ).not.toBeInTheDocument();
    });

    it('ignores the reason while enabled', () => {
      render(
        <MultiSelect
          disabledReason="Requires administrator access"
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          value={[]}
        />,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      expect(trigger).not.toHaveAttribute('aria-disabled');
      expect(
        screen.queryByRole('tooltip', {hidden: true}),
      ).not.toBeInTheDocument();
    });
  });

  it('supports custom option rendering', async () => {
    const user = userEvent.setup();

    render(
      <MultiSelect
        hasSearch
        label="Columns"
        onChange={() => {}}
        options={[{label: 'Name', value: 'name'}]}
        value={[]}>
        {option => (
          <SelectOption
            description="Visible column"
            label={option.label ?? option.value}
          />
        )}
      </MultiSelect>,
    );

    await user.click(screen.getByRole('combobox', {name: 'Columns'}));

    expect(screen.getByText('Visible column')).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', {hidden: true, name: 'Search Columns'}),
    ).toBeInTheDocument();
  });

  it('forwards refs to the combobox button', () => {
    const ref = vi.fn();

    render(
      <MultiSelect
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        ref={ref}
        value={[]}
      />,
    );

    expect(ref).toHaveBeenCalledWith(
      screen.getByRole('combobox', {name: 'Columns'}),
    );
  });

  it('forwards className and style to the field root', () => {
    const {container} = render(
      <MultiSelect
        className="custom-field"
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        style={{marginBottom: '8px'}}
        value={[]}
      />,
    );

    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- className/style land on the Field root, which has no role or testid
    const root = container.querySelector('.custom-field');
    expect(root).toBeInTheDocument();
    expect(root).toHaveStyle({marginBottom: '8px'});
    expect(root).toHaveTextContent('Columns');
  });

  it('opens the dropdown on mount when isDefaultOpen is set', () => {
    render(
      <MultiSelect
        isDefaultOpen
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={[]}
      />,
    );

    expect(screen.getByRole('combobox', {name: 'Columns'})).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(
      screen.getByRole('listbox', {hidden: true, name: 'Columns options'}),
    ).toBeInTheDocument();
  });

  it.each([
    {name: 'disabled', props: {isDisabled: true}},
    {name: 'loading', props: {isLoading: true}},
    {name: 'read-only', props: {isReadOnly: true}},
    {
      name: 'in a disabled InputGroup',
      renderGroup: (children: ReactNode) => (
        <InputGroup isDisabled label="Filter">
          {children}
        </InputGroup>
      ),
    },
    {
      name: 'in a disabled Fieldset',
      renderGroup: (children: ReactNode) => (
        <Fieldset isDisabled legend="Filter">
          {children}
        </Fieldset>
      ),
    },
  ])(
    'ignores isDefaultOpen when $name',
    ({props, renderGroup = async (children: ReactNode) => children}) => {
      const onShow = vi.spyOn(HTMLElement.prototype, 'showPopover');
      try {
        render(
          renderGroup(
            <MultiSelect
              isDefaultOpen
              label="Columns"
              onChange={() => {}}
              options={['Name', 'Email']}
              value={[]}
              {...props}
            />,
          ),
        );
        expect(onShow).not.toHaveBeenCalled();
      } finally {
        onShow.mockRestore();
      }
    },
  );

  it('opens the options when the trigger is focused with hasEntriesOnFocus', () => {
    render(
      <MultiSelect
        hasEntriesOnFocus
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.focus(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('option', {hidden: true, name: 'Name'}),
    ).toBeInTheDocument();
  });

  it('stays closed on focus without hasEntriesOnFocus', () => {
    render(
      <MultiSelect
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    fireEvent.focus(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not open on focus when disabled or read-only', () => {
    const {rerender} = render(
      <MultiSelect
        hasEntriesOnFocus
        isDisabled
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    fireEvent.focus(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    rerender(
      <MultiSelect
        hasEntriesOnFocus
        isReadOnly
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={[]}
      />,
    );

    fireEvent.focus(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('toggles on pointer clicks with hasEntriesOnFocus', async () => {
    const user = userEvent.setup();

    render(
      <MultiSelect
        hasEntriesOnFocus
        label="Columns"
        onChange={() => {}}
        options={['Name', 'Email']}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});

    // The press focuses the trigger before it clicks it, and that focus must not
    // open the listbox -- the click owns the toggle.
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the options open while selecting with hasEntriesOnFocus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <MultiSelect
        hasEntriesOnFocus
        label="Columns"
        onChange={onChange}
        options={['Name', 'Email']}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
    fireEvent.focus(trigger);

    await user.click(screen.getByRole('option', {hidden: true, name: 'Email'}));

    expect(onChange).toHaveBeenCalledWith(['Email']);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('reopens on focus once focus has left the trigger', async () => {
    const user = userEvent.setup();

    render(
      <>
        <MultiSelect
          hasEntriesOnFocus
          label="Columns"
          onChange={() => {}}
          options={['Name', 'Email']}
          value={[]}
        />
        <button type="button">Elsewhere</button>
      </>,
    );

    const trigger = screen.getByRole('combobox', {name: 'Columns'});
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
        <InputGroup label="Filter">
          <MultiSelect
            isLabelHidden
            label="Columns"
            onChange={noop}
            options={['Name', 'Email']}
            value={[]}
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      expect(trigger).toHaveAttribute('aria-label', 'Columns');
      // eslint-disable-next-line testing-library/no-node-access -- the group renders the field label, so no <label> is tied to the trigger
      expect(trigger.closest('label')).toBeNull();
    });

    it('is disabled when the group is disabled even if its own isDisabled is false', () => {
      render(
        <InputGroup isDisabled label="Filter">
          <MultiSelect
            isLabelHidden
            label="Columns"
            onChange={noop}
            options={['Name', 'Email']}
            value={[]}
          />
        </InputGroup>,
      );

      expect(screen.getByRole('combobox', {name: 'Columns'})).toBeDisabled();
    });

    it('does not open when the group is disabled', async () => {
      const user = userEvent.setup();

      render(
        <InputGroup isDisabled label="Filter">
          <MultiSelect
            isLabelHidden
            label="Columns"
            onChange={noop}
            options={['Name', 'Email']}
            value={[]}
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('hides the clear button when the group is disabled', () => {
      render(
        <InputGroup isDisabled label="Filter">
          <MultiSelect
            hasClear
            isLabelHidden
            label="Columns"
            onChange={noop}
            options={['Name', 'Email']}
            value={['Name']}
          />
        </InputGroup>,
      );

      expect(
        screen.queryByRole('button', {name: 'Clear Columns'}),
      ).not.toBeInTheDocument();
    });

    it('inherits the group size', () => {
      render(
        <InputGroup label="Filter" size="lg">
          <MultiSelect
            isLabelHidden
            label="Columns"
            onChange={noop}
            options={['Name', 'Email']}
            size="sm"
            value={[]}
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      // eslint-disable-next-line testing-library/no-node-access -- the recipe classes land on the trigger wrapper, which has no role
      expect(trigger.parentElement).toHaveClass(inputRecipe({size: 'lg'}));
    });

    it('applies the group status type to the trigger wrapper', () => {
      render(
        <InputGroup label="Filter" status={{message: 'Bad', type: 'error'}}>
          <MultiSelect
            isLabelHidden
            label="Columns"
            onChange={noop}
            options={['Name', 'Email']}
            value={[]}
          />
        </InputGroup>,
      );

      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      // eslint-disable-next-line testing-library/no-node-access -- the recipe classes land on the trigger wrapper, which has no role
      expect(trigger.parentElement).toHaveClass(inputRecipe({status: 'error'}));
      // Group status styling must not flag the field as invalid.
      expect(trigger).not.toHaveAttribute('aria-invalid');
    });

    it('forwards className and style to the wrapper instead of a field', () => {
      const {container} = render(
        <InputGroup label="Filter">
          <MultiSelect
            className="custom-wrapper"
            isLabelHidden
            label="Columns"
            onChange={noop}
            options={['Name', 'Email']}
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
      // It must be the trigger wrapper itself, not a Field root around it.
      expect(wrapper).toHaveClass(inputRecipe({size: 'md'}));
    });

    it('renders its popover layer outside the group item flow', () => {
      render(
        <InputGroup label="Filter">
          <InputGroupText>Show</InputGroupText>
          <MultiSelect
            isLabelHidden
            label="Columns"
            onChange={noop}
            options={['Name', 'Email']}
            value={[]}
          />
        </InputGroup>,
      );

      const group = screen.getByRole('group');
      /* eslint-disable testing-library/no-node-access -- asserting the group's
         own child structure is the point: the recipe keys its border/radius
         rules off child position, so which nodes are direct children matters. */
      const children = Array.from(group.children);
      expect(
        children.filter(child => child.hasAttribute('popover')),
      ).toHaveLength(1);

      const items = children.filter(child => !child.hasAttribute('popover'));
      const trigger = screen.getByRole('combobox', {name: 'Columns'});
      expect(items).toHaveLength(2);
      expect(items[1]).toBe(trigger.parentElement);
      /* eslint-enable testing-library/no-node-access */
    });
  });
});
