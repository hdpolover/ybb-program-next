// lib/api/downloadFile.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadFile, filenameFromDisposition } from './downloadFile';

describe('filenameFromDisposition', () => {
  it('reads quoted, bare and RFC 5987 filenames', () => {
    expect(filenameFromDisposition('attachment; filename="LOA-1.pdf"')).toBe('LOA-1.pdf');
    expect(filenameFromDisposition('attachment; filename=receipt-9.pdf')).toBe('receipt-9.pdf');
    expect(filenameFromDisposition("attachment; filename*=UTF-8''Invitation%20Letter.pdf")).toBe(
      'Invitation Letter.pdf',
    );
    expect(filenameFromDisposition(null)).toBeNull();
  });
});

describe('downloadFile', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('throws the API message instead of saving the error body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ statusCode: 403, message: 'Read-only support view: LOA download is disabled' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    const createObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL });

    await expect(downloadFile('/api/portal/loa/download', 'x.pdf')).rejects.toThrow(
      'Read-only support view: LOA download is disabled',
    );
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('falls back to a generic message when the error body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>502</html>', { status: 502 })));
    await expect(downloadFile('/x', 'x.pdf')).rejects.toThrow('Download failed. Please try again.');
  });
});
