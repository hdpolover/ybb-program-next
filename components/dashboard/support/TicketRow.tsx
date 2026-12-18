// components/dashboard/support/TicketRow.tsx
import { ChevronRight, MessageSquare } from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import StatusTile, { TONE_BADGE } from '@/components/dashboard/ui/StatusTile';
import {
  describeTicketStatus,
  hasUnreadReply,
  raisedPriorityTone,
  toTicketDate,
  toTitleCaseFromToken,
  type TicketListItem,
} from '@/components/dashboard/support/ticketDisplay';

const listTheme = componentsTheme.dashboardList;

const LONG_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

interface TicketRowProps {
  ticket: TicketListItem;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * The whole row opens the ticket, so it is one real button. The "View" pill at
 * its end is what says so before it is touched; the tile carries the status
 * colour and the last-activity date.
 */
export default function TicketRow({ ticket, isSelected, onSelect }: TicketRowProps) {
  const status = describeTicketStatus(ticket.status);
  const updatedAt = toTicketDate(ticket.updatedAt);
  const isUnread = hasUnreadReply(ticket);
  const priorityTone = raisedPriorityTone(ticket.priority);
  const category = ticket.subCategory
    ? `${toTitleCaseFromToken(ticket.category)}: ${toTitleCaseFromToken(ticket.subCategory)}`
    : toTitleCaseFromToken(ticket.category);

  return (
    <li className="py-1 first:pt-0 last:pb-0">
      <button
        type="button"
        onClick={onSelect}
        aria-current={isSelected ? 'true' : undefined}
        className={`flex w-full flex-wrap items-center gap-x-4 gap-y-3 rounded-xl px-2 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-900 ${
          isSelected
            ? 'bg-[color-mix(in_srgb,var(--color-primary)_8%,white)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--color-primary)_35%,white)]'
            : 'hover:bg-slate-50'
        }`}
      >
        {/* The tile is for the eye. Assistive tech gets the same two facts once,
            in words, from the line below, so the status is not read twice. */}
        <span aria-hidden="true" className="shrink-0 self-start">
          <StatusTile tone={status.tone} caption={status.caption} icon={MessageSquare} date={updatedAt} />
        </span>

        <span className={`block ${listTheme.rowIdentity}`}>
          <span className={`block ${listTheme.rowEyebrow}`}>{ticket.ticketNumber}</span>
          <span className={`block ${listTheme.rowLabel}`}>{ticket.subject}</span>
          <span className="mt-0.5 block break-words text-xs text-slate-600">{category}</span>
          <span className="sr-only">
            {toTitleCaseFromToken(ticket.status)}
            {updatedAt ? `, updated ${LONG_DATE.format(updatedAt)}` : ''}
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            {status.badge ? (
              <span aria-hidden="true" className={`${listTheme.badgeBase} ${TONE_BADGE[status.tone]}`}>
                {status.badge}
              </span>
            ) : null}
            {priorityTone ? (
              <span className={`${listTheme.badgeBase} ${TONE_BADGE[priorityTone]}`}>
                {toTitleCaseFromToken(ticket.priority)} priority
              </span>
            ) : null}
            {isUnread ? (
              <span className={`${listTheme.badgeBase} bg-primary text-primary-foreground ring-primary`}>
                New reply
              </span>
            ) : null}
          </span>
        </span>

        <span
          className={`ml-auto inline-flex min-h-9 items-center gap-1 rounded-full border px-3.5 text-xs font-semibold ${
            isSelected
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-slate-300 bg-white text-slate-700'
          }`}
        >
          {isSelected ? 'Viewing' : 'View'}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>
    </li>
  );
}
