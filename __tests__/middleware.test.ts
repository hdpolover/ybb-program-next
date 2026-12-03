// __tests__/middleware.test.ts

import { describe, it, expect } from 'vitest';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  getCrossBrandProgramRedirect,
  getProgramPageIdentifier,
  STATIC_PROGRAM_SEGMENTS,
  shouldStoreReferralCode,
  shouldRedirectReferralToSignup,
  normalizeReferralCode,
} from '@/middleware';

describe('shouldStoreReferralCode', () => {
  it('rejects an empty code', () => {
    expect(shouldStoreReferralCode('')).toBe(false);
  });

  it('rejects a whitespace-only code', () => {
    expect(shouldStoreReferralCode('   ')).toBe(false);
  });

  it('keeps a normal ambassador code', () => {
    expect(shouldStoreReferralCode('ABC-123')).toBe(true);
  });

  it('keeps a code at exactly the 20-char cap', () => {
    expect(shouldStoreReferralCode('A'.repeat(20))).toBe(true);
  });

  it('rejects a code over the 20-char cap', () => {
    expect(shouldStoreReferralCode('A'.repeat(21))).toBe(false);
  });

  it('trims surrounding whitespace before measuring length', () => {
    expect(shouldStoreReferralCode(`  ${'A'.repeat(20)}  `)).toBe(true);
    expect(shouldStoreReferralCode(`  ${'A'.repeat(21)}  `)).toBe(false);
  });
});

describe('normalizeReferralCode', () => {
  it('accepts a real 8-char ambassador code', () => {
    expect(normalizeReferralCode('HAM95757')).toBe('HAM95757');
  });

  // The backend matches codes by exact match and generates them uppercase, so
  // a hand-typed or link-mangled lowercase code has to be folded.
  it('uppercases a hand-typed lowercase code', () => {
    expect(normalizeReferralCode('ham95757')).toBe('HAM95757');
  });

  it('trims padding that would otherwise be stored verbatim', () => {
    expect(normalizeReferralCode('  HAM95757  ')).toBe('HAM95757');
  });

  it('accepts a hyphenated legacy code', () => {
    expect(normalizeReferralCode('REF-12345')).toBe('REF-12345');
  });

  it('rejects a short page word', () => {
    expect(normalizeReferralCode('lang')).toBeNull();
  });

  it('rejects a multi-word search phrase', () => {
    expect(normalizeReferralCode('youth summit')).toBeNull();
  });

  /**
   * Deliberate: a single long word IS shape-valid, because any rule loose
   * enough to admit real codes admits real search terms too. AMBASSADOR and
   * ELIGIBILITIES were both found on production participant records. What stops
   * them now is that `q`, `c` and `s` are no longer referral params, not this
   * function. Do not "fix" this by tightening the regex, it cannot be tightened
   * far enough without rejecting real codes.
   */
  it('cannot distinguish a long page word from a code (param list is the defense)', () => {
    expect(normalizeReferralCode('eligibilities')).toBe('ELIGIBILITIES');
    expect(normalizeReferralCode('ambassador')).toBe('AMBASSADOR');
  });

  it('rejects an over-length value that would overflow the column', () => {
    expect(normalizeReferralCode('A'.repeat(21))).toBeNull();
  });

  it('rejects empty, blank and missing values', () => {
    expect(normalizeReferralCode('')).toBeNull();
    expect(normalizeReferralCode('   ')).toBeNull();
    expect(normalizeReferralCode(null)).toBeNull();
    expect(normalizeReferralCode(undefined)).toBeNull();
  });
});

describe('shouldRedirectReferralToSignup', () => {
  it('sends an anonymous visitor from the program page to sign-up', () => {
    expect(
      shouldRedirectReferralToSignup({
        pathname: '/programs/china-youth-summit-2026',
        isAuthenticated: false,
      }),
    ).toBe(true);
  });

  it('sends an anonymous visitor from the home page to sign-up', () => {
    expect(shouldRedirectReferralToSignup({ pathname: '/', isAuthenticated: false })).toBe(true);
  });

  it('leaves a signed-in visitor on the page the link pointed at', () => {
    expect(
      shouldRedirectReferralToSignup({
        pathname: '/programs/china-youth-summit-2026',
        isAuthenticated: true,
      }),
    ).toBe(false);
  });

  // Guards the redirect loop: a referral param surviving onto the target must
  // not bounce the sign-up page back to itself.
  it('does not redirect a request already on the sign-up path', () => {
    expect(shouldRedirectReferralToSignup({ pathname: '/login', isAuthenticated: false })).toBe(
      false,
    );
  });
});

describe('getProgramPageIdentifier', () => {
  it('accepts exactly /programs/<one segment>', () => {
    expect(getProgramPageIdentifier('/programs/china-youth-summit-2027')).toBe('china-youth-summit-2027');
    expect(getProgramPageIdentifier('/programs/china-youth-summit-2027/')).toBe('china-youth-summit-2027');
    expect(getProgramPageIdentifier('/programs/c1a2e3f4-0000-4000-8000-111122223333')).toBe(
      'c1a2e3f4-0000-4000-8000-111122223333',
    );
  });

  it('rejects the index, deeper paths, other roots and api paths', () => {
    expect(getProgramPageIdentifier('/programs')).toBeNull();
    expect(getProgramPageIdentifier('/programs/')).toBeNull();
    expect(getProgramPageIdentifier('/programs/a/b')).toBeNull();
    expect(getProgramPageIdentifier('/api/programs/a')).toBeNull();
    expect(getProgramPageIdentifier('/other/a')).toBeNull();
  });

  it('rejects every static sibling route', () => {
    for (const segment of STATIC_PROGRAM_SEGMENTS) {
      expect(getProgramPageIdentifier(`/programs/${segment}`)).toBeNull();
    }
  });

  it('rejects segments that are not slug or UUID shaped', () => {
    expect(getProgramPageIdentifier('/programs/%2e%2e')).toBeNull();
    expect(getProgramPageIdentifier('/programs/a%2Fb')).toBeNull();
    expect(getProgramPageIdentifier('/programs/%E0%A4%A')).toBeNull();
    expect(getProgramPageIdentifier(`/programs/${'a'.repeat(201)}`)).toBeNull();
  });

  it('lists every static directory under app/programs (rot guard)', () => {
    const dirs = readdirSync(join(process.cwd(), 'app/programs'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('['))
      .map((entry) => entry.name)
      .sort();
    expect(dirs).toEqual([...STATIC_PROGRAM_SEGMENTS].sort());
  });
});

describe('getCrossBrandProgramRedirect', () => {
  const known = [
    'https://chinayouthsummit.com',
    'https://middleeastyouthsummit.com',
    'koreayouthsummit.com',
  ];
  const china = { slug: 'china-youth-summit-2027', brandUrl: 'https://chinayouthsummit.com' };

  it('redirects a program on another known brand to the owning brand slug URL', () => {
    expect(
      getCrossBrandProgramRedirect({ requestHost: 'middleeastyouthsummit.com', knownBrandUrls: known, owner: china, search: '' }),
    ).toBe('https://chinayouthsummit.com/programs/china-youth-summit-2027');
  });

  it('does not redirect on the owning brand, with or without www or a port', () => {
    for (const requestHost of ['chinayouthsummit.com', 'www.chinayouthsummit.com', 'chinayouthsummit.com:443']) {
      expect(getCrossBrandProgramRedirect({ requestHost, knownBrandUrls: known, owner: china, search: '' })).toBeNull();
    }
  });

  it('treats a www request host as the known brand', () => {
    expect(
      getCrossBrandProgramRedirect({ requestHost: 'www.middleeastyouthsummit.com', knownBrandUrls: known, owner: china, search: '' }),
    ).toBe('https://chinayouthsummit.com/programs/china-youth-summit-2027');
  });

  it('never redirects from unknown hosts', () => {
    for (const requestHost of ['localhost:3000', '127.0.0.1', 'pr-12.preview.example.com', '', null, undefined]) {
      expect(getCrossBrandProgramRedirect({ requestHost, knownBrandUrls: known, owner: china, search: '' })).toBeNull();
    }
  });

  it('never redirects without a known-brand list, an owner or a usable brand URL', () => {
    expect(getCrossBrandProgramRedirect({ requestHost: 'middleeastyouthsummit.com', knownBrandUrls: [], owner: china, search: '' })).toBeNull();
    expect(getCrossBrandProgramRedirect({ requestHost: 'middleeastyouthsummit.com', knownBrandUrls: known, owner: null, search: '' })).toBeNull();
    expect(
      getCrossBrandProgramRedirect({ requestHost: 'middleeastyouthsummit.com', knownBrandUrls: known, owner: { slug: 'x', brandUrl: '  ' }, search: '' }),
    ).toBeNull();
  });

  it('handles a brand URL stored without a scheme', () => {
    expect(
      getCrossBrandProgramRedirect({
        requestHost: 'chinayouthsummit.com',
        knownBrandUrls: known,
        owner: { slug: 'korea-youth-summit-2027', brandUrl: 'koreayouthsummit.com' },
        search: '',
      }),
    ).toBe('https://koreayouthsummit.com/programs/korea-youth-summit-2027');
  });

  it('lands a UUID request on the slug URL and keeps the query string', () => {
    expect(
      getCrossBrandProgramRedirect({
        requestHost: 'middleeastyouthsummit.com',
        knownBrandUrls: known,
        owner: china,
        search: '?utm_source=x&ref=ABC12345',
      }),
    ).toBe('https://chinayouthsummit.com/programs/china-youth-summit-2027?utm_source=x&ref=ABC12345');
  });
});
