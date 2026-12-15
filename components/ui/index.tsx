import React from 'react';

export type ButtonVariant = 'accent' | 'ink' | 'outline';

export function EditorialButton({
  variant = 'ink',
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  const variantClass =
    variant === 'accent'
      ? 'st-btn-accent'
      : variant === 'outline'
        ? 'st-btn-secondary'
        : 'st-btn-primary';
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
    <header className="pt-6 pb-8 border-t border-ink flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div className="space-y-2 max-w-2xl">
        <div className="flex items-baseline gap-3">
          <span
            className="font-mono-num text-xs font-medium px-2 py-0.5 border border-ink"
            style={{ color: 'var(--color-ink)' }}
          >
            {index}
          </span>
          <h2 className="font-display text-2xl md:text-3xl leading-none">
            {title}
          </h2>
        </div>
        {subtitle && (
          <p className="text-base" style={{ color: 'var(--color-ink-muted)' }}>
            {subtitle}
          </p>
        )}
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
        <p className="text-xs mt-1" style={{ color: 'var(--color-ink-subtle)' }}>
          {hint}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="text-xs mt-1 font-medium"
          style={{ color: 'var(--color-accent)' }}
        >
          {error}
        </p>
      )}
    </div>
  );
}
