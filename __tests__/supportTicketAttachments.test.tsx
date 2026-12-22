// __tests__/supportTicketAttachments.test.tsx
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/components/providers/SettingsProvider', () => ({ useSettings: () => ({ settings: null }) }));
vi.mock('@/components/dashboard/DashboardDataContext', () => ({ useDashboardData: () => ({ me: null }) }));

import SupportTicketsPage from '@/app/(dashboard)/dashboard/support-tickets/page';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows a failed attachment inside the create drawer and keeps the ones that worked', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json({
        data: url === '/api/support/attachments' ? { fileId: 'f1', fileName: 'ok.png', fileUrl: 'https://x/ok.png' } : [],
      }),
    ),
  );
  const { container } = render(<SupportTicketsPage />);
  fireEvent.click(screen.getAllByRole('button', { name: 'Create Ticket' })[0]);
  const drawer = container.querySelector('aside') as HTMLElement;
  fireEvent.change(drawer.querySelector('input[type="file"]') as HTMLInputElement, {
    target: {
      files: [
        new File(['x'], 'notes.txt', { type: 'text/plain' }),
        ...Array.from({ length: 6 }, () => new File(['x'], 'ok.png', { type: 'image/png' })),
      ],
    },
  });

  // A second pick mid-upload would re-enable Submit before the first finished.
  expect((drawer.querySelector('input[type="file"]') as HTMLInputElement).disabled).toBe(true);
  const alert = await screen.findByRole('alert');
  expect(drawer.contains(alert)).toBe(true);
  expect(alert.textContent).toMatch(/"notes\.txt" was not attached\. Only images can be attached/);
  expect(alert.textContent).toMatch(/up to 6 images, so the extra ones were not added/);
  expect(drawer.textContent).toMatch(/Up to 6 images, 10 MB each/);
  await waitFor(() => expect(drawer.textContent).toContain('ok.png'));
});
