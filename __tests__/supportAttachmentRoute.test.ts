// @vitest-environment node
//
// __tests__/supportAttachmentRoute.test.ts
//
// Node, not jsdom, whose Request cannot produce the multipart body the route reads.
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/server/bffSecurity', () => ({ getCsrfGuardRejection: () => null }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: 'access-token' }) }),
}));

import { POST } from '@/app/api/support/attachments/route';
import {
  SUPPORT_ATTACHMENT_CONNECTION_MESSAGE,
  SUPPORT_ATTACHMENT_FAILED_MESSAGE,
  SUPPORT_ATTACHMENT_MAX_BODY_BYTES,
  SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE,
  SUPPORT_ATTACHMENT_TYPE_MESSAGE,
} from '@/lib/dashboard/supportAttachmentUpload';

const URL_ = 'http://localhost/api/support/attachments';

async function post(init: RequestInit) {
  const res = await POST(new Request(URL_, { method: 'POST', ...init }));
  return { status: res.status, body: await res.json() };
}
function form(type: string, size = 10) {
  const body = new FormData();
  body.append('file', new File([new Uint8Array(size)], 'a', { type }));
  return { body };
}

describe('support attachment BFF route', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('refuses oversized and truncated bodies with a readable message', async () => {
    const headers = { 'content-type': 'multipart/form-data; boundary=x' };
    const body = '--x\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\n\r\ncut sho';
    const big = await post({
      headers: { ...headers, 'content-length': String(SUPPORT_ATTACHMENT_MAX_BODY_BYTES + 1) },
      body,
    });
    expect([big.status, big.body.message]).toEqual([413, SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE]);
    const cut = await post({ headers, body });
    expect([cut.status, cut.body.message]).toEqual([400, SUPPORT_ATTACHMENT_CONNECTION_MESSAGE]);
  });

  it('refuses a non-image and hides internal errors', async () => {
    expect((await post(form('application/pdf'))).body.message).toBe(SUPPORT_ATTACHMENT_TYPE_MESSAGE);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    expect((await post(form('image/jpeg'))).body.message).toBe(SUPPORT_ATTACHMENT_FAILED_MESSAGE);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 503 })));
    expect((await post(form('image/jpeg'))).status).toBe(502);
  });

  it('accepts and forwards a 9 MB image', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ data: { userId: 'u', brandId: 'b' } }))
        .mockResolvedValueOnce(Response.json({ data: { url: 'https://x/f', file: { id: 'f' } } })),
    );
    const res = await post(form('image/jpeg', 9 * 1024 * 1024));
    expect([res.status, res.body.data.fileId]).toEqual([200, 'f']);
  });

  it('stays below the size at which Next truncates bodies', async () => {
    const { default: config } = await import('../next.config.js');
    const limit = parseInt(String(config.experimental?.proxyClientMaxBodySize), 10) * 1024 * 1024;
    expect(limit).toBeGreaterThan(SUPPORT_ATTACHMENT_MAX_BODY_BYTES);
  });
});
