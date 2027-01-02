'use client';

import {createContext} from 'react';
import type {ItemAlign} from 'components/Item';

export type RadioGroupOrientation = 'horizontal' | 'vertical';
export type RadioGroupSize = 'sm' | 'md' | 'lg';

export interface RadioGroupContextValue {
  align: ItemAlign;
  isDisabled: boolean;
  isReadOnly: boolean;
  isRequired?: boolean;
  name: string;
  onChange: (value: string) => void;
  orientation: RadioGroupOrientation;
  size: RadioGroupSize;
  value: string;
}

export const RadioGroupContext = createContext<RadioGroupContextValue | null>(
  null,
);

RadioGroupContext.displayName = 'RadioGroupContext';
