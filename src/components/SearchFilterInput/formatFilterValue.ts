import type {
  EnumItem,
  FilterValue,
  OperatorValue,
} from 'components/SearchFilterInput/types';
import {
  countGraphemes,
  exceedsGraphemes,
  truncateGraphemes,
} from 'internal/graphemes';

export function getValueMaxLength(
  maxLength: number,
  fieldLabel: string,
  operatorLabel: string,
): number {
  return Math.max(
    maxLength - countGraphemes(fieldLabel) - countGraphemes(operatorLabel),
    10,
  );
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
      return truncateGraphemes(filterValue.value, maxLength);
    case 'string_list': {
      const joined = filterValue.value.join(', ');
      return exceedsGraphemes(joined, maxLength)
        ? `${filterValue.value.length} items`
        : joined;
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
      return truncateGraphemes(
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
      return truncateGraphemes(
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
      return exceedsGraphemes(joined, maxLength)
        ? `${labels.length} items`
        : joined;
    }
    case 'entity_list': {
      const joined = filterValue.value.map(entity => entity.label).join(', ');
      return exceedsGraphemes(joined, maxLength)
        ? `${filterValue.value.length} entities`
        : joined;
    }
    case 'custom':
      return truncateGraphemes(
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
