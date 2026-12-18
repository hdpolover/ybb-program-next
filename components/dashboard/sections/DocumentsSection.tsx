'use client';

import { useEffect, useRef, useState } from 'react';
import { componentsTheme } from '@/lib/theme/components';
import DashboardPageSkeleton from '@/components/dashboard/ui/DashboardPageSkeleton';
import {
  ACTIVE_PROGRAM_CHANGED_EVENT,
  appendProgramId,
  readActiveProgramId,
  resolveActiveProgramId,
} from '@/lib/dashboard/activeProgram';
import { getEnvelopeData, getErrorMessage, isRecord } from '@/lib/api/response';
import { type DocumentItem, toDocumentItem } from '@/lib/dashboard/documents';
import { useHydrated } from '@/hooks/useHydrated';
import { useDashboardData } from '@/components/dashboard/DashboardDataContext';
import ProgramDocumentsCard, {
  type ProgramDocument,
} from '@/components/dashboard/documents/ProgramDocumentsCard';
import ProgramResourcesCard from '@/components/dashboard/documents/ProgramResourcesCard';
import MyDocumentsCard from '@/components/dashboard/documents/MyDocumentsCard';
import CertificatesCard, { type Certificate } from '@/components/dashboard/documents/CertificatesCard';

function normalizeDocumentCategory(value: unknown): ProgramDocument['category'] {
  if (value === 'upload_required' || value === 'can_generate' || value === 'reference') {
    return value;
  }
  return 'reference';
}

function toProgramDocument(value: unknown): ProgramDocument | null {
  if (!isRecord(value)) return null;

  const name =
    typeof value.name === 'string'
      ? value.name
      : typeof value.title === 'string'
        ? value.title
        : null;

  if (!name) return null;

  return {
    name,
    description: typeof value.description === 'string' ? value.description : '',
    type: typeof value.type === 'string' ? value.type : 'Document',
    category: normalizeDocumentCategory(value.category),
  };
}

function toCertificate(value: unknown): Certificate | null {
  if (!isRecord(value)) return null;

  const id = typeof value.id === 'string' ? value.id : null;
  if (!id) return null;

  return {
    id,
    award: typeof value.award === 'string' ? value.award : '-',
    assignment: typeof value.assignment === 'string' ? value.assignment : '-',
    status: typeof value.status === 'string' ? value.status : 'Ongoing',
  };
}

export default function DocumentsSection() {
  // false during SSR/first client render; true once hydrated. Gates the
  // "Updated" date's timezone — see hooks/useHydrated.ts.
  const hydrated = useHydrated();
  // For naming the address the release email goes to, and for resolving which
  // program to fetch documents for. Absent while the profile request is in
  // flight, which mailNotice and the resolver both handle.
  const { me } = useDashboardData();
  const [programDocuments, setProgramDocuments] = useState<ProgramDocument[]>([]);
  const [programResources, setProgramResources] = useState<DocumentItem[]>([]);
  const [myDocuments, setMyDocuments] = useState<DocumentItem[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [loadingCerts, setLoadingCerts] = useState(true);
  const [errorDocs, setErrorDocs] = useState<string | null>(null);
  const [errorCerts, setErrorCerts] = useState<string | null>(null);
  // Held in state rather than read during render: readActiveProgramId touches
  // localStorage, which is not available server-side and would desync hydration.
  const [activeProgramId, setActiveProgramId] = useState<string | null>(null);
  // Read through a ref because fetchDocuments is captured once by the mount
  // effect below; closing over `me` directly would freeze it at its first,
  // usually still-loading, value.
  const registeredProgramsRef = useRef(me?.registeredPrograms);
  useEffect(() => {
    registeredProgramsRef.current = me?.registeredPrograms;
  }, [me?.registeredPrograms]);

  // Fetch program documents
  const latestFetchRef = useRef(0);
  const fetchDocuments = async () => {
    // Only the latest call may write: the first fetch can start before the
    // layout applies a ?programId= link, and a slow response must not land on top.
    const fetchId = ++latestFetchRef.current;
    try {
      setLoadingDocs(true);
      setErrorDocs(null);

      // Same resolution the submission sections use. The raw stored id could be
      // a phantom 2027 draft pinned by a pre-fix login, which is exactly the
      // program with no invitation letter on it.
      const programId = resolveActiveProgramId(registeredProgramsRef.current ?? [], readActiveProgramId());
      setActiveProgramId(programId ?? null);
      const url = appendProgramId('/api/portal/documents', programId);

      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      });

      const json = (await response.json().catch(() => null)) as unknown;
      if (!response.ok) {
        throw new Error(getErrorMessage(json, 'Failed to load documents'));
      }

      if (fetchId !== latestFetchRef.current) return;

      const payload = getEnvelopeData(json);
      const payloadRecord = isRecord(payload) ? payload : null;

      // Support both old shape (data.items) and new shape (data.programResources / data.myDocuments)
      setProgramDocuments(
        Array.isArray(payloadRecord?.items)
          ? payloadRecord.items
              .map(toProgramDocument)
              .filter((item): item is ProgramDocument => item !== null)
          : []
      );
      setProgramResources(
        Array.isArray(payloadRecord?.programResources)
          ? payloadRecord.programResources
              .map(toDocumentItem)
              .filter((item): item is DocumentItem => item !== null)
          : []
      );
      setMyDocuments(
        Array.isArray(payloadRecord?.myDocuments)
          ? payloadRecord.myDocuments
              .map(toDocumentItem)
              .filter((item): item is DocumentItem => item !== null)
          : []
      );
    } catch (err) {
      if (fetchId !== latestFetchRef.current) return;
      setErrorDocs(err instanceof Error ? err.message : 'Failed to load documents');
    } finally {
      if (fetchId === latestFetchRef.current) setLoadingDocs(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      await fetchDocuments();
    };

    run();

    const handleProgramChange = () => {
      if (!cancelled) {
        fetchDocuments();
      }
    };

    window.addEventListener(ACTIVE_PROGRAM_CHANGED_EVENT, handleProgramChange as EventListener);

    return () => {
      cancelled = true;
      window.removeEventListener(
        ACTIVE_PROGRAM_CHANGED_EVENT,
        handleProgramChange as EventListener
      );
    };
  }, []);

  // Fetch certificates
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLoadingCerts(true);
        setErrorCerts(null);

        const response = await fetch('/api/portal/certificates', {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
        });

        const json = (await response.json().catch(() => null)) as unknown;
        if (!response.ok) {
          throw new Error(getErrorMessage(json, 'Failed to load certificates'));
        }

        if (!cancelled) {
          const payload = getEnvelopeData(json);
          const payloadRecord = isRecord(payload) ? payload : null;
          setCertificates(
            Array.isArray(payloadRecord?.items)
              ? payloadRecord.items
                  .map(toCertificate)
                  .filter((item): item is Certificate => item !== null)
              : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          setErrorCerts(err instanceof Error ? err.message : 'Failed to load certificates');
        }
      } finally {
        if (!cancelled) {
          setLoadingCerts(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const showInitialSkeleton =
    loadingDocs &&
    loadingCerts &&
    !errorDocs &&
    !errorCerts &&
    programDocuments.length === 0 &&
    certificates.length === 0;

  if (showInitialSkeleton) {
    return (
      <DashboardPageSkeleton
        variant="documents"
        className={componentsTheme.dashboardDocuments.sectionWrapper}
      />
    );
  }

  return (
    <div className={componentsTheme.dashboardDocuments.sectionWrapper}>
      {/* Only show the legacy list if programDocuments has content (old API shape) */}
      {programDocuments.length > 0 && (
        <ProgramDocumentsCard documents={programDocuments} loading={loadingDocs} error={errorDocs} />
      )}

      {/* Program resources (new shape: complementary documents) */}
      {!loadingDocs && programResources.length > 0 && (
        <ProgramResourcesCard resources={programResources} hydrated={hydrated} />
      )}

      {/* My documents (new shape: agreement letters and the invitation letter) */}
      {!loadingDocs && myDocuments.length > 0 && (
        <MyDocumentsCard
          documents={myDocuments}
          hydrated={hydrated}
          activeProgramId={activeProgramId}
          email={me?.email}
          onUploaded={fetchDocuments}
        />
      )}

      <CertificatesCard certificates={certificates} loading={loadingCerts} error={errorCerts} />
    </div>
  );
}
