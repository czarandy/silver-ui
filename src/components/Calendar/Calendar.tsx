'use client';

import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from 'react';
import {Button} from 'components/Button';
import {calendarRecipe} from 'components/Calendar/Calendar.recipe';
import {useIsTopLayer} from 'internal/LayerContext';
import {LogicalChevronEnd, LogicalChevronStart} from 'internal/LogicalChevron';
import type {DateRange, DayOfWeek} from 'internal/dateTypes';
import {
  DATE_FORMAT_MONTH_YEAR,
  DATE_FORMAT_WITH_WEEKDAY,
  getDaysInMonth,
  plainDateCreate,
  plainDateDayOfWeek,
  plainDateFormat,
  plainDateGetWeekNumber,
  plainDateIsAfter,
  plainDateIsBefore,
  plainDateIsEqual,
  plainDateIsInRange,
  plainDateToday,
  type PlainDate,
} from 'internal/plainDate';
import {Temporal} from 'internal/temporal';
import {getBrowserTimezoneID} from 'internal/time';
import {useGridFocus} from 'internal/useGridFocus';
import {cx} from 'utils/cx';

const styles = calendarRecipe();

const outsideDayCellClass = styles.cell;

const getIsDisabledGridCell = (cell: HTMLElement): boolean =>
  cell.matches(':disabled, [data-range-span-disabled="true"]');

export type {DateRange, DayOfWeek} from 'internal/dateTypes';

export interface CalendarHandle {
  navigateTo: (date: PlainDate) => void;
}

interface CalendarBaseProps {
  /**
   * Additional CSS class names applied to the root element.
   */
  className?: string;
  /**
   * Test ID applied to the root element.
   */
  'data-testid'?: string;
  /**
   * Returns true for dates that should be disabled.
   */
  getIsDateDisabled?: (date: PlainDate) => boolean;
  /**
   * Whether to move focus into the day grid — onto the selected date or range
   * start, otherwise today or the first enabled day. Focus is reapplied
   * when this transitions to `true`, so an open state focuses the grid each
   * time the calendar opens.
   * @default false
   */
  hasAutoFocus?: boolean;
  /**
   * Whether to show outside-month days.
   * @default true
   */
  hasOutsideDays?: boolean;
  /**
   * Whether month grids use only needed rows rather than a fixed six rows.
   * @default false
   */
  hasVariableRowCount?: boolean;
  /**
   * Whether to show ISO week numbers.
   * @default false
   */
  hasWeekNumbers?: boolean;
  /**
   * Maximum selectable date.
   */
  max?: PlainDate;
  /**
   * Minimum selectable date.
   */
  min?: PlainDate;
  /**
   * Number of months displayed.
   * @default 1
   */
  numberOfMonths?: 1 | 2;
  /**
   * Called when the visible month changes. Passing this alongside `viewDate`
   * puts the visible month in controlled mode: the calendar stops tracking the
   * month itself and renders whatever `viewDate` you feed back here.
   */
  onViewDateChange?: (viewDate: PlainDate) => void;
  /**
   * Ref exposing imperative calendar navigation.
   */
  ref?: Ref<CalendarHandle>;
  /**
   * Inline styles applied to the root element.
   */
  style?: CSSProperties;
  /**
   * Timezone used to determine today's date.
   * @default browser timezone
   */
  timezoneID?: string;
  /**
   * The visible month. On its own this is just the initial month to display;
   * the calendar then tracks the month internally. Pass `onViewDateChange` as
   * well to make the visible month controlled, where `viewDate` is the source
   * of truth on every render.
   */
  viewDate?: PlainDate;
  /**
   * First day of week, where 0 is Sunday.
   * @default 0
   */
  weekStartsOn?: DayOfWeek;
}

interface CalendarSingleProps extends CalendarBaseProps {
  /**
   * Default selected date for uncontrolled usage.
   */
  defaultValue?: PlainDate;
  /**
   * Range span constraints are only available in range mode.
   */
  maxRangeSpan?: never;
  /**
   * Range span constraints are only available in range mode.
   */
  minRangeSpan?: never;
  /**
   * Selection mode. Defaults to 'single'.
   */
  mode?: 'single';
  /**
   * Called when the selected date changes.
   */
  onChange: (value: PlainDate) => void;
  /**
   * Controlled selected date.
   */
  value?: PlainDate;
}

interface CalendarRangeProps extends CalendarBaseProps {
  /**
   * Default selected range for uncontrolled usage.
   */
  defaultValue?: DateRange;
  /**
   * Maximum duration between the selected range start and end. Must be a
   * non-negative, date-based Temporal duration.
   */
  maxRangeSpan?: Temporal.Duration;
  /**
   * Minimum duration between the selected range start and end. Must be a
   * non-negative, date-based Temporal duration.
   */
  minRangeSpan?: Temporal.Duration;
  /**
   * Selection mode set to 'range'.
   */
  mode: 'range';
  /**
   * Called when the selected date range changes.
   */
  onChange: (value: DateRange) => void;
  /**
   * Controlled selected date range.
   */
  value?: DateRange;
}

export type CalendarProps = CalendarSingleProps | CalendarRangeProps;

interface CalendarDay {
  date: PlainDate;
  dayNumber: number;
  isOutside: boolean;
}

function generateCalendarDays({
  year,
  month,
  weekStartsOn,
  hasVariableRowCount,
}: {
  hasVariableRowCount: boolean;
  month: number;
  weekStartsOn: DayOfWeek;
  year: number;
}): {dayNames: string[]; weeks: CalendarDay[][]} {
  const names = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const dayNames = Array.from({length: 7}, (_, index) => {
    return names[(index + weekStartsOn) % 7];
  });
  const daysInMonth = getDaysInMonth(year, month);
  const firstOfMonth = plainDateCreate(year, month, 1);
  let startOffset = plainDateDayOfWeek(firstOfMonth) - weekStartsOn;
  if (startOffset < 0) {
    startOffset += 7;
  }

  const totalDays = daysInMonth + startOffset;
  const totalRows = hasVariableRowCount ? Math.ceil(totalDays / 7) : 6;
  const days = Array.from({length: totalRows * 7}, (_, index) => {
    const dayOffset = index - startOffset + 1;
    const isOutside = dayOffset < 1 || dayOffset > daysInMonth;
    const date = isOutside
      ? firstOfMonth.add({days: dayOffset - 1})
      : plainDateCreate(year, month, dayOffset);

    return {
      date,
      dayNumber: date.day,
      isOutside,
    };
  });

  const weeks: CalendarDay[][] = [];
  for (let index = 0; index < days.length; index += 7) {
    weeks.push(days.slice(index, index + 7));
  }

  return {dayNames, weeks};
}

function checkDateDisabled(
  date: PlainDate,
  options: {
    getIsDateDisabled?: (date: PlainDate) => boolean;
    max?: PlainDate;
    min?: PlainDate;
    rangeSpanBounds: RangeSpanBounds | null;
  },
): boolean {
  if (options.min != null && plainDateIsBefore(date, options.min)) {
    return true;
  }

  if (options.max != null && plainDateIsAfter(date, options.max)) {
    return true;
  }

  const {rangeSpanBounds} = options;
  if (rangeSpanBounds != null) {
    const {maximum, minimum} = rangeSpanBounds;
    if (
      minimum != null &&
      plainDateIsAfter(date, minimum.start) &&
      plainDateIsBefore(date, minimum.end)
    ) {
      return true;
    }

    if (
      maximum != null &&
      (plainDateIsBefore(date, maximum.start) ||
        plainDateIsAfter(date, maximum.end))
    ) {
      return true;
    }
  }

  return options.getIsDateDisabled?.(date) ?? false;
}

interface RangeSpanBounds {
  maximum: {end: PlainDate; start: PlainDate} | null;
  minimum: {end: PlainDate; start: PlainDate} | null;
}

function getRangeSpanBounds(
  selectionStart: PlainDate | null,
  minRangeSpan?: Temporal.Duration,
  maxRangeSpan?: Temporal.Duration,
): RangeSpanBounds | null {
  if (selectionStart == null) {
    return null;
  }

  if (minRangeSpan != null && minRangeSpan.sign < 0) {
    throw new RangeError('minRangeSpan must be non-negative');
  }
  if (maxRangeSpan != null && maxRangeSpan.sign < 0) {
    throw new RangeError('maxRangeSpan must be non-negative');
  }

  return {
    maximum:
      maxRangeSpan == null
        ? null
        : {
            start: selectionStart.subtract(maxRangeSpan),
            end: selectionStart.add(maxRangeSpan),
          },
    minimum:
      minRangeSpan == null
        ? null
        : {
            start: selectionStart.subtract(minRangeSpan),
            end: selectionStart.add(minRangeSpan),
          },
  };
}

function getSelectedTabDate(
  months: PlainDate[],
  selected: PlainDate | null,
  today: PlainDate,
  isDisabled: (date: PlainDate) => boolean,
): PlainDate | null {
  for (const candidate of [selected, today]) {
    if (
      candidate != null &&
      months.some(
        month =>
          month.year === candidate.year && month.month === candidate.month,
      ) &&
      !isDisabled(candidate)
    ) {
      return candidate;
    }
  }
  for (const month of months) {
    for (let day = 1; day <= month.daysInMonth; day++) {
      const date = month.with({day});
      if (!isDisabled(date)) {
        return date;
      }
    }
  }
  return null;
}

/**
 * A date picker calendar supporting single date and date range selection.
 */
export function Calendar({
  className,
  'data-testid': dataTestId,
  defaultValue,
  getIsDateDisabled: getIsDateDisabledProp,
  hasAutoFocus = false,
  hasOutsideDays = true,
  hasVariableRowCount = false,
  hasWeekNumbers = false,
  max,
  maxRangeSpan,
  min,
  minRangeSpan,
  mode = 'single',
  numberOfMonths: numberOfMonthsFromProps = 1,
  onChange,
  onViewDateChange,
  ref,
  style,
  timezoneID: timezoneIDFromProps,
  value: valueFromProps,
  viewDate: viewDateFromProps,
  weekStartsOn = 0,
}: CalendarProps): React.JSX.Element {
  const timezoneID = timezoneIDFromProps ?? getBrowserTimezoneID();
  const today = useMemo(() => plainDateToday(timezoneID), [timezoneID]);
  const [internalValue, setInternalValue] = useState<
    DateRange | PlainDate | undefined
  >(defaultValue);
  const [rangeSelectionStart, setRangeSelectionStart] =
    useState<PlainDate | null>(null);
  const [hoveredDate, setHoveredDate] = useState<PlainDate | null>(null);
  const [pendingFocus, setPendingFocus] = useState<PlainDate | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const value = valueFromProps ?? internalValue;
  const isViewDateControlled =
    viewDateFromProps != null && onViewDateChange != null;
  const [internalViewDate, setInternalViewDate] = useState(() => {
    if (viewDateFromProps != null) {
      return viewDateFromProps;
    }

    if (value != null && 'year' in value) {
      return value;
    }

    if (value != null && 'start' in value) {
      return value.start;
    }

    return today;
  });
  const viewDate = isViewDateControlled ? viewDateFromProps : internalViewDate;
  const baseMonth = useMemo(() => viewDate.with({day: 1}), [viewDate]);
  const numberOfMonths = numberOfMonthsFromProps === 2 ? 2 : 1;
  const visibleMonths = useMemo(
    () =>
      Array.from({length: numberOfMonths}, (_, index) =>
        baseMonth.add({months: index}),
      ),
    [baseMonth, numberOfMonths],
  );
  const rangeSpanBounds = useMemo(
    () => getRangeSpanBounds(rangeSelectionStart, minRangeSpan, maxRangeSpan),
    [maxRangeSpan, minRangeSpan, rangeSelectionStart],
  );
  const isDisabled = useCallback(
    (date: PlainDate) =>
      checkDateDisabled(date, {
        min,
        max,
        getIsDateDisabled: getIsDateDisabledProp,
        rangeSpanBounds,
      }),
    [getIsDateDisabledProp, max, min, rangeSpanBounds],
  );

  // Both grids share a single tab stop, including while choosing a range end.
  const tabbableDate = useMemo(
    () =>
      getSelectedTabDate(
        visibleMonths,
        rangeSelectionStart ??
          (value != null && 'start' in value ? value.start : value) ??
          null,
        today,
        isDisabled,
      ),
    [visibleMonths, rangeSelectionStart, value, today, isDisabled],
  );
  const monthYearLabel = useMemo(
    () =>
      visibleMonths
        .map(month => plainDateFormat(month, DATE_FORMAT_MONTH_YEAR))
        .join(' - '),
    [visibleMonths],
  );

  const canNavigatePrevious =
    min == null || plainDateIsBefore(min.with({day: 1}), baseMonth);
  const lastVisibleMonth = visibleMonths.at(-1) ?? baseMonth;
  const canNavigateNext =
    max == null || plainDateIsAfter(max.with({day: 1}), lastVisibleMonth);

  const showMonth = useCallback(
    (nextMonth: PlainDate, nextFocus?: PlainDate) => {
      if (nextFocus != null) {
        setPendingFocus(nextFocus);
      }

      if (plainDateIsEqual(nextMonth, baseMonth)) {
        return;
      }

      onViewDateChange?.(nextMonth);
      if (!isViewDateControlled) {
        setInternalViewDate(nextMonth);
      }
    },
    [baseMonth, isViewDateControlled, onViewDateChange],
  );

  const navigateMonth = useCallback(
    (delta: number, nextFocus?: PlainDate) =>
      showMonth(baseMonth.add({months: delta}), nextFocus),
    [baseMonth, showMonth],
  );

  // Shift+PageUp/PageDown move to the same day a year away, per the WAI-ARIA
  // date picker pattern; Temporal's default `constrain` overflow turns Feb 29
  // into Feb 28. A target past min/max clamps to that bound. The view shifts by
  // as many months as focus moves, so the focused day keeps its position in a
  // two-month view, then is held between the min and max months so paging
  // never reveals a month with nothing enabled.
  const navigateYear = useCallback(
    (focusedDate: PlainDate, years: number) => {
      let nextFocus = focusedDate.add({years});
      if (min != null && plainDateIsBefore(nextFocus, min)) {
        nextFocus = min;
      }
      if (max != null && plainDateIsAfter(nextFocus, max)) {
        nextFocus = max;
      }

      const monthDelta =
        (nextFocus.year - focusedDate.year) * 12 +
        (nextFocus.month - focusedDate.month);
      let nextMonth = baseMonth.add({months: monthDelta});
      const latestMonth = max
        ?.with({day: 1})
        .subtract({months: numberOfMonths - 1});
      if (latestMonth != null && plainDateIsAfter(nextMonth, latestMonth)) {
        nextMonth = latestMonth;
      }
      const earliestMonth = min?.with({day: 1});
      if (
        earliestMonth != null &&
        plainDateIsBefore(nextMonth, earliestMonth)
      ) {
        nextMonth = earliestMonth;
      }

      showMonth(nextMonth, nextFocus);
    },
    [baseMonth, max, min, numberOfMonths, showMonth],
  );

  useImperativeHandle(
    ref,
    () => ({
      navigateTo: date => {
        onViewDateChange?.(date);
        if (!isViewDateControlled) {
          setInternalViewDate(date);
        }
      },
    }),
    [isViewDateControlled, onViewDateChange],
  );

  // When focus is requested, move it to the grid cell that holds the roving
  // tabindex — the selected date if visible and enabled, otherwise today,
  // otherwise the first enabled day — per the WAI-ARIA date picker pattern.
  // Driving `hasAutoFocus` from an open state re-focuses each time it opens.
  useEffect(() => {
    if (!hasAutoFocus) {
      return;
    }

    rootRef.current
      ?.querySelector<HTMLButtonElement>('[data-date][tabindex="0"]')
      ?.focus();
  }, [hasAutoFocus]);

  const handleDayClick = useCallback(
    (date: PlainDate) => {
      if (mode === 'single') {
        setInternalValue(date);
        (onChange as CalendarSingleProps['onChange'])(date);
        return;
      }

      if (rangeSelectionStart == null) {
        setRangeSelectionStart(date);
        return;
      }

      const range = plainDateIsBefore(date, rangeSelectionStart)
        ? {start: date, end: rangeSelectionStart}
        : {start: rangeSelectionStart, end: date};
      setInternalValue(range);
      setRangeSelectionStart(null);
      (onChange as CalendarRangeProps['onChange'])(range);
    },
    [mode, onChange, rangeSelectionStart],
  );

  const handleNavigateNext = useCallback(
    (nextFocus: PlainDate) => navigateMonth(1, nextFocus),
    [navigateMonth],
  );

  const handleNavigatePrevious = useCallback(
    (nextFocus: PlainDate) => navigateMonth(-1, nextFocus),
    [navigateMonth],
  );

  const handlePendingFocusHandled = useCallback(
    () => setPendingFocus(null),
    [],
  );

  // Two visible months can both show a day at their shared edge, so only the
  // day's own month focuses it. A day in neither month is focused wherever it
  // appears as an outside day.
  const pendingFocusMonth = pendingFocus?.with({day: 1});
  const isPendingFocusMonthVisible =
    pendingFocusMonth != null &&
    visibleMonths.some(month => plainDateIsEqual(month, pendingFocusMonth));

  const isTopLayer = useIsTopLayer();

  return (
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions
    <div
      className={cx(styles.root, className)}
      data-testid={dataTestId}
      onKeyDown={event => {
        if (
          mode === 'range' &&
          rangeSelectionStart != null &&
          event.key === 'Escape' &&
          isTopLayer()
        ) {
          setRangeSelectionStart(null);
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      ref={rootRef}
      style={style}>
      <div className={styles.header}>
        <Button
          icon={LogicalChevronStart}
          isDisabled={!canNavigatePrevious}
          isIconOnly
          label="Previous month"
          onClick={() => navigateMonth(-1)}
          size="sm"
          variant="ghost"
        />
        <span className={styles.monthYear}>{monthYearLabel}</span>
        <Button
          icon={LogicalChevronEnd}
          isDisabled={!canNavigateNext}
          isIconOnly
          label="Next month"
          onClick={() => navigateMonth(1)}
          size="sm"
          variant="ghost"
        />
      </div>
      <div className={styles.months}>
        {visibleMonths.map(month => (
          <MonthGrid
            getIsDisabled={isDisabled}
            hasOutsideDays={hasOutsideDays}
            hasVariableRowCount={hasVariableRowCount}
            hasWeekNumbers={hasWeekNumbers}
            hoveredDate={hoveredDate}
            key={month.toString()}
            mode={mode}
            month={month}
            onDayClick={handleDayClick}
            onDayHover={setHoveredDate}
            onNavigateNext={handleNavigateNext}
            onNavigatePrevious={handleNavigatePrevious}
            onNavigateYear={navigateYear}
            onPendingFocusHandled={handlePendingFocusHandled}
            pendingFocus={
              pendingFocusMonth != null &&
              isPendingFocusMonthVisible &&
              !plainDateIsEqual(month, pendingFocusMonth)
                ? null
                : pendingFocus
            }
            rangeSelectionStart={rangeSelectionStart}
            tabbableDate={tabbableDate}
            today={today}
            value={value}
            weekStartsOn={weekStartsOn}
          />
        ))}
      </div>
    </div>
  );
}

interface MonthGridProps {
  getIsDisabled: (date: PlainDate) => boolean;
  hasOutsideDays: boolean;
  hasVariableRowCount: boolean;
  hasWeekNumbers: boolean;
  hoveredDate: PlainDate | null;
  mode: 'single' | 'range';
  month: PlainDate;
  onDayClick: (date: PlainDate) => void;
  onDayHover: (date: PlainDate | null) => void;
  onNavigateNext: (nextFocus: PlainDate) => void;
  onNavigatePrevious: (nextFocus: PlainDate) => void;
  onNavigateYear: (focusedDate: PlainDate, years: number) => void;
  onPendingFocusHandled: () => void;
  pendingFocus: PlainDate | null;
  rangeSelectionStart: PlainDate | null;
  tabbableDate: PlainDate | null;
  today: PlainDate;
  value: DateRange | PlainDate | undefined;
  weekStartsOn: DayOfWeek;
}

const MonthGrid = memo(function MonthGrid({
  month,
  value,
  mode,
  rangeSelectionStart,
  hoveredDate,
  getIsDisabled: isDisabled,
  tabbableDate,
  hasOutsideDays,
  hasWeekNumbers,
  hasVariableRowCount,
  weekStartsOn,
  onDayClick,
  onDayHover,
  today,
  onNavigatePrevious,
  onNavigateNext,
  onNavigateYear,
  pendingFocus,
  onPendingFocusHandled,
}: MonthGridProps): React.JSX.Element {
  const {dayNames, weeks} = useMemo(
    () =>
      generateCalendarDays({
        year: month.year,
        month: month.month,
        weekStartsOn,
        hasVariableRowCount,
      }),
    [hasVariableRowCount, month.month, month.year, weekStartsOn],
  );
  const selectedDate = value != null && 'year' in value ? value : null;
  const getFocusedDate = useCallback((): PlainDate | null => {
    const activeElement = document.activeElement as HTMLElement | null;
    const date = activeElement?.dataset.date;
    return date == null ? null : Temporal.PlainDate.from(date);
  }, []);

  const {gridRef, handleKeyDown} = useGridFocus<HTMLDivElement>({
    columns: 7,
    cellSelector: 'button',
    getIsCellDisabled: getIsDisabledGridCell,
    onNavigateBefore: (_column, offset) => {
      const focusedDate = getFocusedDate();
      if (focusedDate != null) {
        onNavigatePrevious(focusedDate.subtract({days: offset}));
      }
    },
    onNavigateAfter: (_column, offset) => {
      const focusedDate = getFocusedDate();
      if (focusedDate != null) {
        onNavigateNext(focusedDate.add({days: offset}));
      }
    },
    // Page keys move a whole month, keeping the same day. Temporal's default
    // `constrain` overflow clamps to the month's last day (e.g. Jan 31 -> Feb 28).
    // With Shift held they move a whole year instead.
    onPageUp: event => {
      const focusedDate = getFocusedDate();
      if (focusedDate == null) {
        return;
      }
      if (event.shiftKey) {
        onNavigateYear(focusedDate, -1);
      } else {
        onNavigatePrevious(focusedDate.subtract({months: 1}));
      }
    },
    onPageDown: event => {
      const focusedDate = getFocusedDate();
      if (focusedDate == null) {
        return;
      }
      if (event.shiftKey) {
        onNavigateYear(focusedDate, 1);
      } else {
        onNavigateNext(focusedDate.add({months: 1}));
      }
    },
  });

  // Keyboard navigation that crosses a month boundary sets `pendingFocus` and
  // changes the visible month in the same update. We can't focus the target day
  // imperatively at that point because its cell doesn't exist yet — it only
  // renders after the new month commits (and with a controlled `viewDate`, that
  // render is driven by the parent, so its timing isn't ours to know). Deferring
  // to this effect runs the focus once the new month's cells are in the DOM.
  useEffect(() => {
    if (pendingFocus == null || gridRef.current == null) {
      return;
    }

    const button = gridRef.current.querySelector<HTMLButtonElement>(
      `button[data-date="${pendingFocus.toString()}"]`,
    );
    button?.focus();
    onPendingFocusHandled();
  }, [gridRef, onPendingFocusHandled, pendingFocus]);

  let rangeStart: PlainDate | null = null;
  let rangeEnd: PlainDate | null = null;
  if (mode === 'range' && value != null && 'start' in value) {
    rangeStart = value.start;
    rangeEnd = value.end;
  }
  if (rangeSelectionStart != null) {
    rangeStart = rangeSelectionStart;
    rangeEnd = rangeSelectionStart;
  }

  let previewStart: PlainDate | null = null;
  let previewEnd: PlainDate | null = null;
  if (mode === 'range' && rangeSelectionStart != null && hoveredDate != null) {
    if (!plainDateIsEqual(rangeSelectionStart, hoveredDate)) {
      previewStart = plainDateIsBefore(hoveredDate, rangeSelectionStart)
        ? hoveredDate
        : rangeSelectionStart;
      previewEnd = plainDateIsBefore(hoveredDate, rangeSelectionStart)
        ? rangeSelectionStart
        : hoveredDate;
    }
  }

  const isSelectingRange = mode === 'range' && rangeSelectionStart != null;

  const styles = calendarRecipe({hasWeekNumbers});

  return (
    <div className={styles.monthGrid}>
      <div className={styles.weekHeader}>
        {hasWeekNumbers ? <div className={styles.dayName} /> : null}
        {dayNames.map(dayName => (
          <div className={styles.dayName} key={dayName} role="columnheader">
            {dayName}
          </div>
        ))}
      </div>
      <div
        aria-label={plainDateFormat(month, DATE_FORMAT_MONTH_YEAR)}
        className={styles.daysGrid}
        onKeyDown={handleKeyDown}
        ref={gridRef}
        role="grid"
        tabIndex={-1}>
        {weeks.map(week => {
          const weekDate =
            week.find(day => !day.isOutside)?.date ?? week[0].date;
          const disabledDays = week.map(day => isDisabled(day.date));
          return (
            <div
              className={styles.weekRow}
              key={week[0].date.toString()}
              role="row">
              {hasWeekNumbers ? (
                <div className={styles.weekNumber}>
                  {plainDateGetWeekNumber(weekDate)}
                </div>
              ) : null}
              {week.map((day, dayIndex) => {
                return (
                  <DayCell
                    day={day}
                    dayIndex={dayIndex}
                    hasOutsideDays={hasOutsideDays}
                    isDisabled={disabledDays[dayIndex]}
                    isNextDayUnavailable={
                      dayIndex < 6 &&
                      (week[dayIndex + 1].isOutside ||
                        disabledDays[dayIndex + 1])
                    }
                    isPreviousDayUnavailable={
                      dayIndex > 0 &&
                      (week[dayIndex - 1].isOutside ||
                        disabledDays[dayIndex - 1])
                    }
                    isSelectingRange={isSelectingRange}
                    isTabbable={
                      !day.isOutside &&
                      tabbableDate != null &&
                      plainDateIsEqual(tabbableDate, day.date)
                    }
                    key={day.date.toString()}
                    mode={mode}
                    onDayClick={onDayClick}
                    onDayHover={onDayHover}
                    previewEnd={previewEnd}
                    previewStart={previewStart}
                    rangeEnd={rangeEnd}
                    rangeStart={rangeStart}
                    selectedDate={selectedDate}
                    today={today}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
});

interface DayCellProps {
  day: CalendarDay;
  dayIndex: number;
  hasOutsideDays: boolean;
  isDisabled: boolean;
  isNextDayUnavailable: boolean;
  isPreviousDayUnavailable: boolean;
  isSelectingRange: boolean;
  isTabbable: boolean;
  mode: 'single' | 'range';
  onDayClick: (date: PlainDate) => void;
  onDayHover: (date: PlainDate | null) => void;
  previewEnd: PlainDate | null;
  previewStart: PlainDate | null;
  rangeEnd: PlainDate | null;
  rangeStart: PlainDate | null;
  selectedDate: PlainDate | null;
  today: PlainDate;
}

const DayCell = memo(function DayCell({
  day,
  dayIndex,
  mode,
  selectedDate,
  rangeStart,
  rangeEnd,
  previewStart,
  previewEnd,
  today,
  hasOutsideDays,
  isDisabled: isDisabledFromProps,
  isNextDayUnavailable,
  isPreviousDayUnavailable,
  isSelectingRange,
  isTabbable,
  onDayClick,
  onDayHover,
}: DayCellProps): React.JSX.Element {
  if (day.isOutside && !hasOutsideDays) {
    return <div className={outsideDayCellClass} />;
  }

  const isDisabled = isDisabledFromProps || day.isOutside;
  const isToday = plainDateIsEqual(day.date, today);
  const isSelected =
    mode === 'single' &&
    selectedDate != null &&
    plainDateIsEqual(day.date, selectedDate);
  const isInRange =
    !isDisabled &&
    mode === 'range' &&
    rangeStart != null &&
    rangeEnd != null &&
    plainDateIsInRange(day.date, [rangeStart, rangeEnd]);
  const hasRangeBackground =
    isInRange && !plainDateIsEqual(rangeStart, rangeEnd);
  const isPendingRangeStart =
    isSelectingRange &&
    rangeStart != null &&
    plainDateIsEqual(day.date, rangeStart);
  const isRangeStart =
    mode === 'range' &&
    rangeStart != null &&
    plainDateIsEqual(day.date, rangeStart) &&
    (!isDisabled || isPendingRangeStart);
  const isRangeEnd =
    !isDisabled &&
    mode === 'range' &&
    rangeEnd != null &&
    plainDateIsEqual(day.date, rangeEnd);
  const isInPreview =
    !isDisabled &&
    previewStart != null &&
    previewEnd != null &&
    plainDateIsInRange(day.date, [previewStart, previewEnd]);
  const isPreviewStart =
    !isDisabled &&
    previewStart != null &&
    plainDateIsEqual(day.date, previewStart);
  const isPreviewEnd =
    !isDisabled && previewEnd != null && plainDateIsEqual(day.date, previewEnd);
  const isFirstColumn = dayIndex === 0;
  const isLastColumn = dayIndex === 6;

  const styles = calendarRecipe({
    isOutside: day.isOutside,
    isToday,
    isSelected: isSelected || isRangeStart || isRangeEnd,
    isInRange,
    isDisabled,
  });
  const rangeBackgroundClass = calendarRecipe({
    rangeTone: 'range',
    roundedStart: isRangeStart || isFirstColumn || isPreviousDayUnavailable,
    roundedEnd: isRangeEnd || isLastColumn || isNextDayUnavailable,
  }).rangeBackground;
  const previewBackgroundClass = calendarRecipe({
    rangeTone: 'preview',
    roundedStart: isPreviewStart || isFirstColumn || isPreviousDayUnavailable,
    roundedEnd: isPreviewEnd || isLastColumn || isNextDayUnavailable,
  }).rangeBackground;

  return (
    <div className={styles.cell}>
      {hasRangeBackground ? <div className={rangeBackgroundClass} /> : null}
      {isInPreview ? <div className={previewBackgroundClass} /> : null}
      <button
        aria-current={isToday ? 'date' : undefined}
        aria-disabled={isDisabled || undefined}
        aria-label={plainDateFormat(day.date, DATE_FORMAT_WITH_WEEKDAY)}
        aria-selected={
          isSelected || isInRange || isPendingRangeStart || undefined
        }
        className={styles.day}
        data-date={day.date.toString()}
        data-range-span-disabled={
          (isPendingRangeStart && isDisabledFromProps) || undefined
        }
        disabled={isDisabledFromProps && !isPendingRangeStart}
        onClick={() => {
          if (!isDisabled) {
            onDayClick(day.date);
          }
        }}
        onMouseEnter={() => {
          if (isSelectingRange && !isDisabled) {
            onDayHover(day.date);
          }
        }}
        onMouseLeave={() => {
          if (isSelectingRange) {
            onDayHover(null);
          }
        }}
        role="gridcell"
        tabIndex={isTabbable ? 0 : -1}
        type="button">
        {day.dayNumber}
      </button>
    </div>
  );
});

Calendar.displayName = 'Calendar';
