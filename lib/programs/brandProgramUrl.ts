// lib/programs/brandProgramUrl.ts
const WWW_PREFIX = /^www\./;

function parseHostname(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.hostname.replace(/\.+$/, '').toLowerCase() || null;
  } catch {
    return null;
  }
}

/** Hostname of a brand URL or bare host, lowercased, without port, trailing dot or leading `www.`. */
export function brandDomainKey(value: string | null | undefined): string | null {
  const hostname = parseHostname(value);
  return hostname ? hostname.replace(WWW_PREFIX, '') : null;
}

/** Absolute `https://<host>/programs/<slug>` on the brand's own domain, or null when the websiteUrl is unusable. */
export function brandProgramUrl(websiteUrl: string | null | undefined, slug: string): string | null {
  const hostname = parseHostname(websiteUrl);
  if (!hostname || !slug) return null;
  return `https://${hostname}/programs/${encodeURIComponent(slug)}`;
}

/**
 * True only when we are sure the program belongs to another brand: the request host AND the
 * program's brand domain must both be known brand domains, and differ. Unknown hosts (localhost,
 * previews) or a program without a usable websiteUrl are never a mismatch. The program's brand
 * must be known too because inactive brands (not in the list) keep a websiteUrl that this app
 * does not serve, and a permanent redirect there cannot be taken back.
 */
export function isProgramOnOtherBrand(
  requestHost: string | null | undefined,
  knownBrandUrls: ReadonlyArray<string | null | undefined>,
  programBrandUrl: string | null | undefined,
): boolean {
  const hostKey = brandDomainKey(requestHost);
  const programKey = brandDomainKey(programBrandUrl);
  if (!hostKey || !programKey || hostKey === programKey) return false;
  const knownKeys = new Set(knownBrandUrls.map((url) => brandDomainKey(url)));
  return knownKeys.has(hostKey) && knownKeys.has(programKey);
}
