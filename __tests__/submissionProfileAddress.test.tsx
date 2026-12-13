// __tests__/submissionProfileAddress.test.tsx
//
// "Primary Address" read a store field nothing ever set, so it was always "-".
// Rendered through the real layout because the profile mapping lives there.

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const router = { push: vi.fn(), replace: vi.fn() };
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/submission',
  useRouter: () => router,
}));
vi.mock('@/components/dashboard/layout/Sidebar', () => ({ default: () => null }));
vi.mock('@/components/dashboard/layout/ProgramSelector', () => ({ default: () => null }));
vi.mock('@/components/dashboard/layout/NotificationsPopover', () => ({ default: () => null }));
vi.mock('@/components/dashboard/layout/UserMenuPopover', () => ({ default: () => null }));
vi.mock('@/components/dashboard/layout/JoinEditionNotice', () => ({ default: () => null }));

import DashboardLayout from '@/app/(dashboard)/dashboard/layout';
import SubmissionReadProfileHeaderSection from '@/components/dashboard/sections/submission/SubmissionReadProfileHeaderSection';

function renderWithProfile(profile: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.startsWith('/api/auth/me')) {
        return Response.json({ data: { userId: 'u-1', email: 'test@example.com', registeredPrograms: [] } });
      }
      return Response.json({ data: url === '/api/participants/me' ? profile : null });
    }),
  );
  render(
    <DashboardLayout>
      <SubmissionReadProfileHeaderSection />
    </DashboardLayout>,
  );
}

const address = () => screen.getByText('Primary Address').nextElementSibling;

describe('Primary Address', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the origin city and country name from the participant profile', async () => {
    renderWithProfile({ id: 'pt-1', fullName: 'Test Person', originCity: 'Bandung', originCountry: 'ID' });
    expect(await screen.findByText(/Bandung/)).toBeInTheDocument();
    expect(address()).toHaveTextContent('BandungIndonesia');
  });

  it('keeps the dash when the profile has no origin', async () => {
    renderWithProfile({ id: 'pt-1', fullName: 'Test Person' });
    await screen.findByText('Test Person', { selector: 'p' });
    expect(address()).toHaveTextContent('-');
  });
});
