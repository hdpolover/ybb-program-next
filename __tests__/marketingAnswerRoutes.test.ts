// __tests__/marketingAnswerRoutes.test.ts
//
// The marketing answer must survive the BFF hop in both directions: a "no" is an
// answer (not an omission), and an unknown state must never look like "not asked".
import { beforeEach, describe, expect, it, vi } from 'vitest';

let accessToken = 'token';
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: accessToken }) }) }));
vi.mock('@/lib/server/envContext', () => ({ resolveBrandDomainFromRequest: () => 'example.com' }));
vi.mock('@/lib/server/apiBaseUrl', () => ({ getServerApiBaseUrl: () => 'http://api.internal' }));
vi.mock('@/lib/server/forwardedFor', () => ({ forwardedForHeader: () => ({}) }));
vi.mock('@/lib/server/bffSecurity', () => ({ getCsrfGuardRejection: () => null }));
vi.mock('@/lib/api/programs', () => ({ getProgramDetail: async () => ({ id: 'p1' }) }));
vi.mock('@/lib/api/authContext', () => ({
  fetchAuthContext: async () => ({ brandId: 'b1', programId: 'p1', programSlug: 'slug', localProviderId: 'lp1' }),
}));

import { POST as register } from '@/app/api/auth/register/route';
import { POST as firebaseLogin } from '@/app/api/auth/firebase-login/route';
import { POST as checkout } from '@/app/api/checkout/route';
import { GET as getPreferences } from '@/app/api/portal/preferences/route';

function stubApi(data: unknown) {
  const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ statusCode: 200, data }) }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const account = { email: 'a@b.co', password: 'Passw0rd!' };
const routes = [
  ['register', register, account],
  ['firebase-login', firebaseLogin, { idToken: 't' }],
  ['checkout', checkout, { ...account, fullName: 'A B', consent: true, programSlug: 'slug', tierId: '11111111-1111-4111-8111-111111111111', category: 'self_funded' }],
] as const;

describe.each(routes)('%s forwards the marketing answer', (_name, handler, body) => {
  beforeEach(() => vi.unstubAllGlobals());

  it.each([
    [true, { marketingOptIn: true }],
    [false, { marketingOptIn: false }],
    [undefined, {}],
    ['true', {}],
    [null, {}],
  ])('%s', async (marketingOptIn, expected) => {
    const fetchMock = stubApi({ accessToken: 'a', refreshToken: 'r', redirectUrl: 'https://pay.example' });
    await handler(new Request('http://localhost/api', { method: 'POST', body: JSON.stringify({ ...body, marketingOptIn }) }));
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
    const sent = JSON.parse(init.body) as Record<string, unknown>;
    expect('marketingOptIn' in sent ? { marketingOptIn: sent.marketingOptIn } : {}).toEqual(expected);
  });
});

describe('preferences route', () => {
  const jwt = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;

  async function load(data: unknown, token = jwt({ sub: 'u1' })) {
    accessToken = token;
    stubApi(data);
    const res = await getPreferences(new Request('http://localhost/api/portal/preferences'));
    return ((await res.json()) as { data: unknown }).data;
  }

  it('passes marketingAnswered through only when it is a boolean', async () => {
    expect(await load({ marketingEmails: true, marketingAnswered: true, other: 1 })).toEqual({ marketingEmails: true, marketingAnswered: true });
    expect(await load({ marketingEmails: false, marketingAnswered: false })).toEqual({ marketingEmails: false, marketingAnswered: false });
    expect(await load({ marketingEmails: false })).toEqual({ marketingEmails: false });
    expect(await load({ marketingEmails: false, marketingAnswered: 'false' })).toEqual({ marketingEmails: false });
  });

  it('hides marketingAnswered from an admin impersonating the participant', async () => {
    const data = { marketingEmails: false, marketingAnswered: false };
    expect(await load(data, jwt({ impersonationTicketId: 't1' }))).toEqual({ marketingEmails: false });
  });
});
