// __tests__/dashboardListDisplay.test.ts
//
// The documents and support ticket rows show state as a coloured tile and a
// short word instead of table columns. Pin which state each row resolves to,
// because the tile is now the only place some of it is said.

import { describe, it, expect } from 'vitest';

import {
  certificateTone,
  describeMyDocument,
} from '@/components/dashboard/documents/documentRowDisplay';
import {
  describeTicketStatus,
  hasUnreadReply,
  raisedPriorityTone,
  toTicketDate,
} from '@/components/dashboard/support/ticketDisplay';

describe('describeMyDocument', () => {
  it('follows the signed-copy review for an agreement letter', () => {
    const agreement = (submissionStatus?: string) =>
      describeMyDocument({ documentType: 'agreement_letter', submissionStatus });

    expect(agreement()).toMatchObject({ state: 'to-sign', tone: 'amber', caption: 'To sign' });
    expect(agreement('pending_upload').state).toBe('to-sign');
    expect(agreement('uploaded')).toMatchObject({ state: 'in-review', tone: 'amber' });
    expect(agreement('approved')).toMatchObject({ state: 'signed', tone: 'emerald' });
    expect(agreement('rejected')).toMatchObject({ state: 'redo', tone: 'rose' });
    expect(agreement('revision_requested').state).toBe('redo');
  });

  it('calls an invitation letter ready only when it is downloadable', () => {
    const letter = (downloadable?: boolean) =>
      describeMyDocument({ documentType: 'letter_of_acceptance', downloadable });

    expect(letter(true)).toMatchObject({ state: 'ready', tone: 'emerald' });
    expect(letter(false)).toMatchObject({ state: 'locked', tone: 'slate', caption: 'Locked' });
    // No release information at all: neither offered nor explained, as before.
    expect(letter(undefined).state).toBe('info');
  });

  it('keeps any other document neutral', () => {
    expect(describeMyDocument({ documentType: 'template', downloadable: true }).state).toBe('info');
  });
});

describe('certificateTone', () => {
  it('colours the two known statuses and leaves the rest neutral', () => {
    expect(certificateTone('Approved')).toBe('emerald');
    expect(certificateTone('Ongoing')).toBe('amber');
    expect(certificateTone('Revoked')).toBe('slate');
  });
});

describe('ticket display', () => {
  it('maps every known status and survives an unknown one', () => {
    expect(describeTicketStatus('open')).toEqual({ tone: 'amber', caption: 'Open' });
    expect(describeTicketStatus('in_progress').caption).toBe('Active');
    expect(describeTicketStatus('waiting_response').tone).toBe('amber');
    expect(describeTicketStatus('resolved')).toEqual({ tone: 'emerald', caption: 'Solved' });
    expect(describeTicketStatus('closed').tone).toBe('slate');
    expect(describeTicketStatus('escalated')).toEqual({ tone: 'slate', caption: 'Ticket' });
  });

  it('treats either backend signal as an unread reply', () => {
    expect(hasUnreadReply({ unreadCount: 2 })).toBe(true);
    expect(hasUnreadReply({ hasUnreadAdminReply: true })).toBe(true);
    expect(hasUnreadReply({ unreadCount: 0, hasUnreadAdminReply: false })).toBe(false);
    expect(hasUnreadReply({})).toBe(false);
  });

  it('badges only raised priorities', () => {
    expect(raisedPriorityTone('urgent')).toBe('rose');
    expect(raisedPriorityTone('high')).toBe('amber');
    expect(raisedPriorityTone('normal')).toBeNull();
    expect(raisedPriorityTone('low')).toBeNull();
  });

  it('returns no date for a missing or unparseable update time', () => {
    expect(toTicketDate(undefined)).toBeNull();
    expect(toTicketDate('not-a-date')).toBeNull();
    expect(toTicketDate('2026-12-18T07:00:00.000Z')?.toISOString()).toBe('2026-12-18T07:00:00.000Z');
  });
});
