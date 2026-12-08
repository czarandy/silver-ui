import {ToastBase, type ToastProps} from 'components/Toast/internal/ToastBase';

export type {ToastProps};

/**
 * An individual toast notification.
 */
export function Toast({
  className,
  'data-testid': dataTestId,
  ref,
  style,
  ...props
}: ToastProps): React.JSX.Element {
  return (
    <ToastBase
      {...props}
      className={className}
      data-testid={dataTestId}
      ref={ref}
      style={style}
    />
  );
}

Toast.displayName = 'Toast';
