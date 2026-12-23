/* eslint-disable silver-ui/require-component-props */
'use client';

import {useMemo} from 'react';
import {
  formatFilterValue,
  getValueMaxLength,
} from 'components/SearchFilterInput/formatFilterValue';
import type {SearchFilterInputTagProps} from 'components/SearchFilterInput/types';
import {Tag} from 'components/Tag';
import {css} from 'styled-system/css';

const styles = {
  value: css({
    fontWeight: 'bold',
  }),
  entityPhoto: css({
    width: '16px',
    height: '16px',
    borderRadius: 'full',
    objectFit: 'cover',
    flexShrink: 0,
  }),
} as const;

/**
 * Returns the entity photo when the filter value is an entity_list
 * with exactly one entity that has a photo.
 */
export function renderEntityPhoto(
  value: SearchFilterInputTagProps['filter']['value'] | undefined,
): React.JSX.Element | undefined {
  if (value?.type !== 'entity_list') {
    return undefined;
  }
  const entities = value.value;
  if (entities.length === 1 && entities[0].photo != null) {
    return (
      <img alt="" className={styles.entityPhoto} src={entities[0].photo} />
    );
  }
  return undefined;
}

/**
 * Default tag renderer for a SearchFilterInput filter.
 */
export function SearchFilterInputTag({
  field,
  filter,
  isDisabled,
  maxLength,
  onClick,
  onRemove,
  operator,
  size,
  timezoneID,
}: SearchFilterInputTagProps): React.JSX.Element {
  const tagLabel = `${field.label} ${operator.label}`.trim();
  const adjustedMaxLength = useMemo(
    () => getValueMaxLength(maxLength, field.label, operator.label),
    [maxLength, field.label, operator.label],
  );
  const value = formatFilterValue(
    operator.value,
    filter.value,
    adjustedMaxLength,
    timezoneID,
  );

  return (
    <Tag
      endContent={
        value === '' ? undefined : <span className={styles.value}>{value}</span>
      }
      isDisabled={isDisabled}
      label={tagLabel}
      onClick={
        onClick == null
          ? undefined
          : event => {
              event.stopPropagation();
              onClick();
            }
      }
      onRemove={onRemove}
      size={size}
      startContent={renderEntityPhoto(filter.value)}
    />
  );
}

SearchFilterInputTag.displayName = 'SearchFilterInputTag';
