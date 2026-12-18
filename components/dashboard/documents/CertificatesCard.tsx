// components/dashboard/documents/CertificatesCard.tsx
'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { AlertTriangle, Award } from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import EmptyState from '@/components/ui/EmptyState';
import ListCard, { ListRowsSkeleton } from '@/components/dashboard/ui/ListCard';
import { TONE_BADGE } from '@/components/dashboard/ui/StatusTile';
import DocumentRow from '@/components/dashboard/documents/DocumentRow';
import { certificateTone } from '@/components/dashboard/documents/documentRowDisplay';
import {
  DocumentTabs,
  SortBar,
  useSort,
  type TabKey,
} from '@/components/dashboard/documents/DocumentListControls';

const listTheme = componentsTheme.dashboardList;

export interface Certificate {
  id: string;
  award: string;
  assignment: string;
  status: 'Approved' | 'Ongoing' | string;
}

const SORT_OPTIONS = [
  { value: 'id', label: 'Certificate ID' },
  { value: 'award', label: 'Award' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'status', label: 'Status' },
] as const;

interface CertificatesCardProps {
  certificates: Certificate[];
  loading: boolean;
  error: string | null;
}

export default function CertificatesCard({ certificates, loading, error }: CertificatesCardProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('All');
  const sort = useSort<(typeof SORT_OPTIONS)[number]['value']>('id');

  const visible = useMemo(() => {
    // Certificates are reference documents: the two action categories are empty.
    const items = activeTab === 'Upload Required' || activeTab === 'Can Generate' ? [] : certificates;
    const direction = sort.direction === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => a[sort.field].localeCompare(b[sort.field]) * direction);
  }, [certificates, activeTab, sort.field, sort.direction]);

  return (
    <div className="space-y-3">
      <DocumentTabs active={activeTab} onChange={setActiveTab} />

      <ListCard title="Your Achievement Certificates">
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
            title="No certificates available yet"
            description="Your certificates will appear here once they are issued for your achievements."
          />
        ) : (
          <>
            <SortBar
              options={SORT_OPTIONS}
              field={sort.field}
              direction={sort.direction}
              onSort={sort.toggle}
            />
            <ul className={listTheme.list}>
              {visible.map(cert => {
                const tone = certificateTone(cert.status);
                return (
                  <DocumentRow
                    key={cert.id}
                    tone={tone}
                    caption={tone === 'emerald' ? 'Earned' : tone === 'amber' ? 'Ongoing' : 'Award'}
                    icon={Award}
                    eyebrow={cert.id}
                    title={cert.award}
                    description={cert.assignment}
                    meta={
                      <span className={`${listTheme.badgeBase} ${TONE_BADGE[tone]}`}>{cert.status}</span>
                    }
                  />
                );
              })}
            </ul>
          </>
        )}
      </ListCard>
    </div>
  );
}
