// components/dashboard/documents/documentRowDisplay.ts
import type { Tone } from '@/components/dashboard/ui/StatusTile';

export type MyDocumentState =
  | 'ready'
  | 'locked'
  | 'to-sign'
  | 'in-review'
  | 'signed'
  | 'redo'
  | 'info';

export interface MyDocumentDisplay {
  state: MyDocumentState;
  tone: Tone;
  /** The word on the row's tile. */
  caption: string;
}

const DISPLAY: Record<MyDocumentState, { tone: Tone; caption: string }> = {
  ready: { tone: 'emerald', caption: 'Ready' },
  locked: { tone: 'slate', caption: 'Locked' },
  'to-sign': { tone: 'amber', caption: 'To sign' },
  'in-review': { tone: 'amber', caption: 'Review' },
  signed: { tone: 'emerald', caption: 'Signed' },
  redo: { tone: 'rose', caption: 'Redo' },
  info: { tone: 'slate', caption: 'Info' },
};

/**
 * Where a personal document stands, from the same fields that gate its
 * actions: an agreement letter follows its signed-copy review, an invitation
 * letter follows its release.
 */
export function describeMyDocument(item: {
  documentType?: string;
  downloadable?: boolean;
  submissionStatus?: string;
}): MyDocumentDisplay {
  const state = resolveState(item);
  return { state, ...DISPLAY[state] };
}

function resolveState(item: {
  documentType?: string;
  downloadable?: boolean;
  submissionStatus?: string;
}): MyDocumentState {
  if (item.documentType === 'agreement_letter') {
    switch (item.submissionStatus) {
      case 'uploaded':
        return 'in-review';
      case 'approved':
        return 'signed';
      case 'rejected':
      case 'revision_requested':
        return 'redo';
      default:
        return 'to-sign';
    }
  }

  if (item.documentType === 'letter_of_acceptance') {
    if (item.downloadable === true) return 'ready';
    if (item.downloadable === false) return 'locked';
  }

  return 'info';
}

/** Tone of a certificate row; any status the API invents stays neutral. */
export function certificateTone(status: string): Tone {
  if (status === 'Approved') return 'emerald';
  if (status === 'Ongoing') return 'amber';
  return 'slate';
}
