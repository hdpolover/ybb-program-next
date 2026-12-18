// components/dashboard/support/ticketDisplay.ts
import type { Tone } from '@/components/dashboard/ui/StatusTile';

export interface TicketListItem {
  id: string;
  ticketNumber: string;
  category: string;
  subCategory?: string | null;
  subject: string;
  status: string;
  priority: string;
  updatedAt: string;
  unreadCount?: number;
  hasUnreadAdminReply?: boolean;
}

export interface TicketStatusDisplay {
  tone: Tone;
  /** The word on the tile. */
  caption: string;
  /** The full status, only where the tile word shortens it; null when the tile already says it. */
  badge: string | null;
}

const STATUS: Record<string, TicketStatusDisplay> = {
  open: { tone: 'amber', caption: 'Open', badge: null },
  in_progress: { tone: 'amber', caption: 'Active', badge: 'In Progress' },
  waiting_response: { tone: 'amber', caption: 'Waiting', badge: 'Waiting Response' },
  resolved: { tone: 'emerald', caption: 'Solved', badge: null },
  closed: { tone: 'slate', caption: 'Closed', badge: null },
};

/** Tile colour, band word and badge for a ticket; a status the API adds later stays neutral. */
export function describeTicketStatus(status: string): TicketStatusDisplay {
  return STATUS[status] ?? { tone: 'slate', caption: 'Ticket', badge: toTitleCaseFromToken(status) };
}

/** Either backend signal counts: an unread counter or the explicit flag. */
export function hasUnreadReply(ticket: Pick<TicketListItem, 'unreadCount' | 'hasUnreadAdminReply'>): boolean {
  return (ticket.unreadCount !== undefined && ticket.unreadCount > 0) || ticket.hasUnreadAdminReply === true;
}

/** Only raised priorities are worth a badge; "Normal" on every row is noise. */
export function raisedPriorityTone(priority: string): Tone | null {
  if (priority === 'urgent') return 'rose';
  if (priority === 'high') return 'amber';
  return null;
}

/** The last-activity date for the tile; null when the API value is unusable. */
export function toTicketDate(value: string | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toTitleCaseFromToken(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
