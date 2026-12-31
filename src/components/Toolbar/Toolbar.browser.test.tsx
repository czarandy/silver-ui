import {act, render, screen, waitFor} from '@testing-library/react';
import {StrictMode} from 'react';
import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {createStaticSearchSource} from 'components/AutocompleteInput';
import {Button} from 'components/Button';
import {HoverCard} from 'components/HoverCard';
import {OverflowList} from 'components/OverflowList';
import {TagsInput} from 'components/TagsInput';
import {Toolbar} from 'components/Toolbar';
import {Tooltip} from 'components/Tooltip';

describe('Toolbar center slot', () => {
  it.each(['horizontal', 'vertical'] as const)(
    'allows room for the %s toolbar focus ring without removing the clip',
    async orientation => {
      render(
        <Toolbar
          centerContent={
            <span style={{display: 'inline-flex', position: 'relative'}}>
              <Button label="Center action" />
              {/* A painted box is hit-testable, unlike the outline itself. */}
              <span
                aria-hidden="true"
                data-testid="overflow-probe"
                style={{
                  bottom: '100%',
                  height: 12,
                  left: '50%',
                  position: 'absolute',
                  width: 1,
                }}
              />
            </span>
          }
          label="Actions"
          orientation={orientation}
          style={{margin: 20}}
        />,
      );

      // eslint-disable-next-line testing-library/no-unnecessary-act -- Native Tab updates Toolbar state.
      await act(async () => {
        await userEvent.tab();
      });
      const button = screen.getByRole('button', {name: 'Center action'});
      expect(button).toHaveFocus();
      expect(button.matches(':focus-visible')).toBe(true);
      const style = getComputedStyle(button);
      const outlineExtent =
        Number.parseFloat(style.outlineWidth) +
        Number.parseFloat(style.outlineOffset);
      expect(outlineExtent).toBeGreaterThan(0);

      const probe = screen.getByTestId('overflow-probe');
      const {bottom, left, width} = probe.getBoundingClientRect();
      const x = left + width / 2;
      expect(document.elementFromPoint(x, bottom - outlineExtent + 0.5)).toBe(
        probe,
      );
      expect(document.elementFromPoint(x, bottom - 11)).not.toBe(probe);
    },
  );
});

describe('Toolbar hover layers', () => {
  it.each([
    {Layer: Tooltip, layerName: 'Tooltip'},
    {Layer: HoverCard, layerName: 'HoverCard'},
  ])(
    'opens the $layerName when arrow keys focus its trigger',
    async ({Layer}) => {
      render(
        <StrictMode>
          <Toolbar
            label="Actions"
            startContent={
              <>
                <Button label="Save" />
                <Layer content="Export a copy" hideDelay={0}>
                  <Button label="Export" />
                </Layer>
              </>
            }
          />
        </StrictMode>,
      );

      const exportButton = screen.getByRole('button', {name: 'Export'});
      expect(exportButton).toHaveAttribute('tabindex', '-1');

      // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keys update Toolbar state.
      await act(async () => {
        await userEvent.tab();
        expect(screen.getByRole('button', {name: 'Save'})).toHaveFocus();
        await userEvent.keyboard('{ArrowRight}');
      });

      expect(exportButton).toHaveFocus();
      const content = screen.getByText('Export a copy');
      await waitFor(() => expect(content).toBeVisible());

      // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keys update Toolbar state.
      await act(async () => {
        await userEvent.keyboard('{ArrowLeft}');
      });
      await waitFor(() => expect(content).not.toBeVisible());
    },
  );
});

describe('Toolbar with an OverflowList', () => {
  async function press(keys: string): Promise<void> {
    // eslint-disable-next-line testing-library/no-unnecessary-act -- Native keys update React state.
    await act(async () => {
      await userEvent.keyboard(keys);
    });
  }
  const button = (name: string) => screen.getByRole('button', {name});

  it('moves through the visible items with arrow keys', async () => {
    render(
      <Toolbar
        label="Actions"
        startContent={
          <>
            <Button label="One" />
            <OverflowList
              overflowRenderer={items => `+${items.length}`}
              style={{width: 300}}>
              <Button label="A" />
              <Button label="B" />
            </OverflowList>
            <Button label="Two" />
          </>
        }
      />,
    );

    await press('{Tab}');
    expect(button('One')).toHaveFocus();
    for (const name of ['A', 'B', 'Two']) {
      await press('{ArrowRight}');
      expect(button(name)).toHaveFocus();
    }
  });

  const people = [{id: 'ada', label: 'Ada'}];
  const source = createStaticSearchSource(people);

  it.each(['unfocusedInline', 'unfocusedLayer'] as const)(
    'treats a collapsed TagsInput as one item with tagOverflowBehavior %s',
    async tagOverflowBehavior => {
      render(
        <>
          <button type="button">Before</button>
          <Toolbar
            label="Actions"
            startContent={
              <>
                <Button label="One" />
                <TagsInput
                  label="Team"
                  onChange={() => {}}
                  searchSource={source}
                  // Wide enough to show the tag while collapsed.
                  style={{width: 500}}
                  tagOverflowBehavior={tagOverflowBehavior}
                  value={people}
                />
                <Button label="Two" />
              </>
            }
          />
          <button type="button">After</button>
        </>,
      );
      const input = screen.getByRole('combobox', {hidden: true, name: 'Team'});

      // The toolbar has one tab stop.
      await press('{Tab}{Tab}');
      expect(button('One')).toHaveFocus();
      await press('{Tab}');
      expect(button('After')).toHaveFocus();
      await press('{Shift>}{Tab}{/Shift}');
      expect(button('One')).toHaveFocus();

      await press('{ArrowRight}');
      expect(input).toHaveFocus();
      await press('{Tab}');
      expect(button('After')).toHaveFocus();

      // The field was focused last, so it is the tab stop now.
      await press('{Shift>}{Tab}{/Shift}');
      expect(input).toHaveFocus();
    },
  );
});
