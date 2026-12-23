import type {
  EnumItem,
  FilterValue,
  OperatorValue,
} from 'components/SearchFilterInput/types';
import {countGraphemes, getGraphemes} from 'internal/graphemes';

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  let count = 0;
  // Reserve the last slot for the ellipsis only if another grapheme follows.
  let end = 0;
  for (const grapheme of getGraphemes(value)) {
    count++;
    if (count > maxLength) {
      return value.slice(0, end) + '...';
    }
    if (count < maxLength) {
      end += grapheme.length;
    }
  }
  return value;
}

function enumLabel(value: string, values: ReadonlyArray<EnumItem>): string {
  return values.find(item => item.value === value)?.label ?? value;
}

function numberValue(value: number, units?: string): string {
  const formatted = new Intl.NumberFormat().format(value);
  return units == null ? formatted : `${formatted} ${units}`;
}

export function formatFilterValue(
  operatorValue: OperatorValue,
  filterValue: FilterValue,
  maxLength: number,
  timezoneID?: string,
): string {
  switch (filterValue.type) {
    case 'empty':
      return '';
    case 'string':
      return truncate(filterValue.value, maxLength);
    case 'string_list': {
      const joined = filterValue.value.join(', ');
      return countGraphemes(joined) <= maxLength
        ? joined
        : `${filterValue.value.length} items`;
    }
    case 'integer':
      return numberValue(
        filterValue.value,
        operatorValue.type === 'integer' ? operatorValue.units : undefined,
      );
    case 'float':
      return numberValue(
        filterValue.value,
        operatorValue.type === 'float' ? operatorValue.units : undefined,
      );
    case 'time':
      return filterValue.value;
    case 'date_absolute':
      return truncate(
        new Intl.DateTimeFormat(undefined, {
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          month: 'short',
          timeZone: timezoneID,
          year: 'numeric',
        }).format(filterValue.unixSeconds * 1000),
        maxLength,
      );
    case 'date_relative':
      return filterValue.value;
    case 'date_range':
      return 'date range';
    case 'enum':
      return truncate(
        operatorValue.type === 'enum'
          ? enumLabel(filterValue.value, operatorValue.values)
          : filterValue.value,
        maxLength,
      );
    case 'enum_list': {
      const labels =
        operatorValue.type === 'enum_list'
          ? filterValue.value.map(value =>
              enumLabel(value, operatorValue.values),
            )
          : filterValue.value;
      const joined = labels.join(', ');
      return countGraphemes(joined) <= maxLength
        ? joined
        : `${labels.length} items`;
    }
    case 'entity_list': {
      const joined = filterValue.value.map(entity => entity.label).join(', ');
      return countGraphemes(joined) <= maxLength
        ? joined
        : `${filterValue.value.length} entities`;
    }
    case 'custom':
      return truncate(
        operatorValue.type === 'custom'
          ? operatorValue.getString(filterValue.value)
          : filterValue.value,
        maxLength,
      );
    case 'nested':
      return filterValue.value.length === 1
        ? '1 filter'
        : `${filterValue.value.length} filters`;
  }
}
