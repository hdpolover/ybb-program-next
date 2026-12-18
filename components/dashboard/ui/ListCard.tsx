// components/dashboard/ui/ListCard.tsx
import type { ReactNode } from 'react';
import { componentsTheme } from '@/lib/theme/components';

const listTheme = componentsTheme.dashboardList;

interface ListCardProps {
  title: string;
  /** Sits at the end of the header bar; inherits the brand foreground colour. */
  aside?: ReactNode;
  children: ReactNode;
}

/** The card every dashboard list sits in: brand-colour header bar, padded body. */
export default function ListCard({ title, aside, children }: ListCardProps) {
  return (
    <div className={listTheme.card}>
      <div className={listTheme.header}>
        <h2 className="text-sm font-extrabold uppercase tracking-wide">{title}</h2>
        {aside}
      </div>

      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

/** Loading placeholder in the shape of a list row: tile, then two lines. */
export function ListRowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul className={listTheme.list} aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className={listTheme.row}>
          <div className="h-[4.25rem] w-16 shrink-0 animate-pulse rounded-xl bg-slate-200/70" />
          <div className={`${listTheme.rowIdentity} space-y-2`}>
            <div className="h-4 w-48 max-w-full animate-pulse rounded bg-slate-200/70" />
            <div className="h-3 w-28 max-w-full animate-pulse rounded bg-slate-200/70" />
          </div>
        </li>
      ))}
    </ul>
  );
}
