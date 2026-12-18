// components/dashboard/ui/StatusTile.tsx
import type { LucideIcon } from 'lucide-react';

/** Colour family of a list row. The same four the payments summary cards use. */
export type Tone = 'emerald' | 'amber' | 'rose' | 'slate';

// Band text pairs are picked for AA contrast, which is why amber is dark-on-bright.
const TILE: Record<Tone, { tile: string; band: string }> = {
  emerald: { tile: 'bg-emerald-50 text-emerald-900 ring-emerald-200', band: 'bg-emerald-700 text-white' },
  amber: { tile: 'bg-amber-50 text-amber-950 ring-amber-200', band: 'bg-amber-400 text-amber-950' },
  rose: { tile: 'bg-rose-50 text-rose-900 ring-rose-200', band: 'bg-rose-600 text-white' },
  slate: { tile: 'bg-slate-50 text-slate-700 ring-slate-200', band: 'bg-slate-600 text-white' },
};

/** Badge fill for the same tones; pair with the list theme's `badgeBase`. */
export const TONE_BADGE: Record<Tone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
};

// The viewer's own timezone, like every other date in these lists.
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric' });
const MONTH_YEAR = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });
const FULL_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

interface StatusTileProps {
  tone: Tone;
  /** One short word on the band: what the tile's colour or date means. */
  caption: string;
  /** Shown when there is no date. */
  icon: LucideIcon;
  /** Rendered as a calendar leaf in place of the icon. */
  date?: Date | null;
}

/**
 * The anchor of a list row: its colour is the state, its band names it, and
 * the body is the date that matters or an icon when no date does.
 */
export default function StatusTile({ tone, caption, icon: Icon, date }: StatusTileProps) {
  const classes = TILE[tone];

  return (
    <div
      className={`flex w-16 shrink-0 flex-col self-start overflow-hidden rounded-xl text-center ring-1 ${classes.tile}`}
    >
      <p className={`px-1 py-1 text-[10px] font-bold uppercase leading-none tracking-wide ${classes.band}`}>
        {caption}
      </p>
      <div className="flex min-h-[2.75rem] flex-col items-center justify-center px-1 py-1.5">
        {date ? (
          <time dateTime={date.toISOString()} title={FULL_DATE.format(date)}>
            <span className="block text-2xl font-extrabold leading-none tabular-nums">
              {DAY.format(date)}
            </span>
            <span className="mt-1 block text-[10px] font-semibold leading-none">
              {MONTH_YEAR.format(date)}
            </span>
          </time>
        ) : (
          <Icon className="h-6 w-6" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
