import { useApp } from '../contexts/AppContext';

export function BrandLogo({
  className = 'h-10 w-10 rounded-[10px]',
}: {
  className?: string;
}) {
  const { theme } = useApp();
  const src = theme === 'dark' ? '/icon-192.png' : '/logo-light-192.png';
  return (
    <img
      src={src}
      alt="Kalaa Enterprise"
      className={`shrink-0 border border-[var(--separator)] bg-[var(--bg-grouped)] object-cover ${className}`}
    />
  );
}

interface BrandLockupProps {
  size?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'center';
  badge?: string;
}

/** Single source of truth for the Kalaa Enterprise brand emblem, heading, and subtitle. */
export function BrandLockup({
  size = 'md',
  align = 'left',
  badge,
}: BrandLockupProps) {
  const logoClass = {
    sm: 'h-10 w-10 rounded-[10px]',
    md: 'h-10 w-10 rounded-[10px]',
    lg: 'h-14 w-14 rounded-[14px]',
  }[size];

  const titleClass = {
    sm: 'text-[15px] font-semibold leading-tight tracking-[-0.01em] text-[var(--label)]',
    md: 'text-[16px] font-semibold leading-tight tracking-[-0.01em] text-[var(--label)]',
    lg: 'text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[var(--label)]',
  }[size];

  const subtitleClass = {
    sm: 'text-[11px] font-medium leading-tight text-[var(--label-2)]',
    md: 'text-[12px] font-medium leading-tight text-[var(--label-2)]',
    lg: 'text-[13px] font-medium leading-tight text-[var(--label-2)]',
  }[size];

  if (align === 'center') {
    return (
      <div className="flex flex-col items-center text-center">
        <BrandLogo className={`${logoClass} mb-3`} />
        <div className="flex items-center gap-2">
          <h1 className={titleClass}>Kalaa Enterprise</h1>
          {badge && (
            <span className="rounded-full bg-[var(--bg-cell)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--label-2)]">
              {badge}
            </span>
          )}
        </div>
        <p className={`${subtitleClass} mt-1`}>By Bhairav Khatri</p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-3">
      <BrandLogo className={logoClass} />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className={`${titleClass} truncate`}>Kalaa Enterprise</p>
          {badge && (
            <span className="shrink-0 rounded-full bg-[var(--bg-cell)] px-2 py-0.5 text-[11px] font-medium text-[var(--label-2)]">
              {badge}
            </span>
          )}
        </div>
        <p className={`${subtitleClass} mt-0.5 truncate`}>By Bhairav Khatri</p>
      </div>
    </div>
  );
}
