'use client';

import React, { useRef, useState, useTransition } from 'react';

export interface GenericActionResponse {
  ok: boolean;
  error?: string;
  message?: string;
  inviteUrl?: string;
}

export function ActionForm({
  action,
  children,
  className = '',
  resetOnSuccess = true,
  onSuccess,
}: {
  action: (formData: FormData) => Promise<GenericActionResponse>;
  children: React.ReactNode | ((pending: boolean) => React.ReactNode);
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: (res: GenericActionResponse) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<GenericActionResponse | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setFeedback(null);
    startTransition(async () => {
      const res = await action(formData);
      setFeedback(res);
      if (res.ok) {
        if (resetOnSuccess) {
          formRef.current?.reset();
        }
        onSuccess?.(res);
      }
    });
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} className={className}>
      {feedback && !feedback.ok && feedback.error && (
        <div
          role="alert"
          className="mb-4 p-3 text-sm border rounded-sm"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-accent)',
            color: 'var(--color-accent)',
          }}
        >
          {feedback.error}
        </div>
      )}

      {feedback && feedback.ok && feedback.message && (
        <div
          role="status"
          className="mb-4 p-3 text-sm border rounded-sm"
          style={{
            backgroundColor: 'var(--color-positive-soft)',
            borderColor: 'var(--color-positive)',
            color: 'var(--color-positive)',
          }}
        >
          <p>{feedback.message}</p>
          {feedback.inviteUrl && (
            <p className="mt-1.5 font-mono-num text-xs break-all">
              Lien d’activation : {feedback.inviteUrl}
            </p>
          )}
        </div>
      )}

      {typeof children === 'function' ? children(isPending) : children}
    </form>
  );
}
