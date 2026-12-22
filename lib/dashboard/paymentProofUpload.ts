// lib/dashboard/paymentProofUpload.ts
//
// Shared by the payment form and its BFF route, so no 'use client' here.

import {
  MAX_UPLOAD_BYTES,
  looksLikeImageFile,
  prepareImageForUpload,
} from '@/lib/media/prepareImageForUpload';

const PDF = 'application/pdf';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const PAYMENT_PROOF_TYPES = [...IMAGE_TYPES, PDF];

export const PAYMENT_PROOF_MAX_FILE_BYTES = MAX_UPLOAD_BYTES;

/**
 * File plus 64 KB for the multipart envelope. Must stay below next.config.js
 * proxyClientMaxBodySize, past which Next truncates the body (pinned by a test).
 */
export const PAYMENT_PROOF_MAX_BODY_BYTES = PAYMENT_PROOF_MAX_FILE_BYTES + 64 * 1024;

export const PAYMENT_PROOF_HINT =
  'JPG, PNG, WEBP, or PDF, up to 10 MB. Larger photos are made smaller automatically.';
export const PAYMENT_PROOF_TYPE_MESSAGE = 'Only JPG, PNG, WEBP, or PDF files are allowed';
export const PAYMENT_PROOF_TOO_LARGE_MESSAGE =
  'This file is larger than 10 MB, the upload limit. Please upload a smaller file or a screenshot of the receipt.';
export const PAYMENT_PROOF_INCOMPLETE_MESSAGE =
  'The upload did not arrive completely, so your payment proof was not saved. Please check your connection and try again.';

/**
 * Returns the file to upload. Phone photos over the limit are compressed and
 * HEIC is converted; a receipt that already fits is sent untouched so its text
 * stays sharp. Throws with a participant-facing message.
 */
export async function preparePaymentProofFile(file: File): Promise<File> {
  // Some Android pickers report no type, or this generic one, for ordinary files.
  if (file.type === 'application/octet-stream') file = new File([file], file.name);
  const tooLarge = file.size > PAYMENT_PROOF_MAX_FILE_BYTES;

  if (file.type === PDF || (!file.type && /\.pdf$/i.test(file.name))) {
    if (tooLarge) throw new Error(PAYMENT_PROOF_TOO_LARGE_MESSAGE);
    return file.type ? file : new File([file], file.name, { type: PDF });
  }

  if (!looksLikeImageFile(file)) throw new Error(PAYMENT_PROOF_TYPE_MESSAGE);
  if (IMAGE_TYPES.includes(file.type) && !tooLarge) return file;
  return prepareImageForUpload(file);
}
