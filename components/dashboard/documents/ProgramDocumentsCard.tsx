// components/dashboard/documents/ProgramDocumentsCard.tsx
'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { AlertTriangle, FilePlus2, FileText, Upload, type LucideIcon } from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import EmptyState from '@/components/ui/EmptyState';
import ListCard, { ListRowsSkeleton } from '@/components/dashboard/ui/ListCard';
import type { Tone } from '@/components/dashboard/ui/StatusTile';
import DocumentRow from '@/components/dashboard/documents/DocumentRow';
import {
  DocumentTabs,
  SortBar,
  useSort,
  type TabKey,
} from '@/components/dashboard/documents/DocumentListControls';

export interface ProgramDocument {
  name: string;
  description: string;
  type: string;
  category: 'reference' | 'upload_required' | 'can_generate';
}

const CATEGORY: Record<ProgramDocument['category'], { tone: Tone; caption: string; icon: LucideIcon }> = {
  upload_required: { tone: 'amber', caption: 'Upload', icon: Upload },
  can_generate: { tone: 'emerald', caption: 'Create', icon: FilePlus2 },
  reference: { tone: 'slate', caption: 'Read', icon: FileText },
};

const TAB_CATEGORY: Partial<Record<TabKey, ProgramDocument['category']>> = {
  'Upload Required': 'upload_required',
  'Can Generate': 'can_generate',
  Reference: 'reference',
};

const SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'description', label: 'Description' },
  { value: 'type', label: 'Type' },
] as const;

interface ProgramDocumentsCardProps {
  documents: ProgramDocument[];
  loading: boolean;
  error: string | null;
}

/** Documents from the older API shape: a category filter over a sortable list. */
export default function ProgramDocumentsCard({ documents, loading, error }: ProgramDocumentsCardProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('All');
  const sort = useSort<(typeof SORT_OPTIONS)[number]['value']>('name');

  const visible = useMemo(() => {
    const category = TAB_CATEGORY[activeTab];
    const items = category ? documents.filter(doc => doc.category === category) : documents;
    const direction = sort.direction === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => a[sort.field].localeCompare(b[sort.field]) * direction);
  }, [documents, activeTab, sort.field, sort.direction]);

  return (
    <div className="space-y-3">
      <DocumentTabs active={activeTab} onChange={setActiveTab} />

      <ListCard title="Program Documents">
        {loading ? (
          <ListRowsSkeleton />
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            <p className="mt-2 text-sm text-red-600">{error}</p>
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            className={`rounded-xl ${componentsTheme.dashboardDocuments.emptyStateWrapper}`}
            icon={
              <Image
                src="/img/tablenotfounds.png"
                alt=""
                width={260}
                height={160}
                className="h-auto max-h-40 w-auto"
              />
            }
            title="No documents available yet"
            description="No documents in this category."
          />
        ) : (
          <>
            <SortBar
              options={SORT_OPTIONS}
              field={sort.field}
              direction={sort.direction}
              onSort={sort.toggle}
            />
            <ul className={componentsTheme.dashboardList.list}>
              {visible.map(doc => (
                <DocumentRow
                  key={doc.name}
                  {...CATEGORY[doc.category]}
                  eyebrow={doc.type}
                  title={doc.name}
                  description={doc.description || undefined}
                />
              ))}
            </ul>
          </>
        )}
      </ListCard>
    </div>
  );
}
