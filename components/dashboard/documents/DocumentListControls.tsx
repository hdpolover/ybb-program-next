// components/dashboard/documents/DocumentListControls.tsx
'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';

const documentsTheme = componentsTheme.dashboardDocuments;
const listTheme = componentsTheme.dashboardList;

export const TABS = ['All', 'Upload Required', 'Can Generate', 'Reference'] as const;
export type TabKey = (typeof TABS)[number];

/** Category filter. The strip scrolls sideways on its own when it does not fit. */
export function DocumentTabs({ active, onChange }: { active: TabKey; onChange: (tab: TabKey) => void }) {
  return (
    <div className={documentsTheme.tabsWrapper}>
      {TABS.map(tab => (
        <button
          key={tab}
          type="button"
          onClick={() => onChange(tab)}
          aria-pressed={active === tab}
          className={`${documentsTheme.tabButton} ${
            active === tab ? documentsTheme.tabButtonActive : documentsTheme.tabButtonInactive
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

export type SortDirection = 'asc' | 'desc';

/** Picking the active field again flips the direction; a new field starts ascending. */
export function useSort<F extends string>(initialField: F) {
  const [sort, setSort] = useState<{ field: F; direction: SortDirection }>({
    field: initialField,
    direction: 'asc',
  });

  const toggle = (field: F) =>
    setSort(prev =>
      prev.field === field
        ? { field, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { field, direction: 'asc' },
    );

  return { ...sort, toggle };
}

interface SortBarProps<F extends string> {
  options: ReadonlyArray<{ value: F; label: string }>;
  field: F;
  direction: SortDirection;
  onSort: (field: F) => void;
}

/** What the sortable column headers were, as buttons that wrap with the row width. */
export function SortBar<F extends string>({ options, field, direction, onSort }: SortBarProps<F>) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Sort by">
      <span className="text-xs font-semibold text-slate-600">Sort by</span>
      {options.map(option => {
        const isActive = option.value === field;
        const DirectionIcon = direction === 'asc' ? ArrowUp : ArrowDown;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onSort(option.value)}
            aria-pressed={isActive}
            className={`${listTheme.secondaryButton} ${isActive ? 'border-slate-900 text-slate-900' : ''}`}
          >
            {option.label}
            {isActive ? (
              <>
                <DirectionIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sr-only">{direction === 'asc' ? 'ascending' : 'descending'}</span>
              </>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
