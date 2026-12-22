import type { ComponentType } from 'react';
import { NavLink } from 'react-router-dom';
import { prefetchRoute } from '@/lib/cache';
import { cx } from '@/utils/cx';

export interface MobileDockItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
}

export function MobileDock({
  items,
  ariaLabel,
}: {
  items: MobileDockItem[];
  ariaLabel: string;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-safe lg:hidden">
      <nav
        aria-label={ariaLabel}
        className="fintech-dock pointer-events-auto mb-2 flex w-[90%] max-w-[356px] items-center justify-between gap-1 rounded-full border border-border-default p-1.5"
      >
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onPointerDown={() => prefetchRoute(to)}
            onMouseEnter={() => prefetchRoute(to)}
            className={({ isActive }) =>
              cx(
                'flex h-11 touch-manipulation items-center justify-center gap-1.5 rounded-full text-[11.5px] font-semibold transition-colors duration-100 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                isActive
                  ? 'fintech-black-card flex-[1.7] px-3.5 text-white shadow-sm'
                  : 'flex-1 text-text-secondary hover:text-text-primary',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {isActive && <span className="truncate">{label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
