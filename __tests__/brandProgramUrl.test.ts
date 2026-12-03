// __tests__/brandProgramUrl.test.ts
import { describe, expect, test } from 'vitest';
import { brandProgramUrl, isProgramOnOtherBrand } from '@/lib/programs/brandProgramUrl';

const KNOWN = ['https://middleeastyouthsummit.com', 'https://www.chinayouthsummit.com/', 'https://koreayouthsummit.com'];

describe('brandProgramUrl', () => {
  test('builds an absolute https program url from a brand websiteUrl', () => {
    expect(brandProgramUrl('https://chinayouthsummit.com', 'china-youth-summit-2027')).toBe(
      'https://chinayouthsummit.com/programs/china-youth-summit-2027',
    );
  });

  test('ignores trailing slash and port in the websiteUrl', () => {
    expect(brandProgramUrl('https://chinayouthsummit.com:8443/', 'p1')).toBe('https://chinayouthsummit.com/programs/p1');
  });

  test('keeps the www prefix the brand configured', () => {
    expect(brandProgramUrl('https://www.chinayouthsummit.com', 'p1')).toBe('https://www.chinayouthsummit.com/programs/p1');
  });

  test('accepts a bare domain without a scheme', () => {
    expect(brandProgramUrl('chinayouthsummit.com', 'p1')).toBe('https://chinayouthsummit.com/programs/p1');
  });

  test.each([[null], [undefined], [''], ['   '], ['http://']])('returns null for unusable websiteUrl %j', (value) => {
    expect(brandProgramUrl(value, 'p1')).toBeNull();
  });

  test('returns null for an empty slug', () => {
    expect(brandProgramUrl('https://chinayouthsummit.com', '')).toBeNull();
  });
});

describe('isProgramOnOtherBrand', () => {
  test('flags a program owned by a different known brand', () => {
    expect(isProgramOnOtherBrand('middleeastyouthsummit.com', KNOWN, 'https://chinayouthsummit.com')).toBe(true);
  });

  test('is false for the same brand', () => {
    expect(isProgramOnOtherBrand('middleeastyouthsummit.com', KNOWN, 'https://middleeastyouthsummit.com/')).toBe(false);
  });

  test('treats www host and apex brand url as the same brand', () => {
    expect(isProgramOnOtherBrand('www.middleeastyouthsummit.com', KNOWN, 'https://middleeastyouthsummit.com')).toBe(false);
  });

  test('treats apex host and www brand url as the same brand', () => {
    expect(isProgramOnOtherBrand('chinayouthsummit.com', KNOWN, 'https://www.chinayouthsummit.com')).toBe(false);
  });

  test('ignores port and trailing slash in the brand url', () => {
    expect(isProgramOnOtherBrand('chinayouthsummit.com', KNOWN, 'https://chinayouthsummit.com:443/')).toBe(false);
  });

  test('matches the host against known brands with www stripped on both sides', () => {
    expect(isProgramOnOtherBrand('chinayouthsummit.com', KNOWN, 'https://koreayouthsummit.com')).toBe(true);
  });

  test.each([[''], [null], [undefined], ['localhost'], ['127.0.0.1'], ['my-preview.vercel.app']])(
    'is false when the host brand cannot be determined (%j)',
    (host) => {
      expect(isProgramOnOtherBrand(host, KNOWN, 'https://chinayouthsummit.com')).toBe(false);
    },
  );

  test('is false when the program brand is not a known brand (inactive brand domain this app does not serve)', () => {
    expect(isProgramOnOtherBrand('middleeastyouthsummit.com', KNOWN, 'https://worldyouthfest.com')).toBe(false);
  });

  test('is false when no known brands are available', () => {
    expect(isProgramOnOtherBrand('middleeastyouthsummit.com', [], 'https://chinayouthsummit.com')).toBe(false);
  });

  test.each([[null], [undefined], [''], ['http://']])('is false when the program brand url is unusable (%j)', (url) => {
    expect(isProgramOnOtherBrand('middleeastyouthsummit.com', KNOWN, url)).toBe(false);
  });
});
