'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Field,
  getNecessity,
  type FieldNecessity,
  type InputStatus,
} from 'components/Field';
import {getDescribedBy} from 'components/Field/inputUtils';
import {useFieldset} from 'components/Fieldset';
import {sliderRecipe} from 'components/Slider/Slider.recipe';
import {Tooltip} from 'components/Tooltip';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';
import {toPixelSize, type SizeValue} from 'internal/toPixelSize';
import {cx} from 'utils/cx';

export type SliderOrientation = 'horizontal' | 'vertical';
export type SliderValueDisplay = 'tooltip' | 'text' | 'none';

export interface SliderMark {
  /**
   * Text label rendered beside the mark.
   */
  label?: string;
  /**
   * Numeric position of the mark along the track.
   */
  value: number;
}

export type SliderBaseProps = {
  /**
   * Additional CSS class names applied to the field root.
   */
  className?: string;
  /**
   * Test ID applied to the field root.
   */
  'data-testid'?: string;
  /**
   * Supporting text displayed below the label.
   */
  description?: string;
  /**
   * Custom value formatter used for visible value text, tooltip content, and
   * `aria-valuetext`.
   */
  formatValue?: (value: number) => string;
  /**
   * HTML name attribute for native form submission. Range sliders submit one
   * entry per value.
   */
  htmlName?: string;
  /**
   * Whether the slider is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the value is displayed without allowing focus or interaction.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Field label.
   */
  label: string;
  /**
   * Content shown at the end of the label row, such as a link. It renders
   * outside the label, so it does not focus the control or change its
   * accessible name. It stays visible when `isLabelHidden` is true.
   */
  labelEnd?: ReactNode;
  /**
   * Help shown from an info button after the label (see `InfoTip`).
   */
  labelTooltip?: string;
  /**
   * Tick marks rendered along the track.
   */
  marks?: SliderMark[];
  /**
   * Maximum value.
   * @default 100
   */
  max?: number;
  /**
   * Minimum value.
   * @default 0
   */
  min?: number;
  /**
   * Slider orientation.
   * @default 'horizontal'
   */
  orientation?: SliderOrientation;
  /**
   * Ref forwarded to the field root.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Validation status displayed below the slider.
   */
  status?: InputStatus;
  /**
   * Step increment.
   * @default 1
   */
  step?: number;
  /**
   * Inline styles applied to the field root.
   */
  style?: CSSProperties;
  /**
   * How to display the current value.
   * @default 'tooltip'
   */
  valueDisplay?: SliderValueDisplay;
  /**
   * Slider width. Numbers are pixels, strings are used as-is.
   */
  width?: SizeValue;
} & FieldNecessity;

export type SliderSingleProps = SliderBaseProps & {
  /**
   * Called when the value changes during pointer or keyboard interaction.
   */
  onChange: (value: number) => void;
  /**
   * Called when pointer or keyboard interaction commits a value.
   */
  onChangeEnd?: (value: number) => void;
  /**
   * Current value.
   */
  value: number;
};

export type SliderRangeProps = SliderBaseProps & {
  /**
   * Minimum number of steps between range thumbs.
   * @default 0
   */
  minStepsBetweenThumbs?: number;
  /**
   * Called when the range changes during pointer or keyboard interaction.
   */
  onChange: (value: [number, number]) => void;
  /**
   * Called when pointer or keyboard interaction commits a range.
   */
  onChangeEnd?: (value: [number, number]) => void;
  /**
   * Current range.
   */
  value: [number, number];
};

export type SliderProps = SliderRangeProps | SliderSingleProps;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function getDecimalPlaces(value: number): number {
  const [coefficient, exponent = '0'] = value.toString().split('e');
  const decimalPlaces = coefficient.split('.')[1]?.length ?? 0;
  return Math.max(0, decimalPlaces - Number(exponent));
}

function roundToDecimalPlaces(value: number, decimalPlaces: number): number {
  const rounded = Number(value.toFixed(decimalPlaces));
  return rounded === 0 ? 0 : rounded;
}

function snapToStep(
  value: number,
  min: number,
  step: number,
  decimalPlaces: number,
): number {
  if (step <= 0) {
    return value;
  }
  const snapped = min + Math.round((value - min) / step) * step;
  return roundToDecimalPlaces(snapped, decimalPlaces);
}

function getPercent(value: number, min: number, max: number): number {
  if (max === min) {
    return 0;
  }
  return ((value - min) / (max - min)) * 100;
}

/**
 * Slider control for selecting a single value or a range.
 */
export function Slider({
  className,
  'data-testid': dataTestId,
  description,
  formatValue,
  htmlName,
  isDisabled: isDisabledFromProps = false,
  isReadOnly: isReadOnlyFromProps = false,
  isLabelHidden = false,
  isOptional,
  isRequired,
  label,
  labelEnd,
  labelTooltip,
  marks,
  max = 100,
  min = 0,
  orientation = 'horizontal',
  ref,
  status,
  step = 1,
  style,
  value,
  valueDisplay = 'tooltip',
  width,
  ...props
}: SliderProps): React.JSX.Element {
  const inputId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const pendingValuesRef = useRef<number[] | null>(null);
  const draggingThumbRef = useRef<number | null>(null);
  const fieldset = useFieldset();
  const isDisabled = isDisabledFromProps || fieldset?.isDisabled === true;
  const isReadOnly =
    !isDisabled && (isReadOnlyFromProps || fieldset?.isReadOnly === true);
  const isRange = Array.isArray(value);
  const isHorizontal = orientation === 'horizontal';
  const values = useMemo(() => (isRange ? value : [value]), [isRange, value]);
  const stepDecimalPlaces = useMemo(
    () => Math.max(getDecimalPlaces(min), getDecimalPlaces(step)),
    [min, step],
  );
  const onChange = props.onChange;
  const onChangeEnd = 'onChangeEnd' in props ? props.onChangeEnd : undefined;
  const minStepsBetweenThumbs =
    isRange && 'minStepsBetweenThumbs' in props
      ? (props.minStepsBetweenThumbs ?? 0)
      : 0;
  const descriptionID = isNonEmptyReactNode(description)
    ? `${inputId}-description`
    : undefined;
  const statusMessageID = isNonEmptyReactNode(status?.message)
    ? `${inputId}-status`
    : undefined;
  // `aria-required` is not supported on `role="slider"`, so the thumb is
  // described by the indicator that Field renders in the label.
  const necessityID =
    isOptional === true || isRequired === true
      ? `${inputId}-necessity`
      : undefined;
  const ariaDescribedBy = getDescribedBy(
    necessityID,
    descriptionID,
    statusMessageID,
  );

  useEffect(() => {
    pendingValuesRef.current = values;
  }, [values]);

  useEffect(() => {
    if (isReadOnly) {
      draggingThumbRef.current = null;
      trackRef.current
        ?.querySelectorAll<HTMLElement>('[role="slider"]')
        .forEach(thumb => thumb.blur());
    }
  }, [isReadOnly]);

  const displayValue = useCallback(
    (displayedValue: number): string =>
      formatValue == null
        ? String(displayedValue)
        : formatValue(displayedValue),
    [formatValue],
  );

  const getSnappedValue = useCallback(
    (newValue: number): number =>
      clamp(snapToStep(newValue, min, step, stepDecimalPlaces), min, max),
    [max, min, step, stepDecimalPlaces],
  );

  const getValueFromPosition = useCallback(
    (clientX: number, clientY: number): number => {
      const track = trackRef.current;
      if (track == null) {
        return min;
      }
      const rect = track.getBoundingClientRect();
      const rawPercent = isHorizontal
        ? (clientX - rect.left) / rect.width
        : 1 - (clientY - rect.top) / rect.height;
      const percent = clamp(rawPercent, 0, 1);
      const rawValue = min + percent * (max - min);
      return getSnappedValue(rawValue);
    },
    [getSnappedValue, isHorizontal, max, min],
  );

  const getClosestThumb = useCallback(
    (newValue: number): number => {
      if (!isRange) {
        return 0;
      }
      const [lower, upper] = values;
      return Math.abs(newValue - lower) <= Math.abs(newValue - upper) ? 0 : 1;
    },
    [isRange, values],
  );

  const getNextValues = useCallback(
    (thumbIndex: number, newValue: number): number[] => {
      const snapped = getSnappedValue(newValue);
      if (!isRange) {
        return [snapped];
      }

      const nextValues = [...values] as [number, number];
      nextValues[thumbIndex] = snapped;
      const minGap = minStepsBetweenThumbs * step;
      if (thumbIndex === 0) {
        nextValues[0] = Math.min(nextValues[0], nextValues[1] - minGap);
      } else {
        nextValues[1] = Math.max(nextValues[1], nextValues[0] + minGap);
      }
      nextValues[thumbIndex] = roundToDecimalPlaces(
        nextValues[thumbIndex],
        stepDecimalPlaces,
      );
      nextValues[0] = clamp(nextValues[0], min, max);
      nextValues[1] = clamp(nextValues[1], min, max);
      return nextValues;
    },
    [
      getSnappedValue,
      isRange,
      max,
      min,
      minStepsBetweenThumbs,
      step,
      stepDecimalPlaces,
      values,
    ],
  );

  const emitChange = useCallback(
    (nextValues: number[]) => {
      pendingValuesRef.current = nextValues;
      if (isRange) {
        (onChange as SliderRangeProps['onChange'])(
          nextValues as [number, number],
        );
      } else {
        (onChange as SliderSingleProps['onChange'])(nextValues[0]);
      }
    },
    [isRange, onChange],
  );

  const emitChangeEnd = useCallback(
    (nextValues: number[]) => {
      if (isRange) {
        (onChangeEnd as SliderRangeProps['onChangeEnd'])?.(
          nextValues as [number, number],
        );
      } else {
        (onChangeEnd as SliderSingleProps['onChangeEnd'])?.(nextValues[0]);
      }
    },
    [isRange, onChangeEnd],
  );

  const updateValue = useCallback(
    (thumbIndex: number, newValue: number): number[] | null => {
      if (isDisabled || isReadOnly) {
        return null;
      }
      const nextValues = getNextValues(thumbIndex, newValue);
      emitChange(nextValues);
      return nextValues;
    },
    [isDisabled, isReadOnly, emitChange, getNextValues],
  );

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (isDisabled || isReadOnly) {
        if (isReadOnly) {
          event.preventDefault();
        }
        return;
      }
      event.preventDefault();
      const markElement = (event.target as HTMLElement).closest<HTMLElement>(
        '[data-mark-value]',
      );
      const newValue =
        markElement == null
          ? getValueFromPosition(event.clientX, event.clientY)
          : Number(markElement.dataset.markValue);
      const thumbIndex = getClosestThumb(newValue);
      draggingThumbRef.current = thumbIndex;
      updateValue(thumbIndex, newValue);

      if (typeof event.currentTarget.setPointerCapture === 'function') {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    },
    [
      isDisabled,
      isReadOnly,
      getClosestThumb,
      getValueFromPosition,
      updateValue,
    ],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (draggingThumbRef.current == null || isDisabled || isReadOnly) {
        return;
      }
      updateValue(
        draggingThumbRef.current,
        getValueFromPosition(event.clientX, event.clientY),
      );
    },
    [isDisabled, isReadOnly, getValueFromPosition, updateValue],
  );

  const handlePointerUp = useCallback(() => {
    if (draggingThumbRef.current == null || isDisabled || isReadOnly) {
      draggingThumbRef.current = null;
      return;
    }
    draggingThumbRef.current = null;
    emitChangeEnd(pendingValuesRef.current ?? values);
  }, [isDisabled, isReadOnly, emitChangeEnd, values]);

  const handleKeyDown = useCallback(
    (thumbIndex: number, event: KeyboardEvent<HTMLDivElement>) => {
      if (isDisabled || isReadOnly) {
        return;
      }

      const currentValue = values[thumbIndex];
      let nextValue: number;
      switch (event.key) {
        case 'ArrowDown':
        case 'ArrowLeft':
          nextValue = currentValue - step;
          break;
        case 'ArrowRight':
        case 'ArrowUp':
          nextValue = currentValue + step;
          break;
        case 'End':
          nextValue = max;
          break;
        case 'Home':
          nextValue = min;
          break;
        case 'PageDown':
          nextValue = currentValue - step * 10;
          break;
        case 'PageUp':
          nextValue = currentValue + step * 10;
          break;
        default:
          return;
      }

      event.preventDefault();
      const nextValues = getNextValues(thumbIndex, nextValue);
      emitChange(nextValues);
      emitChangeEnd(nextValues);
    },
    [
      emitChange,
      emitChangeEnd,
      getNextValues,
      isDisabled,
      isReadOnly,
      max,
      min,
      step,
      values,
    ],
  );

  const filledStyle: CSSProperties = (() => {
    if (isRange) {
      const [lower, upper] = values;
      const lowerPercent = getPercent(lower, min, max);
      const upperPercent = getPercent(upper, min, max);
      return isHorizontal
        ? {left: `${lowerPercent}%`, width: `${upperPercent - lowerPercent}%`}
        : {
            bottom: `${lowerPercent}%`,
            height: `${upperPercent - lowerPercent}%`,
          };
    }
    const percent = getPercent(values[0], min, max);
    return isHorizontal
      ? {left: '0%', width: `${percent}%`}
      : {bottom: '0%', height: `${percent}%`};
  })();

  // Marks take the color of the rail segment they sit on. The filled interval
  // is inclusive at both ends: [min, value] for a single value, and
  // [lower, upper] for a range.
  const filledStart = isRange ? values[0] : min;
  const filledEnd = isRange ? values[1] : values[0];

  const classes = sliderRecipe({
    orientation,
    isDisabled: isDisabled || undefined,
    isReadOnly: isReadOnly || undefined,
  });

  const textDisplay =
    valueDisplay === 'text' ? (
      <span className={classes.textValue}>
        {isRange
          ? `${displayValue(values[0])} - ${displayValue(values[1])}`
          : displayValue(values[0])}
      </span>
    ) : null;

  const necessity = getNecessity(isOptional, isRequired);
  const rootStyle: CSSProperties | undefined =
    width == null ? style : {width: toPixelSize(width), ...style};

  return (
    <Field
      className={cx(className, classes.field)}
      data-testid={dataTestId}
      description={description}
      descriptionID={descriptionID}
      inputId={inputId}
      isDisabled={isDisabled}
      isLabelHidden={isLabelHidden}
      isReadOnly={isReadOnly}
      {...necessity}
      label={label}
      labelAs="span"
      labelEnd={labelEnd}
      labelTooltip={labelTooltip}
      ref={ref}
      status={
        status == null ? undefined : {...status, messageID: statusMessageID}
      }
      statusVariant="detached"
      style={rootStyle}>
      {htmlName == null
        ? null
        : values.map((currentValue, index) => (
            <input
              disabled={isDisabled}
              key={isRange ? (index === 0 ? 'minimum' : 'maximum') : 'value'}
              name={htmlName}
              type="hidden"
              value={currentValue}
            />
          ))}
      <div className={classes.row}>
        <div
          aria-label={isRange ? label : undefined}
          className={classes.trackContainer}
          data-testid="slider-track-container"
          onPointerCancel={handlePointerUp}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          ref={trackRef}
          role={isRange ? 'group' : undefined}>
          <div aria-hidden="true" className={classes.track} />
          <div
            aria-hidden="true"
            className={classes.filledTrack}
            style={filledStyle}
          />
          {marks == null ? null : (
            <div aria-hidden="true" className={classes.marksContainer}>
              {marks.map(mark => {
                const percent = getPercent(mark.value, min, max);
                const markStyle = isHorizontal
                  ? {left: `${percent}%`}
                  : {bottom: `${percent}%`};
                return (
                  <div key={mark.value}>
                    <div
                      className={classes.mark}
                      data-filled={
                        (mark.value >= filledStart &&
                          mark.value <= filledEnd) ||
                        undefined
                      }
                      data-mark-value={mark.value}
                      data-testid="slider-mark"
                      style={markStyle}
                    />
                    {isNonEmptyReactNode(mark.label) ? (
                      <span
                        className={classes.markLabel}
                        data-mark-value={mark.value}
                        data-testid="slider-mark-label"
                        style={markStyle}>
                        {mark.label}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
          {values.map((currentValue, thumbIndex) => {
            const percent = getPercent(currentValue, min, max);
            const thumbStyle = isHorizontal
              ? {left: `${percent}%`}
              : {bottom: `${percent}%`, left: '50%'};
            const thumbLabel = isRange
              ? thumbIndex === 0
                ? `${label}, minimum value`
                : `${label}, maximum value`
              : label;
            const thumbKey = isRange
              ? thumbIndex === 0
                ? 'minimum'
                : 'maximum'
              : 'value';
            const thumb = (
              <div
                aria-describedby={ariaDescribedBy}
                aria-disabled={isDisabled || undefined}
                aria-invalid={status?.type === 'error' || undefined}
                aria-label={thumbLabel}
                aria-orientation={orientation}
                aria-readonly={isReadOnly || undefined}
                aria-valuemax={max}
                aria-valuemin={min}
                aria-valuenow={currentValue}
                aria-valuetext={
                  formatValue == null ? undefined : formatValue(currentValue)
                }
                className={classes.thumb}
                id={!isRange || thumbIndex === 0 ? inputId : undefined}
                key={thumbKey}
                onFocus={event => {
                  if (isReadOnly) {
                    event.currentTarget.blur();
                  }
                }}
                onKeyDown={event => handleKeyDown(thumbIndex, event)}
                role="slider"
                style={thumbStyle}
                tabIndex={isDisabled || isReadOnly ? -1 : 0}
              />
            );

            if (valueDisplay !== 'tooltip') {
              return thumb;
            }

            return (
              <Tooltip
                content={displayValue(currentValue)}
                delay={0}
                focusTrigger="always"
                isHiddenOnPress={false}
                key={thumbKey}
                placement={isHorizontal ? 'above' : 'start'}>
                {thumb}
              </Tooltip>
            );
          })}
        </div>
        {textDisplay}
      </div>
    </Field>
  );
}

Slider.displayName = 'Slider';
