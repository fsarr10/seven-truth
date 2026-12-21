import React from 'react';

export type ButtonVariant = 'accent' | 'ink' | 'outline' | 'danger';

export function EditorialButton({
  variant = 'accent',
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  const variantClass =
    variant === 'danger'
      ? 'st-btn-danger'
      : variant === 'outline'
        ? 'st-btn-secondary'
        : 'st-btn-accent';
  return (
    <button className={`${variantClass} ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}

export function EditorialSectionHeader({
  index,
  title,
  subtitle,
  action,
}: {
  index: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="pb-6 border-b border-neutral-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div className="space-y-1.5 max-w-2xl">
        <div className="flex items-center gap-3">
          <span className="st-badge font-mono-num">{index}</span>
          <h2 className="font-display text-xl md:text-2xl text-violet-deep leading-tight">
            {title}
          </h2>
        </div>
        {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export function StatusStamp({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'ink' | 'alert' | 'muted';
  children: React.ReactNode;
}) {
  const cls =
    tone === 'alert'
      ? 'st-badge st-badge-accent'
      : tone === 'ink'
        ? 'st-badge st-badge-positive'
        : tone === 'muted'
          ? 'st-badge st-badge-warning'
          : 'st-badge';
  return <span className={cls}>{children}</span>;
}

export function EditorialField({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="st-label">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p className="text-xs mt-1 text-neutral-500">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-xs mt-1 font-medium text-status-danger">
          {error}
        </p>
      )}
    </div>
  );
}
