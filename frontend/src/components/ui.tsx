import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Switch as AriaSwitch } from 'react-aria-components';
import { parseDate, type CalendarDate } from '@internationalized/date';
import {
  RiArrowDownSLine,
  RiArrowLeftLine,
  RiCalendarLine,
  RiCheckLine,
  RiCloseLine,
  RiFileCopyLine,
} from '@remixicon/react';
import { formatINR } from '@kalaa/shared';
import { Button as BoardButton } from '@/components/base/buttons/button';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
import { DatePicker } from '@/components/base/date-picker/date-picker';
import { Skeleton } from '@/components/base/skeleton/skeleton';
import { Spinner } from '@/components/base/spinner/spinner';
import { ScrollFade, useScrollFade } from '@/components/foundations/scroll-fade/scroll-fade';
import { BrandLogo } from '@/components/BrandLogo';
import { cx } from '@/utils/cx';

/** Unified page heading class applied across all User & Admin views. */
export const PAGE_HEADING_CLASS =
  'font-display text-[24px] font-light leading-[1.15] tracking-[-0.025em] text-text-primary lg:text-[28px]';

export function PageHeading({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <h1 className={cx(PAGE_HEADING_CLASS, className)}>{children}</h1>;
}

/** Formats current local date consistently for editorial welcome headers. */
export function formatTodayLong(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Returns time-aware greeting label for dashboard welcome headers. */
export function getTimeGreeting(hour = new Date().getHours()): string {
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

/**
 * Boxless open greeting header shared between Admin Overview and Customer Home.
 * Renders light Outfit typography with generous open breathing room above cards.
 */
export function GreetingHeader({
  greeting,
  name,
  subtitle,
  actions,
}: {
  greeting: string;
  name: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-5 pt-1 lg:pb-8">
      <div className="min-w-0">
        <h1 className="font-display truncate text-[29px] font-light leading-[1.1] tracking-[-0.025em] text-text-primary sm:text-[32px] lg:text-[36px]">
          {greeting}, {name}
        </h1>
        <p className="mt-1.5 truncate text-[13px] font-normal text-text-secondary lg:text-[14px]">
          {subtitle || formatTodayLong()}
        </p>
      </div>
      {actions && <div className="hidden shrink-0 items-center gap-2.5 lg:flex">{actions}</div>}
    </header>
  );
}

/**
 * Boxless open page header integrated directly at the top of desktop subpages.
 * Scrolls natively with the page inside the full-width canvas.
 */
export function DesktopPageHeader({
  icon,
  title,
  countLabel,
  actions,
}: {
  icon?: React.ReactNode;
  title: string;
  countLabel?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="hidden items-end justify-between gap-4 pb-6 pt-1 lg:flex">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 text-text-primary">
          {icon && <span className="shrink-0 text-text-secondary">{icon}</span>}
          <h1 className="font-display text-[28px] font-light leading-[1.15] tracking-[-0.02em]">
            {title}
          </h1>
        </div>
        {countLabel && (
          <p className="mt-1 text-[13px] font-normal text-text-secondary">{countLabel}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2.5">{actions}</div>}
    </header>
  );
}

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
      className={cx(
        'rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)] transition-[border-color,box-shadow,transform] duration-200 lg:p-5',
        onClick &&
          'cursor-pointer hover:border-border-strong hover:shadow-md active:scale-[0.992] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
        className,
      )}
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
  wrap = false,
  className = '',
  disabled,
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'hero';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  wrap?: boolean;
}) {
  if (variant === 'hero') {
    const heroSizes = {
      sm: 'h-8 px-3 text-caption-1-semibold rounded-[8px]',
      md: 'h-9 px-3.5 text-body-medium rounded-[10px]',
      lg: 'min-h-[44px] px-5 text-body-semibold rounded-[10px]',
    }[size];
    return (
      <button
        type={type}
        disabled={disabled || loading}
        className={cx(
          'inline-flex items-center justify-center gap-2 bg-white text-[#111318] font-semibold transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer',
          heroSizes,
          className,
        )}
        {...props}
      >
        {loading && <Spinner size="xs" aria-hidden />}
        {children}
      </button>
    );
  }

  const mappedVariant = variant === 'primary' ? 'primary' : variant === 'danger' ? 'danger' : variant === 'ghost' ? 'ghost' : 'secondary';
  const mappedSize = size === 'sm' ? 'small' : 'medium';

  const roundedClass =
    size === 'sm'
      ? 'rounded-[8px] px-3 text-caption-1-semibold'
      : 'rounded-[10px] px-3.5';

  return (
    <BoardButton
      type={type}
      variant={mappedVariant}
      size={mappedSize}
      disabled={disabled || loading}
      className={cx(
        'transition-[transform,opacity,border-color,background-color] duration-150 active:scale-[0.98]',
        wrap ? 'h-auto min-h-[36px] py-1.5 whitespace-normal text-center leading-snug' : 'whitespace-nowrap',
        roundedClass,
        size === 'lg' && 'h-auto min-h-[44px] px-5 text-body-semibold',
        className,
      )}
      {...props}
    >
      {loading && <Spinner size="xs" aria-hidden />}
      {children}
    </BoardButton>
  );
}

/** Formats ISO or YYYY-MM-DD dates safely across iOS WebKit and desktop browsers. */
export function formatDateShort(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T00:00:00`)
    : new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function toCalendarDateSafe(raw: string): CalendarDate | null {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  try {
    return parseDate(trimmed);
  } catch {
    return null;
  }
}

function DateInputField({
  label,
  error,
  className = '',
  value,
  placeholder,
  onChange,
  disabled,
  min,
  max,
  id,
  'aria-label': ariaLabel,
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const strVal = typeof value === 'string' ? value : '';
  const formatted = formatDateShort(strVal);
  const calendarValue = toCalendarDateSafe(strVal);
  const minValue = typeof min === 'string' ? toCalendarDateSafe(min) ?? undefined : undefined;
  const maxValue = typeof max === 'string' ? toCalendarDateSafe(max) ?? undefined : undefined;

  return (
    <div className="block w-full min-w-0">
      {label && (
        <span className="mb-1.5 block truncate text-footnote-medium text-text-secondary">
          {label}
        </span>
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || label || 'Select date'}
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={cx(
          'relative flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border bg-[var(--fintech-surface-soft)] px-3.5 text-body-regular transition-colors duration-150 outline-none focus-visible:border-border-focus focus-visible:ring-2 focus-visible:ring-border-focus-ring/25 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55',
          error ? 'border-status-rose-text' : 'border-border-default hover:border-border-strong',
          className,
        )}
      >
        <span
          className={cx(
            'truncate tabular-nums',
            formatted ? 'text-text-primary font-medium' : 'text-text-placeholder',
          )}
        >
          {formatted || placeholder || 'Select date'}
        </span>
        <RiCalendarLine className="h-4 w-4 shrink-0 text-text-secondary" aria-hidden="true" />
      </button>
      <DatePicker
        triggerRef={triggerRef}
        isOpen={open}
        onOpenChange={setOpen}
        value={calendarValue}
        minValue={minValue}
        maxValue={maxValue}
        isDisabled={disabled}
        aria-label={ariaLabel || label || 'Select date'}
        onChange={(nextDate) => {
          if (!onChange) return;
          const nextValue = nextDate ? nextDate.toString() : '';
          const synthetic = {
            target: { value: nextValue },
            currentTarget: { value: nextValue },
          } as unknown as React.ChangeEvent<HTMLInputElement>;
          onChange(synthetic);
        }}
      />
      {error && <span className="mt-1 block text-caption-1-regular text-status-rose-text">{error}</span>}
    </div>
  );
}

export function Input({
  label,
  error,
  className = '',
  type,
  value,
  placeholder,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  if (type === 'date') {
    return (
      <DateInputField
        label={label}
        error={error}
        className={className}
        value={value}
        placeholder={placeholder}
        {...props}
      />
    );
  }

  return (
    <label className="block w-full min-w-0">
      {label && (
        <span className="mb-1.5 block truncate text-footnote-medium text-text-secondary">
          {label}
        </span>
      )}
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        className={cx(
          'w-full min-w-0 min-h-[40px] rounded-xl border bg-[var(--fintech-surface-soft)] px-3.5 text-body-regular text-text-primary placeholder:text-text-placeholder outline-none transition-colors duration-150',
          error
            ? 'border-status-rose-text focus:border-status-rose-text'
            : 'border-border-default focus:border-border-focus',
          className,
        )}
        {...props}
      />
      {error && <span className="mt-1 block text-caption-1-regular text-status-rose-text">{error}</span>}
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
    <label className="block w-full min-w-0">
      {label && (
        <span className="mb-1.5 block truncate text-footnote-medium text-text-secondary">
          {label}
        </span>
      )}
      <div className="relative w-full min-w-0">
        <select
          className={cx(
            'h-10 w-full min-w-0 appearance-none rounded-xl border border-border-default bg-[var(--fintech-surface-soft)] pl-3.5 pr-9 text-body-regular text-text-primary outline-none transition-colors duration-150 focus:border-border-focus cursor-pointer',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <RiArrowDownSLine
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
          aria-hidden="true"
        />
      </div>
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
        <span className="mb-1.5 block text-footnote-medium text-text-secondary">{label}</span>
      )}
      <textarea
        className={cx(
          'w-full min-h-[88px] rounded-xl border border-border-default bg-[var(--fintech-surface-soft)] p-3.5 text-body-regular text-text-primary placeholder:text-text-placeholder outline-none transition-colors duration-150 focus:border-border-focus',
          className,
        )}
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
  const map: Record<'red' | 'green' | 'orange' | 'blue' | 'neutral', ChipColor> = {
    red: 'rose',
    green: 'lime',
    orange: 'orange',
    blue: 'blue',
    neutral: 'soft',
  };
  return (
    <Chip variant="caption" color={map[tone]} className="rounded-full px-2.5 py-0.5">
      {children}
    </Chip>
  );
}

const STATUS_DOT_CLASSES: Record<'red' | 'green' | 'orange' | 'blue' | 'neutral', string> = {
  red: 'bg-[#dc2626] dark:bg-[#f87171]',
  green: 'bg-[#16a34a] dark:bg-[#4ade80]',
  orange: 'bg-[#d97706] dark:bg-[#fbbf24]',
  blue: 'bg-[#2563eb] dark:bg-[#60a5fa]',
  neutral: 'bg-text-primary',
};

/** Minimal dot + text status indicator keeping cards quiet without tinted pills. */
export function StatusDot({
  children,
  tone = 'neutral',
  className = '',
  pulse = false,
}: {
  children: React.ReactNode;
  tone?: 'red' | 'green' | 'orange' | 'blue' | 'neutral';
  className?: string;
  pulse?: boolean;
}) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 font-semibold text-text-primary transition-colors duration-200',
        className,
      )}
    >
      <span className="relative flex h-2 w-2 shrink-0 items-center justify-center" aria-hidden="true">
        {pulse && (
          <span
            className={cx(
              'absolute inline-flex h-full w-full animate-ping rounded-full opacity-55 motion-reduce:hidden',
              STATUS_DOT_CLASSES[tone],
            )}
          />
        )}
        <span
          className={cx(
            'relative h-1.5 w-1.5 rounded-full transition-colors duration-200',
            STATUS_DOT_CLASSES[tone],
          )}
        />
      </span>
      <span>{children}</span>
    </span>
  );
}

const ODOMETER_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/**
 * Animated vertical digit-wheel string display (currency or percentage).
 * Keeps non-numeric glyphs (₹, commas, %, units) crisp while rolling digits smoothly.
 */
export function OdometerText({
  value,
  className = '',
}: {
  value: string;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setSettled(true);
      return;
    }
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => setSettled(true));
    });
    return () => cancelAnimationFrame(raf1);
  }, []);

  let digitIdx = 0;

  return (
    <span className={cx('tabular-nums inline-flex items-baseline', className)} aria-label={value}>
      <span className="odo-wrap" aria-hidden="true">
        {Array.from(value).map((ch, charPos) => {
          if (ch >= '0' && ch <= '9') {
            const delayMs = digitIdx * 55;
            digitIdx += 1;
            const targetRow = settled ? Number(ch) : 0;
            return (
              <span key={`d-${charPos}`} className="odo-col">
                <span
                  className="odo-strip"
                  style={{
                    transform: `translateY(-${targetRow * 10}%)`,
                    transitionDelay: `${delayMs}ms`,
                  }}
                >
                  {ODOMETER_DIGITS.map((d) => (
                    <span key={d} className="odo-digit">
                      {d}
                    </span>
                  ))}
                </span>
              </span>
            );
          }
          return <span key={`c-${charPos}`}>{ch}</span>;
        })}
      </span>
    </span>
  );
}

export function Money({
  paise,
  compact = false,
  animate = false,
  className = '',
}: {
  paise: number;
  compact?: boolean;
  animate?: boolean;
  className?: string;
}) {
  const formatted = formatINR(paise, { compact });
  if (animate) {
    return <OdometerText value={formatted} className={className} />;
  }
  return <span className={cx('tabular-nums', className)}>{formatted}</span>;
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
      className={cx(
        'inline-flex items-center gap-1.5 rounded-md px-1 -mx-1 py-0.5 text-left doc-code text-body-semibold text-text-primary transition-all duration-150 hover:bg-[var(--fintech-surface-soft)] active:scale-[0.98] cursor-pointer',
        copied && 'bg-status-lime-background/50',
      )}
    >
      <span>{code}</span>
      {copied ? (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-sans font-semibold text-status-lime-text anim-status-pop">
          <RiCheckLine className="h-3.5 w-3.5" />
          Copied
        </span>
      ) : (
        <RiFileCopyLine className="h-3.5 w-3.5 text-foreground-icon-tertiary" />
      )}
    </button>
  );
}

export function OrderStepper({ status, cancelReason }: { status: string; cancelReason?: string }) {
  const stepIndex =
    status === 'DELIVERED'
      ? 4
      : status === 'DISPATCHED' || status === 'PARTIALLY_DELIVERED'
        ? 3
        : status === 'PROCESSING' || status === 'READY_FOR_DISPATCH'
          ? 2
          : status === 'CONFIRMED'
            ? 1
            : status === 'CANCELLED'
              ? -1
              : 0;

  if (stepIndex === -1) {
    return (
      <div className="anim-status-pop rounded-xl border border-[#dc2626]/20 bg-status-rose-background px-3 py-2 text-caption-1-medium text-status-rose-text">
        <span>Order cancelled</span>
        {cancelReason ? <span className="mt-0.5 block text-[11.5px] opacity-90">Reason: {cancelReason}</span> : null}
      </div>
    );
  }

  const steps = ['New', 'Confirmed', 'Processing', 'Dispatched', 'Delivered'];
  const progressPct = (stepIndex / (steps.length - 1)) * 100;

  return (
    <div className="w-full pt-1">
      <div className="relative flex items-center justify-between">
        <div className="absolute left-3 right-3 top-1/2 h-[2px] -translate-y-1/2 bg-border-strong/60" />
        <div
          className="absolute left-3 top-1/2 h-[2px] -translate-y-1/2 bg-text-primary transition-[width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: stepIndex === 0 ? '0%' : `calc(${progressPct}% - ${(24 * stepIndex) / (steps.length - 1)}px)`,
          }}
        />
        {steps.map((label, idx) => {
          const done = idx <= stepIndex;
          const isCurrent = idx === stepIndex && stepIndex < steps.length - 1;
          return (
            <div key={label} className="relative z-10 flex flex-col items-center">
              <div
                className={cx(
                  'flex h-6 w-6 items-center justify-center rounded-full transition-all duration-300',
                  done
                    ? 'bg-text-primary text-[var(--fintech-canvas)] shadow-xs'
                    : 'border-2 border-border-strong bg-[var(--fintech-surface)] text-transparent',
                  isCurrent && 'ring-4 ring-text-primary/12',
                )}
              >
                {done ? (
                  <RiCheckLine className="h-3.5 w-3.5" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-border-strong" />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1 text-center text-[10.5px] font-medium sm:text-caption-1-medium">
        {steps.map((label, idx) => (
          <span
            key={label}
            className={cx(
              'truncate transition-colors duration-200',
              idx === 0 && 'text-left',
              idx === steps.length - 1 && 'text-right',
              idx <= stepIndex ? 'font-semibold text-text-primary' : 'text-text-tertiary',
            )}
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
    <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-background-secondary-default text-foreground-icon-secondary">
        {icon}
      </div>
      <h3 className="text-headline-semibold text-text-primary">{title}</h3>
      {description && (
        <p className="mt-1 max-w-xs text-footnote-regular text-text-secondary">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

const openSheetStack: symbol[] = [];

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  onBack,
  headerActions,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  onBack?: () => void;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const prefersReducedMotion = useReducedMotion();
  const { progress: scrollProgress, onScroll: onBodyScroll, reset: resetScrollFade } = useScrollFade();
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!open) {
      resetScrollFade();
      setViewportHeight(null);
      return;
    }

    const sheetToken = Symbol('sheet');
    openSheetStack.push(sheetToken);

    const updateViewport = () => {
      const vv = window.visualViewport;
      if (vv && vv.height > 0) {
        setViewportHeight(Math.floor(vv.height));
      }
    };
    updateViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', updateViewport);
    window.addEventListener('resize', updateViewport);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openSheetStack[openSheetStack.length - 1] === sheetToken) {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    if (openSheetStack.length === 1) {
      document.body.style.overflow = 'hidden';
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      const idx = openSheetStack.lastIndexOf(sheetToken);
      if (idx !== -1) openSheetStack.splice(idx, 1);
      vv?.removeEventListener('resize', updateViewport);
      window.removeEventListener('resize', updateViewport);
      if (openSheetStack.length === 0) {
        document.body.style.overflow = prevOverflow;
      }
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, resetScrollFade]);

  if (typeof document === 'undefined') return null;

  const duration = prefersReducedMotion ? 0 : 0.28;
  const drawerViewportHeight = viewportHeight ? `${viewportHeight}px` : '100dvh';
  const sizeClass =
    size === 'xl'
      ? 'w-full sm:max-w-[94vw] lg:w-[min(1040px,78vw)] lg:max-w-none'
      : size === 'lg'
        ? 'w-full sm:max-w-2xl'
        : 'w-full sm:max-w-lg';

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          style={{ height: drawerViewportHeight }}
          className="fixed inset-x-0 top-0 z-[80] flex justify-end sm:p-3"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            className="absolute inset-0 bg-black/35 backdrop-blur-[1.5px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration, ease: [0.32, 0.72, 0, 1] }}
            className={cx(
              'relative z-10 flex h-full max-h-full flex-col border-l border-border-default bg-[var(--fintech-surface)] shadow-2xl sm:rounded-3xl sm:border',
              sizeClass,
              !footer && 'pb-safe',
            )}
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-separator-border px-5 pb-3.5 pt-[max(14px,env(safe-area-inset-top))] sm:py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-[var(--fintech-surface-soft)] text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary active:scale-95 cursor-pointer"
                    aria-label="Go back"
                  >
                    <RiArrowLeftLine className="h-4 w-4" />
                  </button>
                )}
                <div className="min-w-0">
                  <h2 className="truncate text-headline-semibold text-text-primary">{title}</h2>
                  {subtitle && (
                    <p className="truncate text-caption-1-regular text-text-secondary">{subtitle}</p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {headerActions}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-[var(--fintech-surface-soft)] text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary active:scale-95 cursor-pointer"
                  aria-label="Close panel"
                >
                  <RiCloseLine className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>
            <div className="relative min-h-0 flex-1 overflow-hidden">
              <div
                onScroll={onBodyScroll}
                className={cx(
                  'h-full overflow-y-auto py-4',
                  size === 'xl' ? 'px-4 sm:px-6' : 'px-5',
                )}
              >
                {children}
              </div>
              <ScrollFade progress={scrollProgress} surfaceClassName="from-[var(--fintech-surface)]" />
            </div>
            {footer && (
              <div className="pb-safe shrink-0 border-t border-separator-border bg-[var(--fintech-surface)] px-5 py-3.5 sm:rounded-b-3xl">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Shared multi-step progress header used inside mobile/desktop modal flows. */
export function StepProgress({
  steps,
  currentStep,
  onSelectStep,
  allowJump = false,
}: {
  steps: string[];
  currentStep: number;
  onSelectStep?: (idx: number) => void;
  allowJump?: boolean;
}) {
  return (
    <div className="mb-4 space-y-2">
      <div className="flex items-center justify-between text-[11.5px] font-medium text-text-secondary">
        <span>
          Step {currentStep + 1} of {steps.length} ·{' '}
          <strong className="font-semibold text-text-primary">{steps[currentStep]}</strong>
        </span>
      </div>
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      >
        {steps.map((label, idx) => {
          const active = idx === currentStep;
          const done = idx < currentStep;
          const clickable = allowJump || idx < currentStep;
          return (
            <button
              key={label}
              type="button"
              disabled={!clickable || !onSelectStep}
              onClick={() => clickable && onSelectStep?.(idx)}
              className={cx(
                'flex flex-col gap-1 text-left focus-visible:outline-none',
                clickable && onSelectStep ? 'cursor-pointer' : 'cursor-default',
              )}
            >
              <span className="h-1.5 w-full overflow-hidden rounded-full bg-border-default/70">
                <span
                  className={cx(
                    'block h-full rounded-full bg-text-primary transition-[width] duration-200',
                    done || active ? 'w-full' : 'w-0',
                  )}
                />
              </span>
              <span
                className={cx(
                  'truncate text-[11px] font-semibold',
                  active ? 'text-text-primary' : 'text-text-tertiary',
                )}
              >
                {idx + 1}. {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Accessible monochrome switch toggle built on React Aria for settings and product forms. */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <AriaSwitch
      isSelected={checked}
      onChange={onChange}
      className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl bg-[var(--fintech-surface-soft)] px-3.5 py-2.5 text-left select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      {({ isSelected, isFocusVisible }) => (
        <>
          <div className="min-w-0">
            <span className="block text-[13.5px] font-medium text-text-primary">{label}</span>
            {description && (
              <span className="block text-[11.5px] text-text-secondary">{description}</span>
            )}
          </div>
          <span
            aria-hidden="true"
            className={cx(
              'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150',
              isSelected
                ? 'bg-text-primary'
                : 'border border-border-default bg-[var(--fintech-surface)]',
              isFocusVisible && 'ring-2 ring-border-focus ring-offset-2',
            )}
          >
            <span
              className={cx(
                'h-4.5 w-4.5 rounded-full transition-transform duration-150 shadow-xs',
                isSelected
                  ? 'translate-x-4 bg-background-primary-default'
                  : 'translate-x-0 bg-text-tertiary',
              )}
            />
          </span>
        </>
      )}
    </AriaSwitch>
  );
}

export function PageLoader({
  label,
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  if (fullScreen) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--fintech-canvas)] px-6 py-10">
        <div className="animate-page flex w-full max-w-sm flex-col items-center gap-6 text-center">
          <div className="flex flex-col items-center">
            <BrandLogo className="mb-3 h-14 w-14 rounded-2xl shadow-sm" />
            <p className="text-title-3-semibold text-text-primary">Kalaa Enterprise</p>
            <p className="mt-0.5 text-caption-1-medium text-text-tertiary">By Bhairav Khatri</p>
          </div>

          <div className="fintech-black-card inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-caption-1-semibold text-white shadow-md">
            <Spinner size="sm" className="text-white" aria-hidden />
            <span>{label || 'Syncing workspace...'}</span>
          </div>

          <div className="w-full space-y-3 opacity-80" aria-busy="true">
            <Skeleton className="h-24 w-full rounded-[20px]" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-16 w-full rounded-[16px]" />
              <Skeleton className="h-16 w-full rounded-[16px]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-page w-full space-y-4" aria-busy="true">
      {label && (
        <div className="flex items-center gap-2 px-1 text-caption-1-medium text-text-secondary">
          <Spinner size="sm" className="text-text-primary" aria-hidden />
          <span>{label}</span>
        </div>
      )}
      <Skeleton className="h-40 w-full rounded-[22px]" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Skeleton className="h-20 w-full rounded-[18px]" />
        <Skeleton className="h-20 w-full rounded-[18px]" />
        <Skeleton className="h-20 w-full rounded-[18px]" />
        <Skeleton className="h-20 w-full rounded-[18px]" />
      </div>
      <div className="space-y-2.5">
        <Skeleton className="h-20 w-full rounded-[20px]" />
        <Skeleton className="h-20 w-full rounded-[20px]" />
      </div>
    </div>
  );
}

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
    <Card>
      <div className="mb-2.5 flex items-center gap-2 px-1 text-caption-1-medium text-text-secondary">
        {icon}
        <span>{title}</span>
      </div>
      <div className="divide-y divide-separator-border rounded-xl bg-[var(--fintech-surface-soft)] px-4">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-3 py-3 text-body-regular"
          >
            <span className="text-text-secondary">{row.label}</span>
            <span className="text-right font-medium text-text-primary">{row.value}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
