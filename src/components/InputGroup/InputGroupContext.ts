'use client';

import {createContext, use} from 'react';
import type {InputSize, InputStatusType} from 'components/Field';

export interface InputGroupContextValue {
  isDisabled: boolean;
  isInGroup: true;
  isReadOnly: boolean;
  label: string;
  /**
   * Shows an input's own error for rejected text as the group's status message.
   */
  setEntryError: (inputID: string, message: string | null) => void;
  size: InputSize;
  /**
   * ID of the group's status message, for `aria-describedby`.
   */
  statusMessageID: string;
  statusType?: InputStatusType;
}

export const InputGroupContext = createContext<InputGroupContextValue | null>(
  null,
);

InputGroupContext.displayName = 'InputGroupContext';

export function useInputGroup(): InputGroupContextValue | null {
  return use(InputGroupContext);
}
