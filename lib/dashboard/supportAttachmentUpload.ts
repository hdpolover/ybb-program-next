// lib/dashboard/supportAttachmentUpload.ts
//
// Shared by the support ticket page and its BFF route, so no 'use client' here.

import {
  MAX_UPLOAD_BYTES,
  looksLikeImageFile,
  prepareImageForUpload,
} from '@/lib/media/prepareImageForUpload';

export type SupportTicketAttachment = {
  fileId: string;
  fileName: string;
  fileUrl: string;
  mimeType?: string;
  uploadedAt?: string;
};

/** The image types the file service accepts. */
export const SUPPORT_ATTACHMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export const SUPPORT_ATTACHMENT_MAX_FILE_BYTES = MAX_UPLOAD_BYTES;

/**
 * File plus 64 KB for the multipart envelope. Must stay below next.config.js
 * proxyClientMaxBodySize, past which Next truncates the body (pinned by a test).
 */
export const SUPPORT_ATTACHMENT_MAX_BODY_BYTES = SUPPORT_ATTACHMENT_MAX_FILE_BYTES + 64 * 1024;

export const SUPPORT_ATTACHMENT_MAX_COUNT = 6;

export const SUPPORT_ATTACHMENT_HINT = `JPG, PNG, WEBP, or GIF. Up to ${SUPPORT_ATTACHMENT_MAX_COUNT} images, 10 MB each. Larger photos are made smaller automatically.`;
export const SUPPORT_ATTACHMENT_COUNT_MESSAGE = `You can attach up to ${SUPPORT_ATTACHMENT_MAX_COUNT} images, so the extra ones were not added.`;
export const SUPPORT_ATTACHMENT_TYPE_MESSAGE =
  'Only images can be attached (JPG, PNG, WEBP, or GIF). For other files, please attach a screenshot instead.';
export const SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE =
  'This image is larger than 10 MB, the upload limit. Please attach a smaller image or a screenshot.';
export const SUPPORT_ATTACHMENT_CONNECTION_MESSAGE =
  'The upload did not finish. Please check your connection and try again.';
export const SUPPORT_ATTACHMENT_FAILED_MESSAGE =
  'Something went wrong on our side. Please try again in a few minutes.';
const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please log in again, then retry.';

/**
 * Returns the image to upload: oversized photos are compressed and HEIC is
 * converted, anything that already fits is sent untouched.
 */
export async function prepareSupportAttachment(file: File): Promise<File> {
  // Some Android pickers report this generic type for ordinary photos.
  if (file.type === 'application/octet-stream') file = new File([file], file.name);
  const tooLarge = file.size > SUPPORT_ATTACHMENT_MAX_FILE_BYTES;

  if (!looksLikeImageFile(file)) throw new Error(SUPPORT_ATTACHMENT_TYPE_MESSAGE);
  if (SUPPORT_ATTACHMENT_TYPES.includes(file.type) && !tooLarge) return file;
  // Not compressible: prepareImageForUpload passes GIFs through as they are.
  if (file.type === 'image/gif') throw new Error(SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE);
  return prepareImageForUpload(file);
}

async function uploadSupportAttachment(file: File): Promise<SupportTicketAttachment> {
  const form = new FormData();
  form.append('file', await prepareSupportAttachment(file));
  const res = await fetch('/api/support/attachments', { method: 'POST', body: form }).catch(() => {
    // The browser's own text here is "Failed to fetch" or "Load failed".
    throw new Error(SUPPORT_ATTACHMENT_CONNECTION_MESSAGE);
  });
  const json = (await res.json().catch(() => null)) as
    | { message?: string; data?: SupportTicketAttachment }
    | null;
  if (res.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
  if (!res.ok || !json?.data) throw new Error(json?.message || SUPPORT_ATTACHMENT_FAILED_MESSAGE);
  return json.data;
}

/**
 * Uploads one at a time, because decoding several large photos at once can
 * exhaust a phone's memory. A failed file does not discard the others; each
 * failure is named so the participant knows which one to replace.
 */
export async function uploadSupportAttachments(
  files: File[],
): Promise<{ uploaded: SupportTicketAttachment[]; errors: string[] }> {
  const uploaded: SupportTicketAttachment[] = [];
  const errors: string[] = [];
  for (const file of files) {
    try {
      uploaded.push(await uploadSupportAttachment(file));
    } catch (err) {
      const reason = err instanceof Error ? err.message : SUPPORT_ATTACHMENT_FAILED_MESSAGE;
      errors.push(`"${file.name}" was not attached. ${reason}`);
    }
  }
  return { uploaded, errors };
}
