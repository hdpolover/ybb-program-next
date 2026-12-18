// components/dashboard/support/TicketListCard.tsx
import Image from 'next/image';
import { RefreshCw, Search } from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import EmptyState from '@/components/ui/EmptyState';
import ListCard, { ListRowsSkeleton } from '@/components/dashboard/ui/ListCard';
import TicketRow from '@/components/dashboard/support/TicketRow';
import type { TicketListItem } from '@/components/dashboard/support/ticketDisplay';

const listTheme = componentsTheme.dashboardList;

interface TicketListCardProps {
  /** Already filtered by the search. */
  tickets: TicketListItem[];
  totalCount: number;
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  onRefresh: () => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function TicketListCard({
  tickets,
  totalCount,
  loading,
  search,
  onSearchChange,
  onRefresh,
  selectedId,
  onSelect,
}: TicketListCardProps) {
  const isSearching = search.trim().length > 0;

  return (
    <ListCard
      title="My Tickets"
      aside={
        // Outlined in the header's own text colour so it reads on any brand.
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-current px-3.5 text-xs font-semibold transition hover:bg-[color-mix(in_srgb,currentColor_15%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      }
    >
      {totalCount > 0 ? (
        <div className="mb-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={event => onSearchChange(event.target.value)}
              placeholder="Search tickets"
              aria-label="Search by ticket number, subject or category"
              className="min-h-10 w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
            />
          </div>
          {isSearching ? (
            <p className="mt-2 text-xs text-slate-600" role="status">
              {tickets.length} of {totalCount} tickets
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Skeleton on the first load only. The page reloads the list on every
          selection, and swapping the rows out would reset the list's scroll and
          shift the detail pane under the participant. */}
      {loading && totalCount === 0 ? (
        <ListRowsSkeleton />
      ) : tickets.length === 0 ? (
        <EmptyState
          className="w-full rounded-xl bg-slate-50 px-6 py-10 text-center"
          icon={
            <Image
              src="/img/tablenotfounds.png"
              alt=""
              width={160}
              height={144}
              className="h-auto max-h-36 w-auto"
            />
          }
          title={isSearching ? 'No tickets match your search' : 'No tickets yet'}
          description={
            isSearching
              ? 'Try a ticket number, a word from the subject, or a category.'
              : 'Use Create Ticket to ask the team a question. The conversation will appear here.'
          }
        />
      ) : (
        <ul aria-busy={loading} className={`-mx-2 px-0.5 xl:max-h-[720px] xl:overflow-y-auto ${listTheme.list}`}>
          {tickets.map(ticket => (
            <TicketRow
              key={ticket.id}
              ticket={ticket}
              isSelected={selectedId === ticket.id}
              onSelect={() => onSelect(ticket.id)}
            />
          ))}
        </ul>
      )}
    </ListCard>
  );
}
