import { create } from 'zustand';

export type DialogType = 'danger' | 'warning' | 'info' | 'success';

export interface DialogOptions {
  title: string;
  message: string;
  type?: DialogType;
  badge?: string;
  confirmText?: string;
  cancelText?: string;
  isConfirm?: boolean;
}

interface DialogState {
  isOpen: boolean;
  options: DialogOptions | null;
  resolveRef: ((value: boolean) => void) | null;
  confirm: (options: DialogOptions) => Promise<boolean>;
  alert: (options: Omit<DialogOptions, 'isConfirm'>) => Promise<void>;
  handleConfirm: () => void;
  handleCancel: () => void;
}

export const useDialogStore = create<DialogState>((set, get) => ({
  isOpen: false,
  options: null,
  resolveRef: null,

  confirm: (opts) => {
    return new Promise<boolean>((resolve) => {
      set({
        isOpen: true,
        options: {
          ...opts,
          isConfirm: true,
          confirmText: opts.confirmText || 'Confirmar',
          cancelText: opts.cancelText || 'Cancelar',
          type: opts.type || 'warning',
        },
        resolveRef: resolve,
      });
    });
  },

  alert: (opts) => {
    return new Promise<void>((resolve) => {
      set({
        isOpen: true,
        options: {
          ...opts,
          isConfirm: false,
          confirmText: opts.confirmText || 'Entendido',
          type: opts.type || 'info',
        },
        resolveRef: () => resolve(),
      });
    });
  },

  handleConfirm: () => {
    const { resolveRef } = get();
    if (resolveRef) resolveRef(true);
    set({ isOpen: false, options: null, resolveRef: null });
  },

  handleCancel: () => {
    const { resolveRef } = get();
    if (resolveRef) resolveRef(false);
    set({ isOpen: false, options: null, resolveRef: null });
  },
}));

export const komiConfirm = (options: DialogOptions | string, type: DialogType = 'warning') => {
  const opts: DialogOptions =
    typeof options === 'string'
      ? { title: '¿Estás seguro?', message: options, type }
      : { type, ...options };
  return useDialogStore.getState().confirm(opts);
};

export const komiAlert = (options: Omit<DialogOptions, 'isConfirm'> | string, type: DialogType = 'info') => {
  const opts: Omit<DialogOptions, 'isConfirm'> =
    typeof options === 'string'
      ? { title: 'Aviso del Sistema', message: options, type }
      : { type, ...options };
  return useDialogStore.getState().alert(opts);
};
