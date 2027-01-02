'use client';

import {createContext} from 'react';
import type {CheckboxInputSize} from 'components/CheckboxInput';
import type {ItemAlign} from 'components/Item';

export type CheckboxGroupOrientation = 'horizontal' | 'vertical';
export type CheckboxGroupSize = CheckboxInputSize;

export interface CheckboxGroupContextValue {
  align: ItemAlign;
  htmlName?: string;
  isDisabled: boolean;
  isReadOnly: boolean;
  onChange: (value: string, isChecked: boolean) => void;
  orientation: CheckboxGroupOrientation;
  selectedValues: Set<string>;
  size: CheckboxGroupSize;
}

export const CheckboxGroupContext =
  createContext<CheckboxGroupContextValue | null>(null);

CheckboxGroupContext.displayName = 'CheckboxGroupContext';
