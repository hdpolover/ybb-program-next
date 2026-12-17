// __tests__/signupMarketingQuestion.test.tsx
//
// Email signup must not go through without a Yes / No; Google signup must never be
// held up by it (the dashboard prompt asks those people later).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('next/navigation', () => {
  const params = new URLSearchParams('mode=signup');
  return { useRouter: () => ({ push: vi.fn() }), useSearchParams: () => params };
});
vi.mock('next/image', () => ({ default: () => null }));
vi.mock('@/lib/firebase', () => ({ auth: {}, googleProvider: {} }));
vi.mock('firebase/auth', () => ({
  signInWithPopup: vi.fn(async () => ({ user: { getIdToken: async () => 'id-token' } })),
  signInWithRedirect: vi.fn(),
  getRedirectResult: vi.fn(async () => null),
}));
vi.mock('@/components/providers/SettingsProvider', () => ({ useSettings: () => ({ settings: null }) }));
vi.mock('@/lib/analytics/metaPixel', () => ({ trackLead: vi.fn() }));

import LoginPage from '@/app/login/page';
import { MARKETING_ANSWER_REQUIRED_MESSAGE } from '@/lib/marketing/optIn';

let sent: Record<string, Record<string, unknown>>;

describe('signup marketing question', () => {
  beforeEach(() => {
    sent = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.body) sent[url] = JSON.parse(String(init.body));
        return { ok: true, status: 200, json: async () => ({ data: { isOnboardingCompleted: true } }) };
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('email signup stops with a clear message until answered, then sends the no', async () => {
    const { container } = render(<LoginPage />);
    const form = container.querySelector('form')!;
    const [password, confirm] = screen.getAllByPlaceholderText('••••••••');
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'ada@gmail.com' } });
    fireEvent.change(password, { target: { value: 'Password1!' } });
    fireEvent.change(confirm, { target: { value: 'Password1!' } });
    fireEvent.click(screen.getByRole('checkbox'));

    // fireEvent.submit skips native validation, so this exercises the submit-time check.
    fireEvent.submit(form);
    expect(await screen.findByText(MARKETING_ANSWER_REQUIRED_MESSAGE)).toBeInTheDocument();
    expect(sent).not.toHaveProperty(['/api/auth/register']);

    fireEvent.click(screen.getByRole('radio', { name: 'No' }));
    fireEvent.submit(form);
    await waitFor(() => expect(sent['/api/auth/register']).toMatchObject({ marketingOptIn: false }));
  });

  it.each([
    [null, {}],
    ['Yes', { marketingOptIn: true }],
  ])('Google signup is not blocked when the answer is %s', async (choice, expected) => {
    render(<LoginPage />);
    if (choice) fireEvent.click(screen.getByRole('radio', { name: choice }));
    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }));
    await waitFor(() => expect(sent['/api/auth/firebase-login']).toBeDefined());
    const { marketingOptIn } = sent['/api/auth/firebase-login'];
    expect(marketingOptIn === undefined ? {} : { marketingOptIn }).toEqual(expected);
  });
});
