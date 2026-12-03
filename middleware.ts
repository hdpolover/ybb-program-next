import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerApiBaseUrl } from '@/lib/server/apiBaseUrl';
import { refreshSessionForRequest } from '@/lib/auth/sessionRefresh';
import { withTimeoutSignal } from '@/lib/api/fetchWithTimeout';
import { forwardedForHeader } from '@/lib/server/forwardedFor';
import { brandDomainKey, brandProgramUrl, isProgramOnOtherBrand } from '@/lib/programs/brandProgramUrl';

const API_BASE_URL = getServerApiBaseUrl();
const BRAND_STATUS_CACHE_TTL_MS = 30_000;

// knownBrandUrls comes from the same landing/settings response (available_brands[].website_url),
// so the cross-brand program redirect needs no extra call to know which hosts are brand domains.
type BrandStatus = { exists: boolean; maintenance: boolean; knownBrandUrls: string[] };
const brandStatusCache = new Map<string, { value: BrandStatus; expiresAt: number }>();

// The program API is not brand-scoped, so a program renders on any brand's domain. A program's
// owning brand never changes, so a few minutes is safe; a miss is cached shorter so a freshly
// published slug is not 404-pinned. The cap keeps arbitrary /programs/<junk> URLs from growing it.
const PROGRAM_OWNER_CACHE_TTL_MS = 5 * 60_000;
const PROGRAM_OWNER_MISS_TTL_MS = 30_000;
const PROGRAM_OWNER_CACHE_MAX_ENTRIES = 500;
const PROGRAM_OWNER_FETCH_TIMEOUT_MS = 1_500;
// A bare 308 is cached by browsers with no expiry. An hour keeps it a permanent redirect for
// crawlers while a program moved to another brand, or a corrected brand URL, heals on its own.
const CROSS_BRAND_REDIRECT_CACHE_CONTROL = 'public, max-age=3600';
const PROGRAM_IDENTIFIER_PATTERN = /^[A-Za-z0-9_-]{1,200}$/;
// Static routes living next to app/programs/[slug]. They are not program identifiers, so they must
// never cost an API call or redirect. Edge middleware cannot read the filesystem; the
// middleware test lists app/programs and fails when a new sibling directory is missing here.
export const STATIC_PROGRAM_SEGMENTS: ReadonlySet<string> = new Set([
  'benefits-highschool',
  'benefits-university-professional',
  'discover',
  'gallery',
  'insights',
  'previous',
  'testimonials',
]);

export type ProgramOwner = { slug: string; brandUrl: string };
// null = looked up, no usable owner (not found, or no brand website URL).
const programOwnerCache = new Map<string, { value: ProgramOwner | null; expiresAt: number }>();

// Params that may carry a referral code. Deliberately narrow: `q`, `c` and `s`
// used to be on this list, which meant any URL carrying one of them was treated
// as a referral link. `/search?q=eligibilities` had its query stripped and the
// word stored as a referral code, and values like ELIGIBILITIES and LANG really
// did end up on participant records in production.
const REFERRAL_CODE_PARAMS = ['referralCode', 't', 'ref'] as const;
const REFERRAL_COOKIE_NAME = 'ybb_referral_code';
const REFERRAL_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
const REFERRAL_CODE_MIN_LENGTH = 6;
const REFERRAL_CODE_MAX_LENGTH = 20;
const REFERRAL_CODE_PATTERN = new RegExp(
  `^[A-Z0-9-]{${REFERRAL_CODE_MIN_LENGTH},${REFERRAL_CODE_MAX_LENGTH}}$`,
);
const SESSION_COOKIE_NAME = 'accessToken';
const SIGNUP_PATH = '/login';

/**
 * Folds a candidate referral code into the form the backend matches on, or
 * returns null when it does not look like a code at all.
 *
 * The backend looks codes up by exact match and every code it generates is
 * uppercase, so a hand-typed or link-mangled lowercase code has to be folded
 * before it is persisted. The shape check is a garbage filter: it keeps prose
 * and over-length values (which overflow the VarChar(20) column and surface as
 * an opaque 500) out of the cookie. It is NOT what stops page params being
 * mistaken for codes -- real words pass any rule loose enough to admit real
 * codes, so that job belongs to REFERRAL_CODE_PARAMS being narrow.
 */
export function normalizeReferralCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const normalized = code.trim().toUpperCase();
  return REFERRAL_CODE_PATTERN.test(normalized) ? normalized : null;
}

/**
 * Decides whether a resolved referral code is safe to persist in the
 * ybb_referral_code cookie.
 */
export function shouldStoreReferralCode(code: string): boolean {
  return normalizeReferralCode(code) !== null;
}

/**
 * Ambassador share links used to land on the program page, where visitors
 * browsed and left without ever creating an account. They now go straight to
 * the sign-up form. Two carve-outs: a visitor who already has a session keeps
 * the destination they clicked (bouncing a signed-in participant onto a
 * sign-up form is worse than the original behaviour), and a request already on
 * the sign-up path needs no hop, which is what keeps this loop-free.
 */
export function shouldRedirectReferralToSignup(params: {
  pathname: string;
  isAuthenticated: boolean;
}): boolean {
  return !params.isAuthenticated && params.pathname !== SIGNUP_PATH;
}

/**
 * The program identifier (slug or UUID) when pathname is exactly /programs/<one segment> and
 * that segment is not a static sibling route; otherwise null. Anything that is not a plain
 * slug/UUID shape is rejected so it never reaches an API path.
 */
export function getProgramPageIdentifier(pathname: string): string | null {
  const match = /^\/programs\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  let segment: string;
  try {
    segment = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  if (STATIC_PROGRAM_SEGMENTS.has(segment) || !PROGRAM_IDENTIFIER_PATTERN.test(segment)) return null;
  return segment;
}

/**
 * Absolute URL to 308 to when a program page is requested on the wrong brand's domain, else
 * null. The host comes only from the API's brand data (owner.brandUrl), never from the request;
 * the request host is only compared. Query string is carried over.
 */
export function getCrossBrandProgramRedirect(params: {
  requestHost: string | null | undefined;
  knownBrandUrls: ReadonlyArray<string | null | undefined>;
  owner: ProgramOwner | null;
  search: string;
}): string | null {
  const { requestHost, knownBrandUrls, owner, search } = params;
  if (!owner) return null;
  if (!isProgramOnOtherBrand(requestHost, knownBrandUrls, owner.brandUrl)) return null;
  const target = brandProgramUrl(owner.brandUrl, owner.slug);
  return target ? `${target}${search}` : null;
}

const getDefaultBrandUrl = (): string | null => {
  const raw = process.env.NEXT_PUBLIC_BRAND_DOMAIN || process.env.YBB_BRAND_DOMAIN;
  if (!raw) return null;
  return raw.trim().replace(/\/+$/, '').replace(/^https?:\/\//, '');
};


const resolveBrandUrl = (request: NextRequest): string => {
  const hostname = request.headers.get('host') || '';
  const cleanHostname = hostname.split(':')[0]; 
  
  if (!cleanHostname || cleanHostname.startsWith('localhost') || cleanHostname.startsWith('127.0.0.1')) {
    return getDefaultBrandUrl() || 'localhost';
  }
  
  return cleanHostname;
};

// Resolves brand existence + maintenance state from a single landing/settings call.
// - 404 => brand definitively not found for this domain (exists: false).
// - Any other failure (5xx, network) => fail open (exists: true) so a transient API
//   outage never black-holes a real brand behind the "unavailable" page.
async function getBrandStatus(request: NextRequest, brandUrl: string): Promise<BrandStatus> {
  const now = Date.now();
  const cached = brandStatusCache.get(brandUrl);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  const cache = (value: BrandStatus): BrandStatus => {
    brandStatusCache.set(brandUrl, { value, expiresAt: now + BRAND_STATUS_CACHE_TTL_MS });
    return value;
  };

  try {
    const url = new URL('/v1/landing/settings', API_BASE_URL);

    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-brand-domain': brandUrl,
        // Without the caller's address the API throttles every visitor as this one container;
        // a burst on any page then fails this lookup open for everyone (no maintenance gate).
        ...forwardedForHeader(request),
      },
    });

    if (res.status === 404) {
      return cache({ exists: false, maintenance: false, knownBrandUrls: [] });
    }

    if (!res.ok) {
      // Transient/non-404 error (5xx, or a 429 for this caller): keep the last known answer so a
      // throttled visitor does not slip past maintenance mode; with none, fail open. Not cached,
      // so the next request retries.
      return cached?.value ?? { exists: true, maintenance: false, knownBrandUrls: [] };
    }

    const json = (await res.json()) as {
      statusCode: number;
      message: string;
      data?: {
        maintenance?: {
          is_maintenance_mode?: boolean;
        };
        available_brands?: Array<{ website_url?: string | null }>;
      } | null;
    };

    return cache({
      exists: true,
      maintenance: Boolean(json?.data?.maintenance?.is_maintenance_mode),
      knownBrandUrls: (json?.data?.available_brands ?? [])
        .map((brand) => brand?.website_url)
        .filter((url): url is string => typeof url === 'string' && url.length > 0),
    });
  } catch {
    if (cached) {
      return cached.value;
    }
    // Network error with no cached value: fail open.
    return { exists: true, maintenance: false, knownBrandUrls: [] };
  }
}

function cacheProgramOwner(identifier: string, value: ProgramOwner | null, ttlMs: number): void {
  if (programOwnerCache.size >= PROGRAM_OWNER_CACHE_MAX_ENTRIES && !programOwnerCache.has(identifier)) {
    // Map iterates in insertion order, so the first key is the oldest entry.
    const oldest = programOwnerCache.keys().next().value;
    if (oldest !== undefined) programOwnerCache.delete(oldest);
  }
  programOwnerCache.set(identifier, { value, expiresAt: Date.now() + ttlMs });
}

// Owning brand of a program, from GET /v1/programs/<identifier> (not brand-scoped, so no brand
// header). Fails open: timeout, network error or a non-OK/non-404 status returns null and is NOT
// cached, so the next request retries; the page's own soft redirect stays as the fallback.
async function getProgramOwner(request: NextRequest, identifier: string): Promise<ProgramOwner | null> {
  const cached = programOwnerCache.get(identifier);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const { signal, cleanup } = withTimeoutSignal(PROGRAM_OWNER_FETCH_TIMEOUT_MS);
  try {
    const url = new URL(`/v1/programs/${encodeURIComponent(identifier)}`, API_BASE_URL);
    // basic still carries slug and brand.websiteUrl at a twentieth of the full payload.
    url.searchParams.set('include', 'basic');
    const res = await fetch(url.toString(), {
      method: 'GET',
      // Caller's address passed through so the API throttles the visitor, not this container.
      headers: { 'Content-Type': 'application/json', ...forwardedForHeader(request) },
      cache: 'no-store',
      signal,
    });

    if (res.status === 404) {
      cacheProgramOwner(identifier, null, PROGRAM_OWNER_MISS_TTL_MS);
      return null;
    }
    if (!res.ok) return null;

    const json = (await res.json()) as {
      data?: { slug?: string; brand?: { websiteUrl?: string | null } | null } | null;
    };
    const slug = json?.data?.slug;
    const brandUrl = json?.data?.brand?.websiteUrl;
    const owner =
      typeof slug === 'string' && slug && typeof brandUrl === 'string' && brandUrl.trim()
        ? { slug, brandUrl }
        : null;
    cacheProgramOwner(identifier, owner, owner ? PROGRAM_OWNER_CACHE_TTL_MS : PROGRAM_OWNER_MISS_TTL_MS);
    return owner;
  } catch {
    return null;
  } finally {
    cleanup();
  }
}

const getDirectReferralCode = (request: NextRequest): string | null => {
  for (const param of REFERRAL_CODE_PARAMS) {
    const code = request.nextUrl.searchParams.get(param);
    if (code && code.trim().length > 0) return code.trim();
  }
  return null;
};

const resolveReferralCode = async (
  request: NextRequest,
  brandUrl: string,
): Promise<string | null> => {
  const directCode = getDirectReferralCode(request);
  if (directCode) return directCode;

  const shareToken = request.nextUrl.searchParams.get('r');
  if (!shareToken || shareToken.trim().length === 0) return null;

  try {
    const url = new URL('/v1/participants/ambassador/share-token/resolve', API_BASE_URL);
    url.searchParams.set('token', shareToken);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-brand-domain': brandUrl,
        ...forwardedForHeader(request),
      },
      cache: 'no-store',
    });

    if (!response.ok) return null;

    const json = (await response.json()) as {
      data?: { referralCode?: string } | null;
      referralCode?: string;
    };

    const referralCode = json?.data?.referralCode || json?.referralCode || null;
    return referralCode && referralCode.trim().length > 0 ? referralCode.trim() : null;
  } catch {
    return null;
  }
};

const attachReferralCookie = async (
  request: NextRequest,
  response: NextResponse,
  brandUrl: string,
): Promise<NextResponse> => {
  const referralCode = normalizeReferralCode(await resolveReferralCode(request, brandUrl));
  if (!referralCode) return response;

  response.cookies.set(REFERRAL_COOKIE_NAME, referralCode, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: REFERRAL_COOKIE_MAX_AGE,
  });

  return response;
};

export async function middleware(request: NextRequest) {
  const { nextUrl } = request;
  const { pathname } = nextUrl;

  // /api was excluded from this file's matcher for as long as it existed,
  // which is also why the refreshToken cookie every login route sets has
  // gone completely unread since it was introduced: with a 1h access token
  // and nothing reading the refresh cookie, ~13k applicants were getting
  // hard-logged-out mid draft-save every hour (N-2026-09-10-F). Fixing that
  // meant adding /api to the matcher below, which makes this branch load
  // bearing: everything past this point -- brand-status lookups, referral
  // capture, the ambassador share-token redirect, maintenance/unavailable
  // rewrites -- is page-navigation logic that assumes a browser document
  // request. Running it against an XHR/fetch call would mean an in-flight
  // save gets silently redirected to /login instead of getting back the JSON
  // 401 the client code expects, or gets rewritten into the maintenance page
  // mid-request. So /api/* gets ONLY the session-refresh check and nothing
  // else. /api/auth/* is excluded from even that: those routes ARE
  // login/logout/refresh, and redeeming a refresh token on the way to
  // exchanging or invalidating one is either pointless or (for
  // /api/auth/refresh itself) recursive.
  // `/api` with no trailing segment is matched too: the exemption this
  // replaced used startsWith('/api'), and leaving the bare path to fall
  // through would newly subject it to the page-navigation logic below.
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    if (pathname.startsWith('/api/auth/')) {
      return NextResponse.next();
    }
    return refreshSessionForRequest(request);
  }

  // Referral params used to be stripped from the URL and redirected away here,
  // purely so the code would not linger in the address bar. That cosmetic strip
  // was destructive: it ran before any route check and deleted the param
  // whether or not the value looked like a referral code, which is how
  // `/search?q=...` lost its query. Capture is now non-destructive and happens
  // in attachReferralCookie on the response the request was going to get
  // anyway, so no page is ever redirected for carrying a param it owns.

  // Resolve brand URL dynamically from request (multi-brand support)
  const brandUrl = resolveBrandUrl(request);

  // Ambassador share links (?r=<share token>) drop the visitor straight onto
  // the sign-up form instead of the page the link points at. The referral
  // cookie is attached to the redirect response itself, so attribution
  // survives the hop; `r` is deliberately dropped from the target so the
  // follow-up request cannot bounce again. Scoped to `r` only: that is the one
  // param the platform actually mints, and the plaintext code params merely set
  // the cookie in place without moving the visitor.
  const shareToken = nextUrl.searchParams.get('r');
  if (
    shareToken &&
    shareToken.trim().length > 0 &&
    shouldRedirectReferralToSignup({
      pathname: nextUrl.pathname,
      isAuthenticated: request.cookies.has(SESSION_COOKIE_NAME),
    })
  ) {
    const signupUrl = new URL(SIGNUP_PATH, nextUrl.origin);
    signupUrl.searchParams.set('mode', 'signup');
    return attachReferralCookie(request, NextResponse.redirect(signupUrl), brandUrl);
  }

  // Get the hostname from the request headers
  const hostname = request.headers.get('host') || '';
  
  // Clone the request headers
  const requestHeaders = new Headers(request.headers);
  
  // Add the hostname to the headers so it can be accessed in server components
  requestHeaders.set('x-hostname', hostname);
  
  // You can also add logic here to rewrite paths based on hostname if needed
  // For example, if you wanted to map domains to specific paths internally

  // pathname is already scoped to a non-/api page request at this point --
  // /api/* returned above -- so the exemption list below only needs to
  // account for non-API paths this middleware still shouldn't gate.
  const isExemptRoute =
    pathname === '/maintenance' ||
    pathname === '/unavailable' ||
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico';

  if (!isExemptRoute) {
    const { exists, maintenance, knownBrandUrls } = await getBrandStatus(request, brandUrl);

    // No brand resolves for this domain: show a friendly, brand-neutral page.
    // Rewrite (not redirect) so the user keeps their URL and there's no flash.
    if (!exists) {
      const url = request.nextUrl.clone();
      url.pathname = '/unavailable';
      return NextResponse.rewrite(url);
    }

    // A program page on another brand's domain gets a real 308 to the owning brand. Runs before
    // the maintenance branch: it serves nothing from this domain and the target is the permanent
    // answer whatever this brand's maintenance state is. After the ?r= branch above, which keeps
    // its behaviour. Document navigations only (GET/HEAD, not RSC fetches); the page's soft
    // redirect and canonical remain the fallback for everything else.
    const programIdentifier =
      (request.method === 'GET' || request.method === 'HEAD') && !request.headers.has('rsc')
        ? getProgramPageIdentifier(pathname)
        : null;
    // Gate only (saves the API call on localhost/previews); the decision itself is
    // getCrossBrandProgramRedirect -> isProgramOnOtherBrand.
    const requestKey = brandDomainKey(hostname);
    if (
      programIdentifier &&
      requestKey &&
      knownBrandUrls.some((url) => brandDomainKey(url) === requestKey)
    ) {
      const target = getCrossBrandProgramRedirect({
        requestHost: hostname,
        knownBrandUrls,
        owner: await getProgramOwner(request, programIdentifier),
        search: nextUrl.search,
      });
      if (target) {
        return NextResponse.redirect(target, {
          status: 308,
          headers: { 'Cache-Control': CROSS_BRAND_REDIRECT_CACHE_CONTROL },
        });
      }
    }

    if (maintenance) {
      const url = request.nextUrl.clone();
      url.pathname = '/maintenance';
      return attachReferralCookie(request, NextResponse.redirect(url), brandUrl);
    }
  }
  
  return attachReferralCookie(request, NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  }), brandUrl);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     *
     * `api` USED to be excluded here too, which is why the refreshToken
     * cookie every login route sets went completely unread for as long as it
     * existed (N-2026-09-10-F) -- middleware, the only place positioned to
     * refresh a session centrally for all 38 API proxy routes, never ran on
     * them. It is included now specifically so refreshSessionForRequest gets
     * a chance to run before every /api/* request; see the branch at the top
     * of middleware() for why that does NOT mean the rest of this file's
     * logic (referral capture, maintenance rewrites, etc.) runs against API
     * calls too.
     */
    '/((?!_next/static|_next/image|favicon.ico|img/).*)',
  ],
};
