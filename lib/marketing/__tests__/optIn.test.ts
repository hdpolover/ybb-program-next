// lib/marketing/__tests__/optIn.test.ts
import { describe, expect, it } from 'vitest';
import { marketingOptInField } from '@/lib/marketing/optIn';

describe('marketingOptInField', () => {
  it('sends an explicit yes or no, and nothing when unanswered', () => {
    expect(marketingOptInField(true)).toEqual({ marketingOptIn: true });
    expect(marketingOptInField(false)).toEqual({ marketingOptIn: false });
    expect(marketingOptInField(null)).toEqual({});
  });
});
