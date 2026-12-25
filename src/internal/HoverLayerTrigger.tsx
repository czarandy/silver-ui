'use client';

import {
  useRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
  type RefCallback,
} from 'react';
import useMergeRefs from 'hooks/useMergeRefs';
import {useIsomorphicLayoutEffect} from 'internal/useIsomorphicLayoutEffect';
import {css} from 'styled-system/css';
import {cx} from 'utils/cx';

export interface HoverLayerTriggerProps {
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
  describedBy: string;
  hoverIndication?: 'always' | 'auto' | 'never';
  isNonTextWrapperPropsForwarded?: boolean;
  layer: ReactNode;
  nonTextWrapperElement?: 'div' | 'span';
  style?: CSSProperties;
  triggerRef: RefCallback<HTMLElement>;
  wrapperRef?: Ref<HTMLElement>;
}

const styles = {
  wrapperContents: css({
    display: 'contents',
  }),
  wrapperInline: css({
    display: 'inline',
  }),
  hoverIndication: css({
    textDecorationLine: 'underline',
    textDecorationStyle: 'dashed',
    textDecorationColor: 'fg.muted',
    textUnderlineOffset: '2px',
  }),
} as const;

function isTextOnly(children: ReactNode): boolean {
  return typeof children === 'string' || typeof children === 'number';
}

function mergeIds(...ids: (string | undefined | null)[]): string | undefined {
  const filtered = ids.filter(Boolean);
  return filtered.length > 0 ? filtered.join(' ') : undefined;
}

export function HoverLayerTrigger({
  children,
  className,
  'data-testid': dataTestId,
  describedBy,
  hoverIndication = 'auto',
  isNonTextWrapperPropsForwarded = true,
  layer,
  nonTextWrapperElement = 'span',
  style,
  triggerRef,
  wrapperRef,
}: HoverLayerTriggerProps): React.JSX.Element {
  const ownWrapperRef = useRef<HTMLDivElement | HTMLSpanElement>(null);
  const textOnly = isTextOnly(children);
  const showHoverIndication =
    hoverIndication === 'always' || (hoverIndication === 'auto' && textOnly);
  const textWrapperRef = useMergeRefs(
    triggerRef as Ref<HTMLSpanElement>,
    wrapperRef,
  );
  const mergedWrapperRef = useMergeRefs(ownWrapperRef, wrapperRef);

  // Runs on every render of this component, since that can replace the child's
  // element or its `aria-describedby`. Changes the child makes from its own state
  // aren't seen. The trigger is re-attached only for a new element, because
  // re-attaching resets the layer's focus tracking.
  const attachedChildRef = useRef<Element | null>(null);
  useIsomorphicLayoutEffect(() => {
    const child = textOnly ? null : ownWrapperRef.current?.firstElementChild;
    if (!(child instanceof HTMLElement)) {
      return;
    }

    if (child !== attachedChildRef.current) {
      attachedChildRef.current = child;
      triggerRef(child);
    }
    const existingDescribedBy = child.getAttribute('aria-describedby');
    if (existingDescribedBy?.split(' ').includes(describedBy) !== true) {
      child.setAttribute(
        'aria-describedby',
        mergeIds(existingDescribedBy, describedBy) ?? '',
      );
    }
  });

  useIsomorphicLayoutEffect(
    () => () => {
      attachedChildRef.current = null;
      triggerRef(null);
    },
    [triggerRef],
  );

  if (textOnly) {
    return (
      <>
        <span
          aria-describedby={describedBy}
          className={cx(
            styles.wrapperInline,
            showHoverIndication ? styles.hoverIndication : undefined,
            className,
          )}
          data-testid={dataTestId}
          ref={textWrapperRef}
          style={style}
          tabIndex={0}>
          {children}
        </span>
        {layer}
      </>
    );
  }

  const nonTextWrapperRef = isNonTextWrapperPropsForwarded
    ? mergedWrapperRef
    : ownWrapperRef;
  const nonTextWrapperClassName = cx(
    styles.wrapperContents,
    isNonTextWrapperPropsForwarded ? className : undefined,
  );
  const nonTextWrapperTestId = isNonTextWrapperPropsForwarded
    ? dataTestId
    : undefined;
  const nonTextWrapperStyle = isNonTextWrapperPropsForwarded
    ? style
    : undefined;
  const wrappedChildren =
    nonTextWrapperElement === 'div' ? (
      <div
        className={nonTextWrapperClassName}
        data-testid={nonTextWrapperTestId}
        ref={nonTextWrapperRef as Ref<HTMLDivElement>}
        style={nonTextWrapperStyle}>
        {children}
      </div>
    ) : (
      <span
        className={nonTextWrapperClassName}
        data-testid={nonTextWrapperTestId}
        ref={nonTextWrapperRef}
        style={nonTextWrapperStyle}>
        {children}
      </span>
    );

  return (
    <>
      {wrappedChildren}
      {layer}
    </>
  );
}
