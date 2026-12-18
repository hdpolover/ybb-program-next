// __tests__/paymentRowDisplay.test.ts
//
// The row no longer prints its dates as sentences: the tile, badge and
// countdown all come from describePaymentRow, so pin what each state yields.

import { describe, it, expect } from 'vitest';

import {
  describePaymentRow,
  splitAmount,
} from '@/components/dashboard/payments/paymentRowDisplay';

const NOW = new Date(2026, 11, 18, 10, 0, 0);
const daysFromNow = (days: number) => new Date(2026, 11, 18 + days, 12, 0, 0).toISOString();

describe('describePaymentRow', () => {
  it('counts the days left inclusively and turns overdue once the due day has passed', () => {
    expect(describePaymentRow({ status: 'unpaid', dueDate: daysFromNow(20) }, NOW)).toMatchObject({
      tone: 'pending',
      dateCaption: 'Due',
      countdown: '21 days left',
    });
    expect(describePaymentRow({ status: 'unpaid', dueDate: daysFromNow(0) }, NOW).countdown).toBe(
      '1 day left',
    );
    expect(describePaymentRow({ status: 'unpaid', dueDate: daysFromNow(-4) }, NOW)).toMatchObject({
      tone: 'overdue',
      countdown: '4 days overdue',
    });
  });

  it('shows the paid date, not the due date, on a paid row', () => {
    const row = describePaymentRow(
      { status: 'paid', dueDate: daysFromNow(-30), paidAt: '2026-10-22T06:27:00.000Z' },
      NOW,
    );
    expect(row).toMatchObject({ tone: 'paid', dateCaption: 'Paid', countdown: null });
    expect(row.date?.toISOString()).toBe('2026-10-22T06:27:00.000Z');
  });

  it('never tells a closed-window fee it is overdue', () => {
    expect(
      describePaymentRow({ status: 'unpaid', windowClosed: true, dueDate: daysFromNow(-10) }, NOW),
    ).toMatchObject({ tone: 'closed', dateCaption: 'Closed', countdown: null });
  });

  it('survives a missing or unparseable due date', () => {
    expect(describePaymentRow({ status: 'unpaid', dueDate: 'not-a-date' }, NOW)).toMatchObject({
      date: null,
      countdown: 'No deadline',
    });
    expect(describePaymentRow({ status: 'processing' }, NOW)).toMatchObject({
      date: null,
      statusLabel: 'Awaiting verification',
    });
  });
});

describe('splitAmount', () => {
  it('separates a leading currency code and leaves anything else whole', () => {
    expect(splitAmount('USD 15.00')).toEqual({ currency: 'USD', value: '15.00' });
    expect(splitAmount('IDR 186500.00')).toEqual({ currency: 'IDR', value: '186500.00' });
    expect(splitAmount('$15.00')).toEqual({ currency: null, value: '$15.00' });
    expect(splitAmount('-')).toEqual({ currency: null, value: '-' });
  });
});
