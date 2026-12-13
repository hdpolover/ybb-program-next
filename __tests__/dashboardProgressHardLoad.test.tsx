// __tests__/dashboardProgressHardLoad.test.tsx
//
// Opening /dashboard/progress directly mounts the page before ProgramSelector
// has stored an active program. It used to give up there and keep the skeleton.

import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardProgressPage from '@/app/(dashboard)/dashboard/progress/page';
import { syncActiveProgramId } from '@/lib/dashboard/activeProgram';

function detail(programId: string, sectionTitle: string) {
  return {
    applicationId: `app-${programId}`,
    programId,
    programName: programId,
    status: 'draft',
    overallProgress: 0,
    sections: [{ id: 'personal', title: sectionTitle, status: 'pending', fields: [], values: {} }],
    essays: [],
    requirements: [],
  };
}

function stubApi(respond: (programId: string | null) => unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const data = respond(new URL(url, 'http://localhost').searchParams.get('programId'));
      return data
        ? Response.json({ data })
        : Response.json({ message: 'No active application found', data: null }, { status: 404 });
    }),
  );
}

describe('DashboardProgressPage on a hard load', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('loads without a stored program, then follows the one that gets selected', async () => {
    stubApi(programId =>
      programId === 'p-2' ? detail('p-2', 'Second edition form') : detail('p-1', 'First edition form'),
    );
    render(<DashboardProgressPage />);
    expect(await screen.findByRole('heading', { name: 'First edition form' })).toBeInTheDocument();

    act(() => syncActiveProgramId('p-2'));
    expect(await screen.findByRole('heading', { name: 'Second edition form' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'First edition form' })).not.toBeInTheDocument();
  });

  it('shows an empty state when the participant has no application', async () => {
    stubApi(() => null);
    render(<DashboardProgressPage />);
    expect(await screen.findByText('No progress to show yet')).toBeInTheDocument();
  });
});
