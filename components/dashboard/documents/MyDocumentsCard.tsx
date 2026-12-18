// components/dashboard/documents/MyDocumentsCard.tsx
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  FileCheck2,
  FileText,
  Hourglass,
  Lock,
  PenLine,
  type LucideIcon,
} from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import { type DocumentItem, formatDocumentDateLabel } from '@/lib/dashboard/documents';
import { BUSINESS_TIMEZONE } from '@/lib/format/deadline';
import { appendProgramId } from '@/lib/dashboard/activeProgram';
import { mailNotice } from '@/lib/dashboard/mailNotice';
import FileDownloadButton from '@/components/ui/FileDownloadButton';
import SignedCopyUpload from '@/components/dashboard/sections/documents/SignedCopyUpload';
import ListCard from '@/components/dashboard/ui/ListCard';
import DocumentRow from '@/components/dashboard/documents/DocumentRow';
import {
  describeMyDocument,
  type MyDocumentState,
} from '@/components/dashboard/documents/documentRowDisplay';

const listTheme = componentsTheme.dashboardList;

const STATE_ICON: Record<MyDocumentState, LucideIcon> = {
  ready: FileCheck2,
  locked: Lock,
  'to-sign': PenLine,
  'in-review': Hourglass,
  signed: FileCheck2,
  redo: AlertTriangle,
  info: FileText,
};

interface MyDocumentsCardProps {
  documents: DocumentItem[];
  /** Gates the "reviewed on" date's timezone; see hooks/useHydrated.ts. */
  hydrated: boolean;
  activeProgramId: string | null;
  /** Named in the release notice so "it never arrived" has an address to check. */
  email?: string;
  onUploaded: () => void;
}

/** Personal documents: agreement letters to sign and the invitation letter. */
export default function MyDocumentsCard({
  documents,
  hydrated,
  activeProgramId,
  email,
  onUploaded,
}: MyDocumentsCardProps) {
  return (
    <ListCard title="My Documents">
      <ul className={listTheme.list}>
        {documents.map(item => {
          const display = describeMyDocument(item);
          const isAgreement = item.documentType === 'agreement_letter';
          const isLetter = item.documentType === 'letter_of_acceptance';

          return (
            <DocumentRow
              key={item.id}
              tone={display.tone}
              caption={display.caption}
              icon={STATE_ICON[display.state]}
              eyebrow={
                isLetter && item.downloadable === true && item.documentNumber
                  ? `Document No. ${item.documentNumber}`
                  : undefined
              }
              title={item.title}
              description={item.description || undefined}
              actions={
                isAgreement && item.fileUrl ? (
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={listTheme.secondaryButton}
                    download
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download letter<span className="sr-only">: {item.title}</span>
                  </a>
                ) : isLetter && item.downloadable === true ? (
                  <FileDownloadButton
                    url={appendProgramId('/api/portal/loa/download', activeProgramId)}
                    fallbackName="Invitation Letter.pdf"
                    className={listTheme.primaryButton}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download letter<span className="sr-only">: {item.title}</span>
                  </FileDownloadButton>
                ) : undefined
              }
            >
              {isAgreement ? (
                <SignedCopyUpload
                  templateId={item.id}
                  submissionStatus={item.submissionStatus ?? 'pending_upload'}
                  submissionNote={item.submissionNote}
                  signedCopyUrl={item.signedCopyUrl}
                  reviewedAtLabel={
                    item.reviewedAt
                      ? formatDocumentDateLabel(
                          item.reviewedAt,
                          hydrated ? undefined : { timeZone: BUSINESS_TIMEZONE },
                        )
                      : undefined
                  }
                  onUploaded={onUploaded}
                />
              ) : isLetter && item.downloadable === false ? (
                /* The guidance is unconditional on purpose: the two reasons a letter
                   is unavailable (not submitted, or no release batch covering the
                   submission date) are indistinguishable from here, and telling
                   someone to submit is correct advice in both cases. */
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-200">
                  <div className="min-w-0 flex-[1_1_14rem] space-y-1 text-xs text-slate-600">
                    <p>
                      Your Invitation Letter will be available once released.{' '}
                      {/* The release genuinely emails them (loa.batch.released ->
                          sendLoaReadyEmail, 970 sends in production), so this is
                          where "it never arrived" actually gets decided. */}
                      {mailNotice('invitation-letter', email)}
                    </p>
                    <p>
                      Letters are only issued for submitted applications. If you have not
                      finished yours, submit it first.
                    </p>
                  </div>
                  <Link href="/dashboard/submission" className={listTheme.secondaryButton}>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    Go to my application
                  </Link>
                </div>
              ) : undefined}
            </DocumentRow>
          );
        })}
      </ul>
    </ListCard>
  );
}
