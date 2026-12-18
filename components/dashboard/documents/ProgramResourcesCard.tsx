// components/dashboard/documents/ProgramResourcesCard.tsx
import Link from 'next/link';
import { ArrowUpRight, Download, FileDown, FileText } from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import {
  type DocumentItem,
  formatDocumentDateLabel,
  formatDocumentTypeLabel,
  getProgramResourceDetailHref,
} from '@/lib/dashboard/documents';
import { BUSINESS_TIMEZONE } from '@/lib/format/deadline';
import ListCard from '@/components/dashboard/ui/ListCard';
import DocumentRow from '@/components/dashboard/documents/DocumentRow';

const listTheme = componentsTheme.dashboardList;

interface ProgramResourcesCardProps {
  resources: DocumentItem[];
  /** Gates the "Updated" date's timezone; see hooks/useHydrated.ts. */
  hydrated: boolean;
}

export default function ProgramResourcesCard({ resources, hydrated }: ProgramResourcesCardProps) {
  return (
    <ListCard title="Program Resources">
      <ul className={listTheme.list}>
        {resources.map(item => (
          <DocumentRow
            key={item.id}
            tone={item.fileUrl ? 'emerald' : 'slate'}
            caption={item.fileUrl ? 'Ready' : 'Info'}
            icon={item.fileUrl ? FileDown : FileText}
            eyebrow={formatDocumentTypeLabel(item.documentType)}
            title={item.title}
            meta={
              item.updatedAt ? (
                <span className="text-xs text-slate-600" suppressHydrationWarning>
                  Updated{' '}
                  {formatDocumentDateLabel(
                    item.updatedAt,
                    hydrated ? undefined : { timeZone: BUSINESS_TIMEZONE },
                  )}
                </span>
              ) : undefined
            }
            actions={
              <>
                {item.fileUrl ? (
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={listTheme.primaryButton}
                    download
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download<span className="sr-only"> {item.title}</span>
                  </a>
                ) : null}
                <Link href={getProgramResourceDetailHref(item.id)} className={listTheme.secondaryButton}>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  View details<span className="sr-only"> for {item.title}</span>
                </Link>
              </>
            }
          />
        ))}
      </ul>
    </ListCard>
  );
}
