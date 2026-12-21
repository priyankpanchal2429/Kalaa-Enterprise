import { useApp } from '@/contexts/AppContext';
import { Chip } from '@/components/base/badges/chip';
import { cx } from '@/utils/cx';

export function BrandLogo({
  className = 'h-9 w-9 rounded-lg',
}: {
  className?: string;
}) {
  const { theme } = useApp();
  const src = theme === 'dark' ? '/icon-192.png' : '/logo-light-192.png';
  return (
    <img
      src={src}
      alt="Kalaa Enterprise"
      className={cx(
        'shrink-0 border border-border-default bg-background-primary-default object-cover',
        className,
      )}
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
    sm: 'h-8 w-8 rounded-lg',
    md: 'h-9 w-9 rounded-lg',
    lg: 'h-12 w-12 rounded-xl',
  }[size];

  const titleClass = {
    sm: 'text-body-semibold text-text-primary',
    md: 'text-headline-semibold text-text-primary',
    lg: 'text-title-2-semibold text-text-primary',
  }[size];

  const subtitleClass = {
    sm: 'text-caption-2-medium text-text-tertiary',
    md: 'text-caption-1-medium text-text-tertiary',
    lg: 'text-footnote-medium text-text-tertiary',
  }[size];

  if (align === 'center') {
    return (
      <div className="flex flex-col items-center text-center">
        <BrandLogo className={cx(logoClass, 'mb-3')} />
        <div className="flex items-center gap-2">
          <h1 className={titleClass}>Kalaa Enterprise</h1>
          {badge && (
            <Chip variant="caption" color="soft">
              {badge}
            </Chip>
          )}
        </div>
        <p className={cx(subtitleClass, 'mt-1')}>By Bhairav Khatri</p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <BrandLogo className={logoClass} />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className={cx(titleClass, 'truncate')}>Kalaa Enterprise</p>
          {badge && (
            <Chip variant="caption" color="soft" className="shrink-0">
              {badge}
            </Chip>
          )}
        </div>
        <p className={cx(subtitleClass, 'mt-0.5 truncate')}>By Bhairav Khatri</p>
      </div>
    </div>
  );
}
