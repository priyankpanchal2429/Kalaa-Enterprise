import React from 'react';
import { Loader2, X } from 'lucide-react';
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
      className={`rounded-[var(--radius-lg)] bg-[var(--bg-cell)] p-4 shadow-[var(--shadow-card)] ${
        onClick ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''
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
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const styles = {
    primary: 'bg-[var(--accent-fill)] text-white hover:opacity-92',
    secondary: 'bg-[var(--fill-2)] text-[var(--label)] hover:opacity-85',
    danger: 'bg-[var(--status-red-bg)] text-[var(--status-red)] hover:opacity-90',
    ghost: 'bg-transparent text-[var(--accent-text)] hover:bg-[var(--accent-soft)]',
  }[variant];

  const sizes = {
    sm: 'min-h-[36px] px-3 text-[13px] rounded-[10px]',
    md: 'min-h-[44px] px-4 text-[15px] rounded-[14px]',
    lg: 'min-h-[50px] px-5 text-[16px] rounded-[14px]',
  }[size];

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${styles} ${sizes} ${className}`}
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
        className={`w-full min-h-[44px] rounded-[12px] bg-[var(--fill-2)] px-3.5 text-[15px] text-[var(--label)] placeholder:text-[var(--placeholder)] outline-none ring-0 focus:ring-2 focus:ring-[var(--accent)] transition-shadow ${className}`}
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
        className={`w-full min-h-[44px] rounded-[12px] bg-[var(--fill-2)] px-3.5 text-[15px] text-[var(--label)] outline-none focus:ring-2 focus:ring-[var(--accent)] ${className}`}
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
        className={`w-full min-h-[88px] rounded-[12px] bg-[var(--fill-2)] p-3.5 text-[15px] text-[var(--label)] placeholder:text-[var(--placeholder)] outline-none focus:ring-2 focus:ring-[var(--accent)] ${className}`}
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
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap ${map[tone]}`}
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
        className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-[24px] sm:rounded-[24px] bg-[var(--bg-cell)] shadow-[var(--shadow-sheet)] pb-safe"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between border-b border-[var(--separator)] px-5 py-4">
          <h2 className="text-[17px] font-semibold text-[var(--label)]">{title}</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--fill-2)] text-[var(--label-2)] cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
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
      <Loader2 className="h-7 w-7 animate-spin text-[var(--accent-text)]" />
      {label && <p className="text-[14px] text-[var(--label-2)]">{label}</p>}
    </div>
  );
}
