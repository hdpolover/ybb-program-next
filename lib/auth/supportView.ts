// lib/auth/supportView.ts
//
// Detects the admin support sessions minted by the API: every one carries an
// impersonationTicketId claim, and the read-only customer-support view also has
// impersonationMode=read_only. Display-only: the payload is NOT verified here, so
// this may only drive courtesy UI. The API refuses every write made with a
// read-only token, which is the actual enforcement.

import { isRecord } from '@/lib/api/response';

function readClaims(accessToken: string | undefined): Record<string, unknown> {
  const parts = accessToken?.split('.') ?? [];
  if (parts.length !== 3) return {};

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload: unknown = JSON.parse(atob(padded));
    return isRecord(payload) ? payload : {};
  } catch {
    return {};
  }
}

export function isReadOnlySupportToken(accessToken: string | undefined): boolean {
  return readClaims(accessToken).impersonationMode === 'read_only';
}

/**
 * True for "Login as Participant" and for the read-only view.
 * ponytail: the API's refresh handler drops the claim, so a full session that outlives its
 * first access token (1h) reads as the participant. Carry the claim through refresh there to close it.
 */
export function isImpersonationToken(accessToken: string | undefined): boolean {
  return typeof readClaims(accessToken).impersonationTicketId === 'string';
}
