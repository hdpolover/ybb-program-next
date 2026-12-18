// components/dashboard/documents/DocumentRow.tsx
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import StatusTile, { type Tone } from '@/components/dashboard/ui/StatusTile';

const listTheme = componentsTheme.dashboardList;

interface DocumentRowProps {
  tone: Tone;
  caption: string;
  icon: LucideIcon;
  eyebrow?: string;
  title: string;
  description?: string;
  /** Badges or a date, on one wrapping line under the title. */
  meta?: ReactNode;
  actions?: ReactNode;
  /** Full-width content under the row, such as an upload flow or a notice. */
  children?: ReactNode;
}

export default function DocumentRow({
  tone,
  caption,
  icon,
  eyebrow,
  title,
  description,
  meta,
  actions,
  children,
}: DocumentRowProps) {
  return (
    <li className={listTheme.row}>
      <StatusTile tone={tone} caption={caption} icon={icon} />

      <div className={listTheme.rowIdentity}>
        {eyebrow ? <p className={`break-words ${listTheme.rowEyebrow}`}>{eyebrow}</p> : null}
        <p className={listTheme.rowLabel}>{title}</p>
        {description ? (
          <p className="mt-0.5 break-words text-xs leading-relaxed text-slate-600">{description}</p>
        ) : null}
        {meta ? <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">{meta}</div> : null}
      </div>

      {actions ? <div className={listTheme.rowActions}>{actions}</div> : null}
      {children ? <div className="min-w-0 basis-full">{children}</div> : null}
    </li>
  );
}
