import {act, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {userEvent, type UserEventClickOptions} from 'vitest/browser';
import {SearchFilterInput} from 'components/SearchFilterInput/SearchFilterInput';
import type {SearchFilterInputConfig} from 'components/SearchFilterInput/types';
import {createSearchFilterInputConfig} from 'components/SearchFilterInput/useSearchFilterInputConfig';

const {config} = createSearchFilterInputConfig([
  {key: 'name', label: 'Name', type: 'string'},
  {key: 'age', label: 'Age', type: 'number'},
] as const);

// Picking this field adds a filter without opening the editor.
const emptyOperatorConfig = {
  fields: [
    {
      defaultOperator: 'is_set',
      key: 'name',
      label: 'Name',
      operators: [{key: 'is_set', label: 'is set', value: {type: 'empty'}}],
    },
  ],
  name: 'EmptyOperatorConfig',
} as const satisfies SearchFilterInputConfig;

const filters = [
  {
    field: 'name',
    operator: 'contains',
    value: {type: 'string', value: 'John'},
  },
] as const;

const modes = ['none', 'unfocusedInline', 'unfocusedLayer'] as const;

async function click(
  element: Element,
  options?: UserEventClickOptions,
): Promise<void> {
  // eslint-disable-next-line testing-library/no-unnecessary-act -- Vitest's browser userEvent, unlike Testing Library's, does not wrap itself in act
  await act(async () => {
    await userEvent.click(element, options);
    // Let the frames that move focus after a click run.
    await new Promise(resolve => setTimeout(resolve, 100));
  });
}

// Native presses move focus between mousedown and click, which can open the
// suggestions or replace the pressed tag; jsdom does not reproduce that fully.
describe('SearchFilterInput tag clicks', () => {
  it.each(
    modes.flatMap(mode => [
      {isFocusedFirst: false, mode},
      {isFocusedFirst: true, mode},
    ]),
  )(
    'opens only the editor on every click (mode $mode, focused first: $isFocusedFirst)',
    async ({isFocusedFirst, mode}) => {
      render(
        <SearchFilterInput
          config={config}
          filters={filters}
          onChange={() => {}}
          tagOverflowBehavior={mode}
        />,
      );

      if (isFocusedFirst) {
        // The end of the row holds no tag, so this focuses the input.
        const box = screen
          .getByRole('button', {name: /^Name contains/})
          .getBoundingClientRect();
        await click(document.body, {
          position: {x: box.right + 100, y: box.top + box.height / 2},
        });
        await screen.findByRole('combobox', {name: 'Search', expanded: true});
      }

      for (let count = 0; count < 3; count++) {
        await click(screen.getByRole('button', {name: /^Name contains/}), {
          delay: 50,
        });
        expect(screen.getByRole('button', {name: 'Apply'})).toBeVisible();
        expect(
          screen.getByRole('combobox', {name: 'Search', hidden: true}),
        ).toHaveAttribute('aria-expanded', 'false');
      }
    },
  );
});

it.each([
  {filters: [], mode: 'unfocusedLayer'},
  {filters, mode: 'unfocusedLayer'},
  {filters, mode: 'unfocusedInline'},
] as const)(
  'opens the suggestions with Tab ($mode with $filters.length filters)',
  async ({filters: value, mode}) => {
    render(
      <SearchFilterInput
        config={config}
        filters={value}
        onChange={() => {}}
        tagOverflowBehavior={mode}
      />,
    );

    await userEvent.tab();

    expect(
      await screen.findByRole('combobox', {name: 'Search', expanded: true}),
    ).toHaveFocus();
  },
);

it.each(modes)(
  'reopens the suggestions when the focused input is clicked (mode %s)',
  async mode => {
    const onChange = vi.fn();
    render(
      <SearchFilterInput
        config={emptyOperatorConfig}
        filters={[]}
        onChange={onChange}
        tagOverflowBehavior={mode}
      />,
    );
    await userEvent.tab();
    const input = await screen.findByRole('combobox', {
      name: 'Search',
      expanded: true,
    });

    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(input).toHaveAttribute('aria-expanded', 'false'),
    );
    expect(input).toHaveFocus();
    await click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');

    // Clicking an open menu's input leaves it open.
    await click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await click(screen.getByRole('option', {name: 'Name'}));
    expect(onChange).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(input).toHaveAttribute('aria-expanded', 'false'),
    );
    expect(input).toHaveFocus();
    await click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
  },
);
