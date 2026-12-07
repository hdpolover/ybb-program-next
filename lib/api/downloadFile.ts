// lib/api/downloadFile.ts
import { getErrorMessage } from '@/lib/api/response';

// Long enough for the browser to start reading the blob before it is released.
const REVOKE_DELAY_MS = 1000;

export function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      // fall through to the plain filename
    }
  }
  return /filename="?([^";]+)"?/i.exec(header)?.[1] ?? null;
}

/**
 * Fetches a generated file from a BFF route and saves it. A bare <a download>
 * saves the JSON error envelope as "download.json" when the route fails (403,
 * 429 throttle, 409), so errors are thrown here for the caller to show instead.
 */
export async function downloadFile(url: string, fallbackName: string): Promise<void> {
  const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(body, 'Download failed. Please try again.'));
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filenameFromDisposition(res.headers.get('Content-Disposition')) ?? fallbackName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), REVOKE_DELAY_MS);
}
