import React from 'react';
import { RiCloseLine, RiSearchLine } from '@remixicon/react';

export interface FilterPillItem {
  key: string;
  label: string;
}

/**
 * Shared toolbar across Admin Orders, Products, Customers, and Payments views:
 * pill filters on the left + live search, counter, and actions on the right.
 */
export function DesktopToolbar({
  filters,
  activeFilter,
  onFilterChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  countLabel,
  actions,
}: {
  filters: FilterPillItem[];
  activeFilter: string;
  onFilterChange: (key: string) => void;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  countLabel?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => onFilterChange(f.key)}
            className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
              activeFilter === f.key
                ? 'fintech-black-card text-white shadow-xs'
                : 'border border-border-default bg-[var(--fintech-surface)] text-text-secondary hover:border-border-strong hover:text-text-primary'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:justify-end">
        {onSearchChange !== undefined && (
          <div className="relative flex h-10 flex-1 items-center rounded-[10px] border border-border-default bg-[var(--fintech-surface)] px-3 transition-colors focus-within:border-border-focus sm:w-56 sm:flex-none lg:h-9 lg:w-64">
            <RiSearchLine className="h-4 w-4 shrink-0 text-text-tertiary" />
            <input
              type="text"
              value={searchValue ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="ml-2 w-full bg-transparent text-body-2-regular text-text-primary placeholder:text-text-placeholder outline-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="ml-1 rounded p-0.5 text-text-tertiary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
              >
                <RiCloseLine className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
        {countLabel && (
          <span className="hidden text-caption-1-medium text-text-tertiary tabular-nums lg:inline">
            {countLabel}
          </span>
        )}
        {actions}
      </div>
    </div>
  );
}
