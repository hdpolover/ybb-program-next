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

const STATUS: Record<string, { tone: Tone; caption: string }> = {
  open: { tone: 'amber', caption: 'Open' },
  in_progress: { tone: 'amber', caption: 'Active' },
  waiting_response: { tone: 'amber', caption: 'Waiting' },
  resolved: { tone: 'emerald', caption: 'Solved' },
  closed: { tone: 'slate', caption: 'Closed' },
};

/** Tile colour and band word for a ticket; a status the API adds later stays neutral. */
export function describeTicketStatus(status: string): { tone: Tone; caption: string } {
  return STATUS[status] ?? { tone: 'slate', caption: 'Ticket' };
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
