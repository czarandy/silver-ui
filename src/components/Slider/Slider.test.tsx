import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {getNecessity} from 'components/Field';
import {
  Slider,
  type SliderRangeProps,
  type SliderSingleProps,
} from 'components/Slider/Slider';
import {expectSameMarkup} from 'internal/testHelpers';

const popoverOpenState = new WeakMap<HTMLElement, boolean>();

function mockRect(element: Element, rect: Partial<DOMRect>): void {
  element.getBoundingClientRect = () =>
    Object.assign(new DOMRect(0, 0, 200, 20), rect);
}

describe('Slider', () => {
  const noop = () => {};

  beforeAll(() => {
    HTMLElement.prototype.showPopover = function (this: HTMLElement) {
      popoverOpenState.set(this, true);
    };
    HTMLElement.prototype.hidePopover = function (this: HTMLElement) {
      popoverOpenState.set(this, false);
    };
  });

  afterAll(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
    Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
  });

  function ControlledSingleSlider({
    onChange,
    value: initialValue,
    isOptional,
    isRequired,
    ...props
  }: Omit<SliderSingleProps, 'onChange' | 'value'> & {
    onChange?: (value: number) => void;
    value: number;
  }): React.JSX.Element {
    const [value, setValue] = useState<number>(initialValue);

    return (
      <Slider
        {...props}
        {...getNecessity(isOptional, isRequired)}
        onChange={(nextValue: number) => {
          setValue(nextValue);
          onChange?.(nextValue);
        }}
        value={value}
      />
    );
  }

  function ControlledRangeSlider({
    onChange,
    value: initialValue,
    isOptional,
    isRequired,
    ...props
  }: Omit<SliderRangeProps, 'onChange' | 'value'> & {
    onChange?: (value: [number, number]) => void;
    value: [number, number];
  }): React.JSX.Element {
    const [value, setValue] = useState<[number, number]>(initialValue);

    return (
      <Slider
        {...props}
        {...getNecessity(isOptional, isRequired)}
        onChange={(nextValue: [number, number]) => {
          setValue(nextValue);
          onChange?.(nextValue);
        }}
        value={value}
      />
    );
  }

  it('submits single and range values with htmlName', () => {
    render(
      <form data-testid="form">
        <Slider htmlName="volume" label="Volume" onChange={noop} value={50} />
        <Slider
          htmlName="price"
          label="Price"
          onChange={noop}
          value={[20, 80]}
        />
        <Slider
          htmlName="disabled"
          isDisabled
          label="Disabled"
          onChange={noop}
          value={25}
        />
      </form>,
    );

    const formData = new FormData(screen.getByTestId('form'));
    expect(formData.get('volume')).toBe('50');
    expect(formData.getAll('price')).toEqual(['20', '80']);
    expect(formData.has('disabled')).toBe(false);
  });

  it('renders a labelled single-value slider', () => {
    render(<Slider label="Volume" onChange={noop} value={50} />);

    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-label', 'Volume');
    expect(slider).toHaveAttribute('aria-valuemin', '0');
    expect(slider).toHaveAttribute('aria-valuemax', '100');
    expect(slider).toHaveAttribute('aria-valuenow', '50');
  });

  it('applies numeric and string widths to the field root', () => {
    const {rerender} = render(
      <Slider
        data-testid="slider"
        label="Volume"
        onChange={noop}
        value={50}
        width={320}
      />,
    );

    expect(screen.getByTestId('slider')).toHaveStyle({width: '320px'});

    rerender(
      <Slider
        data-testid="slider"
        label="Volume"
        onChange={noop}
        value={50}
        width="50%"
      />,
    );

    expect(screen.getByTestId('slider')).toHaveStyle({width: '50%'});
  });

  it('lets consumer style override width', () => {
    render(
      <Slider
        data-testid="slider"
        label="Volume"
        onChange={noop}
        style={{width: '10rem'}}
        value={50}
        width={320}
      />,
    );

    expect(screen.getByTestId('slider')).toHaveStyle({width: '10rem'});
  });

  it('renders labelled range thumbs', () => {
    render(<Slider label="Price range" onChange={() => {}} value={[20, 80]} />);

    const sliders = screen.getAllByRole('slider');
    expect(sliders[0]).toHaveAttribute(
      'aria-label',
      'Price range, minimum value',
    );
    expect(sliders[1]).toHaveAttribute(
      'aria-label',
      'Price range, maximum value',
    );
  });

  it('names range thumbs via aria-label with min/max distinction', () => {
    render(<Slider label="Price range" onChange={() => {}} value={[20, 80]} />);

    expect(
      screen.getByRole('slider', {name: 'Price range, minimum value'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('slider', {name: 'Price range, maximum value'}),
    ).toBeInTheDocument();
  });

  it('does not render a label[for] targeting the non-labelable slider', () => {
    // Regression: the thumb is a div[role="slider"], not a labelable form
    // element, so the Field label must not use `htmlFor` to point at it —
    // Chrome reports "Incorrect use of <label for=FORM_ELEMENT>" otherwise.
    // The slider is named by the thumb's aria-label instead.
    const {container} = render(
      <Slider label="Volume" onChange={noop} value={50} />,
    );

    expect(screen.getByRole('slider', {name: 'Volume'})).toBeInTheDocument();
    // The visible label is rendered, but as a span without a `for` attribute.
    expect(screen.getByText('Volume').tagName).not.toBe('LABEL');
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    expect(container.querySelector('label[for]')).toBeNull();
  });

  it('links description to the thumb via aria-describedby', () => {
    render(
      <Slider
        description="Adjust the volume level"
        label="Volume"
        onChange={noop}
        value={50}
      />,
    );

    const slider = screen.getByRole('slider');
    const describedBy = slider.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    const descriptionId = describedBy?.split(' ')[0] ?? '';
    expect(screen.getByText('Adjust the volume level')).toHaveAttribute(
      'id',
      expect.stringContaining(descriptionId),
    );
  });

  it('describes a required thumb as required, before the description', () => {
    render(
      <Slider
        description="Adjust the volume level"
        isRequired
        label="Volume"
        onChange={noop}
        value={50}
        valueDisplay="none"
      />,
    );

    const slider = screen.getByRole('slider', {name: 'Volume'});
    expect(slider).toHaveAccessibleDescription(
      'Required Adjust the volume level',
    );
  });

  it('describes both range thumbs as required when the label is hidden', () => {
    render(
      <Slider
        isLabelHidden
        isRequired
        label="Price"
        onChange={noop}
        value={[20, 80]}
        valueDisplay="none"
      />,
    );

    const thumbs = screen.getAllByRole('slider');
    expect(thumbs).toHaveLength(2);
    for (const thumb of thumbs) {
      expect(thumb).toHaveAccessibleDescription('Required');
    }
  });

  it('describes an optional thumb as optional', () => {
    render(
      <Slider
        isOptional
        label="Volume"
        onChange={noop}
        value={50}
        valueDisplay="none"
      />,
    );

    expect(screen.getByRole('slider')).toHaveAccessibleDescription('Optional');
  });

  it('has no thumb description without necessity, description, or status', () => {
    render(
      <Slider label="Volume" onChange={noop} value={50} valueDisplay="none" />,
    );

    expect(screen.getByRole('slider')).not.toHaveAttribute('aria-describedby');
  });

  it('does not reference a missing description element when the description is empty', () => {
    render(
      <Slider description="" label="Volume" onChange={noop} value={[20, 80]} />,
    );

    for (const thumb of screen.getAllByRole('slider')) {
      const ids = thumb.getAttribute('aria-describedby')?.split(' ') ?? [];
      for (const id of ids) {
        // Every ID the thumb references must resolve to a rendered element.
        // eslint-disable-next-line testing-library/no-node-access
        expect(document.getElementById(id)).not.toBeNull();
      }
    }
  });

  it('supports formatted aria value text and visible value text', () => {
    render(
      <Slider
        formatValue={value => `${value}F`}
        label="Temperature"
        onChange={noop}
        value={72}
        valueDisplay="text"
      />,
    );

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '72F');
    expect(screen.getByText('72F')).toBeInTheDocument();
  });

  it('sets vertical orientation and status attributes', () => {
    render(
      <Slider
        label="Volume"
        onChange={noop}
        orientation="vertical"
        status={{message: 'Too loud', type: 'error'}}
        value={50}
      />,
    );

    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-orientation', 'vertical');
    expect(slider).toHaveAttribute('aria-invalid', 'true');
    expect(slider).toHaveAttribute(
      'aria-describedby',
      expect.stringContaining('status') as string,
    );
  });

  it('does not fire changes when disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Slider isDisabled label="Volume" onChange={onChange} value={50} />);

    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-disabled', 'true');
    expect(slider).toHaveAttribute('tabIndex', '-1');

    fireEvent.pointerDown(screen.getByTestId('slider-track-container'), {
      clientX: 100,
      clientY: 10,
    });
    await user.keyboard('{ArrowRight}');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('handles keyboard changes and commits onChangeEnd', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onChangeEnd = vi.fn();
    render(
      <Slider
        label="Volume"
        onChange={onChange}
        onChangeEnd={onChangeEnd}
        step={5}
        value={50}
      />,
    );

    const slider = screen.getByRole('slider');
    act(() => {
      slider.focus();
    });
    await user.keyboard('{ArrowRight}');

    expect(onChange).toHaveBeenCalledWith(55);
    expect(onChangeEnd).toHaveBeenCalledWith(55);
  });

  it('rounds fractional steps during keyboard interaction', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const formatValue = vi.fn((currentValue: number) => String(currentValue));
    render(
      <ControlledSingleSlider
        formatValue={formatValue}
        label="Volume"
        max={1}
        onChange={onChange}
        step={0.1}
        value={0}
        valueDisplay="text"
      />,
    );

    const slider = screen.getByRole('slider');
    act(() => {
      slider.focus();
    });
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');

    expect(onChange).toHaveBeenNthCalledWith(1, 0.1);
    expect(onChange).toHaveBeenNthCalledWith(2, 0.2);
    expect(onChange).toHaveBeenNthCalledWith(3, 0.3);
    expect(slider).toHaveAttribute('aria-valuenow', '0.3');
    expect(formatValue).toHaveBeenCalledWith(0.3);
  });

  it('handles Home, End, PageUp, and PageDown keyboard shortcuts', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ControlledSingleSlider
        label="Volume"
        onChange={onChange}
        step={5}
        value={50}
      />,
    );

    const slider = screen.getByRole('slider');
    act(() => {
      slider.focus();
    });

    await user.keyboard('{Home}');
    await user.keyboard('{End}');
    await user.keyboard('{PageDown}');
    await user.keyboard('{PageUp}');

    expect(onChange).toHaveBeenNthCalledWith(1, 0);
    expect(onChange).toHaveBeenNthCalledWith(2, 100);
    expect(onChange).toHaveBeenNthCalledWith(3, 50);
    expect(onChange).toHaveBeenNthCalledWith(4, 100);
  });

  it('enforces range thumb spacing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onChangeEnd = vi.fn();
    render(
      <Slider
        label="Range"
        max={100}
        min={0}
        minStepsBetweenThumbs={2}
        onChange={onChange}
        onChangeEnd={onChangeEnd}
        step={5}
        value={[20, 30]}
      />,
    );

    const lowerThumb = screen.getAllByRole('slider')[0];
    act(() => {
      lowerThumb.focus();
    });
    await user.keyboard('{ArrowRight}');

    expect(onChange).toHaveBeenCalledWith([20, 30]);
    expect(onChangeEnd).toHaveBeenCalledWith([20, 30]);
  });

  it('rounds fractional range values when enforcing thumb spacing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onChangeEnd = vi.fn();
    render(
      <Slider
        label="Range"
        max={1}
        min={0}
        minStepsBetweenThumbs={4}
        onChange={onChange}
        onChangeEnd={onChangeEnd}
        step={0.1}
        value={[0.3, 0.7]}
      />,
    );

    const lowerThumb = screen.getAllByRole('slider')[0];
    act(() => {
      lowerThumb.focus();
    });
    await user.keyboard('{ArrowRight}');

    expect(onChange).toHaveBeenCalledWith([0.3, 0.7]);
    expect(onChangeEnd).toHaveBeenCalledWith([0.3, 0.7]);
  });

  it('updates from pointer interaction and commits on pointer up', () => {
    const onChange = vi.fn();
    const onChangeEnd = vi.fn();
    render(
      <Slider
        label="Volume"
        max={100}
        min={0}
        onChange={onChange}
        onChangeEnd={onChangeEnd}
        value={50}
        valueDisplay="none"
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: 100, clientY: 10, pointerId: 1});
    fireEvent.pointerUp(track, {clientX: 100, clientY: 10, pointerId: 1});

    expect(onChange).toHaveBeenCalledWith(50);
    expect(onChangeEnd).toHaveBeenCalledWith(50);
  });

  it('rounds fractional steps during pointer interaction', () => {
    const onChange = vi.fn();
    const onChangeEnd = vi.fn();
    render(
      <ControlledSingleSlider
        label="Volume"
        max={1.05}
        min={0.05}
        onChange={onChange}
        onChangeEnd={onChangeEnd}
        step={0.1}
        value={0.05}
        valueDisplay="none"
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: 60, clientY: 10, pointerId: 1});
    fireEvent.pointerUp(track, {clientX: 60, clientY: 10, pointerId: 1});

    expect(onChange).toHaveBeenCalledWith(0.35);
    expect(onChangeEnd).toHaveBeenCalledWith(0.35);
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '0.35');
  });

  it('updates while dragging with pointerMove', () => {
    const onChange = vi.fn();
    render(
      <ControlledSingleSlider
        label="Volume"
        max={100}
        min={0}
        onChange={onChange}
        value={20}
        valueDisplay="none"
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: 40, clientY: 10, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 150, clientY: 10, pointerId: 1});

    expect(onChange).toHaveBeenNthCalledWith(1, 20);
    expect(onChange).toHaveBeenNthCalledWith(2, 75);
  });

  it('does not move focus to the thumb during pointer interaction', () => {
    render(
      <Slider label="Volume" onChange={noop} value={50} valueDisplay="none" />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: 100, clientY: 10, pointerId: 1});

    expect(screen.getByRole('slider')).not.toHaveFocus();
  });

  it('updates from vertical pointer interaction using inverted y-axis math', () => {
    const onChange = vi.fn();
    render(
      <ControlledSingleSlider
        label="Level"
        max={100}
        min={0}
        onChange={onChange}
        orientation="vertical"
        value={50}
        valueDisplay="none"
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {height: 200, width: 20});

    fireEvent.pointerDown(track, {clientX: 10, clientY: 150, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 10, clientY: 50, pointerId: 1});

    expect(onChange).toHaveBeenNthCalledWith(1, 25);
    expect(onChange).toHaveBeenNthCalledWith(2, 75);
  });

  it('updates the closest range thumb from pointer interaction', () => {
    const onChange = vi.fn();
    render(
      <ControlledRangeSlider
        label="Range"
        max={100}
        min={0}
        onChange={onChange}
        value={[20, 80]}
        valueDisplay="none"
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: 140, clientY: 10, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 120, clientY: 10, pointerId: 1});

    expect(onChange).toHaveBeenNthCalledWith(1, [20, 70]);
    expect(onChange).toHaveBeenNthCalledWith(2, [20, 60]);
  });

  it('shows tooltip content while dragging', () => {
    render(
      <Slider
        formatValue={value => `${value}%`}
        label="Volume"
        onChange={noop}
        value={50}
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: 100, clientY: 10, pointerId: 1});

    expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(
      '50%',
    );
  });

  it('keeps the tooltip visible while the thumb is pressed', async () => {
    render(
      <Slider
        formatValue={value => `${value}%`}
        label="Volume"
        onChange={noop}
        value={50}
      />,
    );

    const thumb = screen.getByRole('slider');
    const tooltip = screen.getByRole('tooltip', {hidden: true});

    fireEvent.mouseEnter(thumb);
    await waitFor(() => {
      expect(popoverOpenState.get(tooltip)).toBe(true);
    });

    fireEvent.pointerDown(thumb, {clientX: 100, clientY: 10, pointerId: 1});

    expect(popoverOpenState.get(tooltip)).toBe(true);
  });

  it('commits the pending value on pointer cancel', () => {
    const onChangeEnd = vi.fn();
    render(
      <ControlledSingleSlider
        label="Volume"
        max={100}
        min={0}
        onChangeEnd={onChangeEnd}
        value={20}
        valueDisplay="none"
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: 40, clientY: 10, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 160, clientY: 10, pointerId: 1});
    fireEvent.pointerCancel(track, {clientX: 160, clientY: 10, pointerId: 1});

    expect(onChangeEnd).toHaveBeenCalledWith(80);
  });

  it('clamps pointer values outside the track bounds', () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Volume"
        max={100}
        min={0}
        onChange={onChange}
        value={50}
        valueDisplay="none"
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: -100, clientY: 10, pointerId: 1});
    fireEvent.pointerUp(track, {clientX: -100, clientY: 10, pointerId: 1});
    fireEvent.pointerDown(track, {clientX: 300, clientY: 10, pointerId: 2});

    expect(onChange).toHaveBeenNthCalledWith(1, 0);
    expect(onChange).toHaveBeenNthCalledWith(2, 100);
  });

  it('uses raw pointer values when step is zero', () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Volume"
        max={100}
        min={0}
        onChange={onChange}
        step={0}
        value={50}
        valueDisplay="none"
      />,
    );

    const track = screen.getByTestId('slider-track-container');
    mockRect(track, {width: 200});

    fireEvent.pointerDown(track, {clientX: 67, clientY: 10, pointerId: 1});

    expect(onChange).toHaveBeenCalledWith(33.5);
  });

  it('snaps to clicked marks', () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Volume"
        marks={[{label: '100', value: 100}]}
        onChange={onChange}
        value={50}
        valueDisplay="none"
      />,
    );

    fireEvent.pointerDown(screen.getByTestId('slider-mark-label'), {
      clientX: 1,
      clientY: 10,
      pointerId: 1,
    });

    expect(onChange).toHaveBeenCalledWith(100);
  });

  describe('mark fill state', () => {
    const marks = [0, 25, 50, 75, 100].map(value => ({value}));

    function getFilledMarkValues(): number[] {
      return screen
        .getAllByTestId('slider-mark')
        .filter(mark => mark.hasAttribute('data-filled'))
        .map(mark => Number(mark.dataset.markValue));
    }

    it('fills marks from min through a single value, inclusive', () => {
      render(
        <Slider
          label="Volume"
          marks={marks}
          onChange={vi.fn()}
          value={50}
          valueDisplay="none"
        />,
      );

      expect(getFilledMarkValues()).toEqual([0, 25, 50]);
    });

    it('fills only marks within a range, including both endpoints', () => {
      render(
        <Slider
          label="Price"
          marks={marks}
          onChange={vi.fn()}
          value={[25, 75]}
          valueDisplay="none"
        />,
      );

      expect(getFilledMarkValues()).toEqual([25, 50, 75]);
    });

    it('fills marks the same way in vertical orientation', () => {
      render(
        <Slider
          label="Price"
          marks={marks}
          onChange={vi.fn()}
          orientation="vertical"
          value={[30, 100]}
          valueDisplay="none"
        />,
      );

      expect(getFilledMarkValues()).toEqual([50, 75, 100]);
    });

    it('respects a custom min when filling a single value', () => {
      render(
        <Slider
          label="Temperature"
          marks={[{value: -20}, {value: -10}, {value: 0}, {value: 10}]}
          max={10}
          min={-20}
          onChange={vi.fn()}
          value={-10}
          valueDisplay="none"
        />,
      );

      expect(getFilledMarkValues()).toEqual([-20, -10]);
    });

    it('updates filled marks when the value changes', async () => {
      const user = userEvent.setup();
      function Controlled(): React.JSX.Element {
        const [value, setValue] = useState<[number, number]>([25, 50]);
        return (
          <Slider
            label="Price"
            marks={marks}
            onChange={setValue}
            step={25}
            value={value}
            valueDisplay="none"
          />
        );
      }
      render(<Controlled />);

      expect(getFilledMarkValues()).toEqual([25, 50]);

      act(() => {
        screen.getByRole('slider', {name: 'Price, maximum value'}).focus();
      });
      await user.keyboard('{ArrowRight}');
      expect(getFilledMarkValues()).toEqual([25, 50, 75]);

      act(() => {
        screen.getByRole('slider', {name: 'Price, minimum value'}).focus();
      });
      await user.keyboard('{ArrowLeft}');
      expect(getFilledMarkValues()).toEqual([0, 25, 50, 75]);
    });
  });
});

describe('Slider empty values', () => {
  it('renders an empty mark label as if it were omitted', () => {
    expectSameMarkup(
      <Slider
        label="Volume"
        marks={[{label: '', value: 100}]}
        onChange={() => {}}
        value={50}
        valueDisplay="none"
      />,
      <Slider
        label="Volume"
        marks={[{value: 100}]}
        onChange={() => {}}
        value={50}
        valueDisplay="none"
      />,
    );
  });

  it('renders an empty status message as if it were omitted', () => {
    expectSameMarkup(
      <Slider
        label="Volume"
        onChange={() => {}}
        status={{message: '', type: 'error'}}
        value={50}
        valueDisplay="none"
      />,
      <Slider
        label="Volume"
        onChange={() => {}}
        status={{type: 'error'}}
        value={50}
        valueDisplay="none"
      />,
    );
  });
});
