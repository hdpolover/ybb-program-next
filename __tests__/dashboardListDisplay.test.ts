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
import { isPaneInView } from '@/components/dashboard/support/useRevealPane';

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

describe('isPaneInView', () => {
  const VIEWPORT = 800;

  it('is false for a pane below or barely inside the fold', () => {
    expect(isPaneInView({ top: 1400, bottom: 2000 }, VIEWPORT)).toBe(false);
    expect(isPaneInView({ top: 760, bottom: 1400 }, VIEWPORT)).toBe(false);
    expect(isPaneInView({ top: -900, bottom: -100 }, VIEWPORT)).toBe(false);
  });

  it('is true once a useful part of it shows, wherever its top is', () => {
    expect(isPaneInView({ top: 60, bottom: 900 }, VIEWPORT)).toBe(true);
    expect(isPaneInView({ top: -300, bottom: 500 }, VIEWPORT)).toBe(true);
    // A pane shorter than the threshold counts when all of it shows.
    expect(isPaneInView({ top: 700, bottom: 760 }, VIEWPORT)).toBe(true);
  });
});

describe('ticket display', () => {
  it('maps every known status and survives an unknown one', () => {
    expect(describeTicketStatus('open')).toMatchObject({ tone: 'amber', caption: 'Open' });
    expect(describeTicketStatus('in_progress').caption).toBe('Active');
    expect(describeTicketStatus('waiting_response').tone).toBe('amber');
    expect(describeTicketStatus('resolved')).toMatchObject({ tone: 'emerald', caption: 'Solved' });
    expect(describeTicketStatus('closed').tone).toBe('slate');
    expect(describeTicketStatus('escalated')).toMatchObject({ tone: 'slate', caption: 'Ticket' });
  });

  it('adds a status badge only where the tile word shortens the status', () => {
    expect(describeTicketStatus('open').badge).toBeNull();
    expect(describeTicketStatus('resolved').badge).toBeNull();
    expect(describeTicketStatus('closed').badge).toBeNull();
    expect(describeTicketStatus('in_progress').badge).toBe('In Progress');
    expect(describeTicketStatus('waiting_response').badge).toBe('Waiting Response');
    // An unknown status has only the generic "Ticket" tile, so the badge carries it.
    expect(describeTicketStatus('on_hold').badge).toBe('On Hold');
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
