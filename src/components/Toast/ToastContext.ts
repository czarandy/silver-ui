'use client';

import {createContext} from 'react';
import type {ToastDismissReason, ToastEntry} from 'components/Toast/types';

export interface ToastContextValue {
  addToast: (entry: ToastEntry) => void;
  removeToast: (id: string, reason: ToastDismissReason) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

ToastContext.displayName = 'ToastContext';
