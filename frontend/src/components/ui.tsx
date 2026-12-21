import React, { useState } from 'react';
import { Check, Copy, Loader2, X } from 'lucide-react';
import { formatINR } from '@kalaa/shared';

export function Card({
  children,
  className = '',
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`rounded-[var(--radius-lg)] bg-[var(--bg-cell)] p-5 shadow-[var(--shadow-card)] ${
        onClick
          ? 'cursor-pointer transition-colors duration-150 hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'hero';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const styles = {
    primary: 'bg-[var(--accent-fill)] text-[var(--accent-fg)] hover:opacity-90',
    secondary: 'bg-[var(--fill-2)] text-[var(--label)] hover:bg-[var(--fill-hover)]',
    danger: 'bg-[var(--status-red-bg)] text-[var(--status-red)] hover:opacity-90',
    ghost: 'bg-transparent text-[var(--label)] hover:bg-[var(--bg-cell)]',
    hero: 'bg-[var(--hero-pill-bg)] text-[var(--hero-pill-fg)] hover:opacity-92',
  }[variant];

  const sizes = {
    sm: 'min-h-[36px] px-3.5 text-[13px] rounded-full',
    md: 'min-h-[44px] px-5 text-[14px] rounded-full',
    lg: 'min-h-[50px] px-6 text-[15px] rounded-full',
  }[size];

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-[background-color,opacity,transform] duration-150 ease-[var(--ease-standard)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-grouped)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${styles} ${sizes} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Input({
  label,
  error,
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  return (
    <label className="block w-full">
      {label && (
        <span className="mb-1.5 block text-[13px] font-medium text-[var(--label-2)]">
          {label}
        </span>
      )}
      <input
        className={`w-full min-h-[46px] rounded-[var(--radius-md)] bg-[var(--bg-cell)] px-4 text-[15px] text-[var(--label)] placeholder:text-[var(--placeholder)] outline-none border border-[var(--separator)] focus:border-[var(--accent)] transition-colors duration-150 ${className}`}
        {...props}
      />
      {error && <span className="mt-1 block text-[12px] text-[var(--status-red)]">{error}</span>}
    </label>
  );
}

export function Select({
  label,
  children,
  className = '',
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="block w-full">
      {label && (
        <span className="mb-1.5 block text-[13px] font-medium text-[var(--label-2)]">
          {label}
        </span>
      )}
      <select
        className={`w-full min-h-[46px] rounded-[var(--radius-md)] bg-[var(--bg-cell)] px-4 text-[15px] text-[var(--label)] outline-none border border-[var(--separator)] focus:border-[var(--accent)] transition-colors duration-150 ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function Textarea({
  label,
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return (
    <label className="block w-full">
      {label && (
        <span className="mb-1.5 block text-[13px] font-medium text-[var(--label-2)]">
          {label}
        </span>
      )}
      <textarea
        className={`w-full min-h-[88px] rounded-[var(--radius-md)] bg-[var(--bg-cell)] p-4 text-[15px] text-[var(--label)] placeholder:text-[var(--placeholder)] outline-none border border-[var(--separator)] focus:border-[var(--accent)] transition-colors duration-150 ${className}`}
        {...props}
      />
    </label>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'red' | 'green' | 'orange' | 'blue' | 'neutral';
}) {
  const map = {
    red: 'bg-[var(--status-red-bg)] text-[var(--status-red)]',
    green: 'bg-[var(--status-green-bg)] text-[var(--status-green)]',
    orange: 'bg-[var(--status-orange-bg)] text-[var(--status-orange)]',
    blue: 'bg-[var(--status-blue-bg)] text-[var(--status-blue)]',
    neutral: 'bg-[var(--fill-2)] text-[var(--label-2)]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[12px] font-medium whitespace-nowrap ${map[tone]}`}
    >
      {children}
    </span>
  );
}

export function Money({
  paise,
  compact = false,
  className = '',
}: {
  paise: number;
  compact?: boolean;
  className?: string;
}) {
  return <span className={`tabular-nums ${className}`}>{formatINR(paise, { compact })}</span>;
}

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${code}`}
      className="inline-flex items-center gap-1.5 text-left doc-code text-[15px] font-semibold text-[var(--label)] hover:opacity-75 cursor-pointer"
    >
      <span>{code}</span>
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[var(--status-green)]" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-[var(--label-muted)]" />
      )}
    </button>
  );
}

/** 3-step visual order tracker matching the reference card aesthetic. */
export function OrderStepper({ status }: { status: string }) {
  const stepIndex =
    status === 'DELIVERED'
      ? 2
      : ['DISPATCHED', 'PARTIALLY_DELIVERED', 'READY_FOR_DISPATCH'].includes(status)
        ? 1
        : status === 'CANCELLED'
          ? -1
          : 0;

  if (stepIndex === -1) {
    return (
      <div className="rounded-[var(--radius-sm)] bg-[var(--status-red-bg)] px-3 py-2 text-[12px] font-medium text-[var(--status-red)]">
        Order cancelled
      </div>
    );
  }

  const steps = ['Placed', 'Dispatched', 'Delivered'];

  return (
    <div className="w-full pt-1">
      <div className="relative flex items-center justify-between">
        <div className="absolute left-3 right-3 top-1/2 h-[2px] -translate-y-1/2 bg-[var(--fill-2)]" />
        <div
          className="absolute left-3 top-1/2 h-[2px] -translate-y-1/2 bg-[var(--label)] transition-[width] duration-300"
          style={{
            width: stepIndex === 0 ? '0%' : stepIndex === 1 ? 'calc(50% - 12px)' : 'calc(100% - 24px)',
          }}
        />
        {steps.map((label, idx) => {
          const done = idx <= stepIndex;
          return (
            <div key={label} className="relative z-10 flex flex-col items-center">
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                  done
                    ? 'bg-[var(--label)] text-[var(--bg-grouped)]'
                    : 'bg-[var(--fill-2)] text-transparent'
                }`}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[12px] font-medium">
        {steps.map((label, idx) => (
          <span
            key={label}
            className={idx <= stepIndex ? 'text-[var(--label)]' : 'text-[var(--label-muted)]'}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function orderStatusTone(status: string): 'red' | 'green' | 'orange' | 'blue' | 'neutral' {
  switch (status) {
    case 'DELIVERED':
    case 'PAID':
    case 'APPROVED':
      return 'green';
    case 'CANCELLED':
    case 'REJECTED':
    case 'SUSPENDED':
    case 'UNPAID':
      return 'red';
    case 'PARTIALLY_DELIVERED':
    case 'PARTIALLY_PAID':
    case 'PENDING':
      return 'orange';
    case 'NEW_ORDER':
    case 'CONFIRMED':
    case 'PROCESSING':
    case 'READY_FOR_DISPATCH':
    case 'DISPATCHED':
      return 'blue';
    default:
      return 'neutral';
  }
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] bg-[var(--bg-cell)] px-6 py-12 text-center shadow-[var(--shadow-card)]">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--fill-2)] text-[var(--label-2)]">
        {icon}
      </div>
      <h3 className="text-[16px] font-semibold text-[var(--label)]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-xs text-[14px] text-[var(--label-2)]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-[var(--radius-xl)] sm:rounded-[var(--radius-xl)] bg-[var(--bg-grouped)] shadow-[var(--shadow-sheet)] pb-safe"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between border-b border-[var(--separator)] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-[var(--label)]">{title}</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-cell)] text-[var(--label-2)] transition-colors hover:bg-[var(--fill-2)] cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function PageLoader({ label }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-[var(--label)]" />
      {label && <p className="text-[14px] text-[var(--label-2)]">{label}</p>}
    </div>
  );
}

/** Reference-style rounded light-grey section containing crisp white key-value rows. */
export function InfoSection({
  title,
  icon,
  rows,
}: {
  title: string;
  icon?: React.ReactNode;
  rows: Array<{ label: string; value: React.ReactNode }>;
}) {
  return (
    <section className="rounded-[var(--radius-lg)] bg-[var(--bg-cell)] p-3.5 shadow-[var(--shadow-card)]">
      <div className="mb-2.5 flex items-center gap-2 px-1 text-[13px] font-medium text-[var(--label-2)]">
        {icon}
        <span>{title}</span>
      </div>
      <div className="divide-y divide-[var(--separator)] rounded-[var(--radius-md)] bg-[var(--bg-grouped)] px-4">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 py-3 text-[14px]">
            <span className="text-[var(--label-2)]">{row.label}</span>
            <span className="text-right font-medium text-[var(--label)]">{row.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
