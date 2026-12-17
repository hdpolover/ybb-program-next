// components/dashboard/layout/__tests__/MarketingPrompt.test.tsx
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import MarketingPrompt from '@/components/dashboard/layout/MarketingPrompt';
import { MARKETING_OPT_IN_LABEL } from '@/lib/marketing/optIn';

const reply = (status: number, data: unknown) => ({ ok: status < 400, status, json: async () => ({ data }) });

function stubFetch(load: () => unknown, save: (body: { marketingEmails: boolean }) => unknown = () => reply(500, null)) {
  const posts: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return load();
      const body = JSON.parse(String(init.body));
      posts.push(body);
      return save(body);
    }),
  );
  return posts;
}

const unanswered = () => reply(200, { marketingEmails: false, marketingAnswered: false });

describe('MarketingPrompt', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it('asks when the question was never answered', async () => {
    stubFetch(unanswered);
    render(<MarketingPrompt />);
    expect(await screen.findByRole('region', { name: MARKETING_OPT_IN_LABEL })).toBeInTheDocument();
  });

  it.each([
    ['answered', () => reply(200, { marketingEmails: false, marketingAnswered: true })],
    ['missing (older API)', () => reply(200, { marketingEmails: false })],
    ['not a boolean', () => reply(200, { marketingEmails: false, marketingAnswered: null })],
    ['an HTTP error', () => reply(500, { marketingAnswered: false })],
    ['a network error', () => { throw new Error('offline'); }],
  ])('shows nothing when the state is %s', async (_name, load) => {
    stubFetch(load);
    render(<MarketingPrompt />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(screen.queryByRole('button')).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each([
    ['Yes', true],
    ['No thanks', false],
  ])('%s posts marketingEmails=%s, then disappears', async (name, value) => {
    const posts = stubFetch(unanswered, (body) => reply(200, body));
    render(<MarketingPrompt />);
    await userEvent.click(await screen.findByRole('button', { name }));
    await waitFor(() => expect(screen.queryByRole('button')).toBeNull());
    expect(posts).toEqual([{ marketingEmails: value }]);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('disables both buttons while saving and stays open when the save fails', async () => {
    let finish: (value: unknown) => void = () => {};
    stubFetch(unanswered, () => new Promise((resolve) => { finish = resolve; }));
    render(<MarketingPrompt />);
    await userEvent.click(await screen.findByRole('button', { name: 'Yes' }));
    screen.getAllByRole('button').forEach((button) => expect(button).toBeDisabled());

    finish(reply(500, null));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(screen.getAllByRole('button')).toHaveLength(2);
    screen.getAllByRole('button').forEach((button) => expect(button).toBeEnabled());
  });
});
