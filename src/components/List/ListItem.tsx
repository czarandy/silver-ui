'use client';

import {
  use,
  type CSSProperties,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
} from 'react';
import {Item, type ItemAlign} from 'components/Item';
import {listItemRecipe} from 'components/List/List.recipe';
import {ListContext, type ListStyle} from 'components/List/ListContext';
import {cx} from 'utils/cx';

export interface ListItemProps {
  /**
   * Vertical alignment of the start and end content. `'first-line'` centers
   * them on the first line of the label.
   * @default 'center'
   */
  align?: ItemAlign;
  /**
   * Additional CSS class names applied to the list item.
   */
  className?: string;
  /**
   * Test ID applied to the list item.
   */
  'data-testid'?: string;
  /**
   * Supporting text shown below the label.
   */
  description?: ReactNode;
  /**
   * Maximum number of description lines before truncation. A string
   * description defaults to one line; other content is not truncated.
   */
  descriptionLines?: number;
  /**
   * Trailing content rendered after the label area. When the item is too
   * narrow to show it beside the label, it moves to its own line.
   */
  endContent?: ReactNode;
  /**
   * Link URL. When set, the content area renders as a link.
   */
  href?: string;
  /**
   * Whether the item is disabled. Controls in `endContent` stay operable;
   * disable them individually if needed.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the item is selected.
   * @default false
   */
  isSelected?: boolean;
  /**
   * Primary item label.
   */
  label: ReactNode;
  /**
   * Maximum number of label lines before truncation. A string label defaults
   * to one line; other content is not truncated.
   */
  labelLines?: number;
  /**
   * Click handler for interactive items.
   */
  onClick?: MouseEventHandler<HTMLElement>;
  /**
   * Ref forwarded to the list item.
   */
  ref?: Ref<HTMLLIElement>;
  /**
   * Link relationship.
   */
  rel?: string;
  /**
   * Content rendered before the label area.
   */
  startContent?: ReactNode;
  /**
   * Inline styles applied to the list item.
   */
  style?: CSSProperties;
  /**
   * Link target.
   */
  target?: string;
}

type MarkerClasses = ReturnType<typeof listItemRecipe>;

function Marker({
  classes,
  listStyle,
}: {
  classes: MarkerClasses;
  listStyle: ListStyle;
}): React.JSX.Element | null {
  if (listStyle === 'disc') {
    return (
      <span className={classes.markerContainer}>
        <span className={classes.dot} />
      </span>
    );
  }

  if (listStyle === 'circle') {
    return (
      <span className={classes.markerContainer}>
        <span className={classes.circle} />
      </span>
    );
  }

  if (listStyle === 'decimal') {
    return <span className={classes.number} />;
  }

  return null;
}

/**
 * Structured list item built on the shared `Item` primitive.
 */
export function ListItem({
  align = 'center',
  className,
  'data-testid': dataTestId,
  description,
  descriptionLines,
  endContent,
  href,
  isDisabled = false,
  isSelected = false,
  label,
  labelLines,
  onClick,
  ref,
  rel,
  startContent,
  style,
  target,
}: ListItemProps): React.JSX.Element {
  const context = use(ListContext);
  const hasDividers = context?.hasDividers ?? false;
  const listStyle = context?.listStyle ?? 'none';
  const hasCounter = listStyle === 'decimal';
  const hasMarkers = listStyle !== 'none';
  const classes = listItemRecipe({hasCounter, hasDividers});

  return (
    <Item
      align={align}
      as="li"
      className={cx(classes.item, className)}
      data-testid={dataTestId}
      description={description}
      descriptionLines={descriptionLines}
      endContent={endContent}
      hasWrappingEndContent
      href={href}
      isDisabled={isDisabled}
      isSelected={isSelected}
      label={label}
      labelLines={labelLines}
      leadingContent={
        hasMarkers ? (
          <Marker classes={classes} listStyle={listStyle} />
        ) : undefined
      }
      onClick={onClick}
      ref={ref}
      rel={rel}
      startContent={startContent}
      style={style}
      target={target}
    />
  );
}

ListItem.displayName = 'ListItem';
