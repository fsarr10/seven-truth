'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

const EASE_EDITORIAL: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function EditorialModal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
                className="fixed inset-0 z-50"
                style={{ backgroundColor: 'rgba(17, 17, 17, 0.55)' }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 st-panel-ink p-6 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-start justify-between gap-4 pb-3 mb-4 border-b border-ink">
                  <div>
                    <Dialog.Title className="font-display text-xl leading-none">
                      {title}
                    </Dialog.Title>
                    {description && (
                      <Dialog.Description
                        className="text-sm mt-1"
                        style={{ color: 'var(--color-ink-muted)' }}
                      >
                        {description}
                      </Dialog.Description>
                    )}
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Fermer la fenêtre"
                      className="st-btn-secondary p-2 min-h-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </div>
                {children}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

interface ToastItem {
  id: number;
  text: string;
  tone: 'ink' | 'alert';
}

const ToastCtx = createContext<{
  pushToast: (text: string, tone?: 'ink' | 'alert') => void;
}>({
  pushToast: () => {},
});

export function useEditorialToast() {
  return useContext(ToastCtx);
}

export function EditorialToastProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const pushToast = useCallback((text: string, tone: 'ink' | 'alert' = 'ink') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastCtx.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-32px)] pointer-events-none"
      >
        <AnimatePresence>
          {items.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              className="pointer-events-auto p-3.5 border text-sm font-medium flex items-center justify-between gap-3"
              style={
                item.tone === 'alert'
                  ? {
                      backgroundColor: 'var(--color-accent)',
                      borderColor: 'var(--color-ink)',
                      color: 'var(--color-paper)',
                    }
                  : {
                      backgroundColor: 'var(--color-ink)',
                      borderColor: 'var(--color-ink)',
                      color: 'var(--color-paper)',
                    }
              }
            >
              <span>{item.text}</span>
              <button
                type="button"
                aria-label="Fermer la notification"
                onClick={() =>
                  setItems((prev) => prev.filter((t) => t.id !== item.id))
                }
                className="underline text-xs cursor-pointer"
              >
                Fermer
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
