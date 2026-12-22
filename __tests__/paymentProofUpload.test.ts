// @vitest-environment node
//
// __tests__/paymentProofUpload.test.ts
//
// Node, not jsdom: the route reads multipart via request.formData(), which
// jsdom's Request cannot produce. Image decoding is stubbed for the same reason.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prepareImage } = vi.hoisted(() => ({ prepareImage: vi.fn() }));
vi.mock('@/lib/media/prepareImageForUpload', async (original) => ({
  ...(await original<typeof import('@/lib/media/prepareImageForUpload')>()),
  prepareImageForUpload: prepareImage,
}));
vi.mock('@/lib/server/bffSecurity', () => ({ getCsrfGuardRejection: () => null }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: 'access-token' }) }),
}));

import { POST } from '@/app/api/portal/payments/proof/route';
import {
  PAYMENT_PROOF_INCOMPLETE_MESSAGE,
  PAYMENT_PROOF_MAX_BODY_BYTES,
  PAYMENT_PROOF_MAX_FILE_BYTES,
  PAYMENT_PROOF_TOO_LARGE_MESSAGE,
  PAYMENT_PROOF_TYPE_MESSAGE,
  preparePaymentProofFile,
} from '@/lib/dashboard/paymentProofUpload';

const OVER = PAYMENT_PROOF_MAX_FILE_BYTES + 1;
const makeFile = (name: string, type: string, size = 10) =>
  new File([new Uint8Array(size)], name, { type });

describe('preparePaymentProofFile', () => {
  const compressed = makeFile('small.jpg', 'image/jpeg');
  beforeEach(() => prepareImage.mockReset().mockResolvedValue(compressed));

  it('compresses an oversized phone photo and converts HEIC', async () => {
    expect(await preparePaymentProofFile(makeFile('IMG.jpg', 'image/jpeg', OVER))).toBe(compressed);
    expect(await preparePaymentProofFile(makeFile('IMG.heic', ''))).toBe(compressed);
  });

  it('sends files that already fit untouched', async () => {
    for (const file of [makeFile('a.png', 'image/png'), makeFile('a.pdf', 'application/pdf')]) {
      expect(await preparePaymentProofFile(file)).toBe(file);
    }
    expect(prepareImage).not.toHaveBeenCalled();
  });

  it('labels a PDF with no MIME type, and refuses oversized PDFs and other types', async () => {
    for (const type of ['', 'application/octet-stream']) {
      expect((await preparePaymentProofFile(makeFile('a.PDF', type))).type).toBe('application/pdf');
    }
    expect(await preparePaymentProofFile(makeFile('a.jpg', 'application/octet-stream'))).toBe(compressed);
    await expect(preparePaymentProofFile(makeFile('a.pdf', 'application/pdf', OVER))).rejects.toThrow(
      PAYMENT_PROOF_TOO_LARGE_MESSAGE,
    );
    await expect(preparePaymentProofFile(makeFile('a.txt', 'text/plain'))).rejects.toThrow(
      PAYMENT_PROOF_TYPE_MESSAGE,
    );
  });
});

describe('payment proof BFF route', () => {
  const post = (contentLength?: number) =>
    POST(
      new Request('http://localhost/api/portal/payments/proof', {
        method: 'POST',
        headers: {
          'content-type': 'multipart/form-data; boundary=x',
          ...(contentLength ? { 'content-length': String(contentLength) } : {}),
        },
        body: '--x\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\n\r\ncut sho',
      }),
    );

  it('answers 413 for a body over the limit without parsing it', async () => {
    const res = await post(PAYMENT_PROOF_MAX_BODY_BYTES + 1);
    expect(res.status).toBe(413);
    expect((await res.json()).message).toBe(PAYMENT_PROOF_TOO_LARGE_MESSAGE);
  });

  it('answers a truncated body with a readable message, not the parser error', async () => {
    const res = await post();
    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe(PAYMENT_PROOF_INCOMPLETE_MESSAGE);
  });

  it('stays below the size at which Next truncates bodies', async () => {
    const { default: config } = await import('../next.config.js');
    const limit = parseInt(String(config.experimental?.proxyClientMaxBodySize), 10) * 1024 * 1024;
    expect(limit).toBeGreaterThan(PAYMENT_PROOF_MAX_BODY_BYTES);
  });
});
