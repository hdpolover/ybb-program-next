// __tests__/pickDefaultEdition.test.ts
import { describe, it, expect } from 'vitest';
import { pickDefaultEditionIndex } from '@/lib/registration/edition';

// MEYS on 2026-12-05: the 6th is still 'open' program-side (closes today) but
// its last fee window ended 30 Nov; the 7th is open with a live window.
const now = new Date('2026-12-05T09:00:00Z');
const tier = (start: string, end: string) => ({ fee_type: 'registration_fee', validity_periods: [{ start_date: start, end_date: end }] });
const meys6 = {
  status: 'open',
  year: 2026,
  registration_dates: { open: '2026-04-30T00:00:00Z', close: '2026-12-05T16:59:00Z' },
  registration_types: [tier('2026-05-24T17:00:00Z', '2026-11-30T16:59:00Z')],
};
const meys7 = {
  status: 'open',
  year: 2027,
  registration_dates: { open: '2026-08-28T00:00:00Z', close: '2027-03-20T16:59:00Z' },
  registration_types: [tier('2026-08-31T17:00:00Z', '2027-02-22T16:59:00Z')],
};

describe('pickDefaultEditionIndex', () => {
  it('skips an edition that is open in name only for one with a live fee window', () => {
    expect(pickDefaultEditionIndex([meys6, meys7], now)).toBe(1);
  });

  it('keeps the soonest-closing edition when both can be registered for', () => {
    const live6 = { ...meys6, registration_types: [tier('2026-05-24T17:00:00Z', '2026-12-05T16:59:00Z')] };
    expect(pickDefaultEditionIndex([live6, meys7], now)).toBe(0);
  });

  it('falls back to the first open edition when none has a live window', () => {
    const closed7 = { ...meys7, registration_types: [tier('2026-08-31T17:00:00Z', '2026-09-30T16:59:00Z')] };
    expect(pickDefaultEditionIndex([meys6, closed7], now)).toBe(0);
  });

  it('treats an edition without tier data as purchasable, as before', () => {
    expect(pickDefaultEditionIndex([{ status: 'closed', year: 2027 }, { status: 'open', year: 2026 }], now)).toBe(1);
  });

  it('picks the newest when nothing is open', () => {
    expect(pickDefaultEditionIndex([{ status: 'closed', year: 2025 }, { status: 'closed', year: 2027 }], now)).toBe(1);
  });
});
