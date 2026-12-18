// components/dashboard/payments/paymentRowDisplay.ts
import { getCalendarDayDifference, getInclusiveCalendarDaySpan, parseApiDate } from '@/lib/utils';

/** Colour family of a row. Matches the summary cards above the list. */
export type PaymentTone = 'paid' | 'pending' | 'overdue' | 'closed';

export interface PaymentRowDisplay {
  tone: PaymentTone;
  /** Word on the date tile: what the date under it means. */
  dateCaption: string;
  /** The date the tile shows; null renders the status icon instead. */
  date: Date | null;
  statusLabel: string;
  /** Time left or overdue. Only set while the payment can still be late. */
  countdown: string | null;
}

interface PaymentRowDisplayInput {
  status: 'paid' | 'unpaid' | 'processing' | 'failed';
  windowClosed?: boolean;
  dueDate?: string;
  paidAt?: string;
}

function toValidDate(value: string | undefined): Date | null {
  if (!value) return null;
  const parsed = parseApiDate(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Everything a payment row shows about status and time, from the raw fields.
 * The tile carries the date, so no label here repeats it or its timezone.
 */
export function describePaymentRow(
  payment: PaymentRowDisplayInput,
  now: Date = new Date(),
): PaymentRowDisplay {
  const dueDate = toValidDate(payment.dueDate);

  if (payment.status === 'paid') {
    return {
      tone: 'paid',
      dateCaption: 'Paid',
      date: toValidDate(payment.paidAt),
      statusLabel: 'Paid',
      countdown: null,
    };
  }

  if (payment.status === 'processing') {
    return {
      tone: 'pending',
      dateCaption: 'Review',
      date: null,
      statusLabel: 'Awaiting verification',
      countdown: null,
    };
  }

  const statusLabel = payment.status === 'failed' ? 'Failed' : 'Unpaid';

  // "N days overdue" reads as "pay it now"; a closed window cannot be paid.
  if (payment.windowClosed) {
    return { tone: 'closed', dateCaption: 'Closed', date: dueDate, statusLabel, countdown: null };
  }

  if (!dueDate) {
    return {
      tone: payment.status === 'failed' ? 'overdue' : 'pending',
      dateCaption: 'Due',
      date: null,
      statusLabel,
      countdown: 'No deadline',
    };
  }

  const dayDiff = getCalendarDayDifference(now, dueDate);
  if (dayDiff !== null && dayDiff < 0) {
    const days = -dayDiff;
    return {
      tone: 'overdue',
      dateCaption: 'Due',
      date: dueDate,
      statusLabel,
      countdown: `${days} day${days === 1 ? '' : 's'} overdue`,
    };
  }

  // Counts today, so a payment due today still reads "1 day left".
  const daysLeft = getInclusiveCalendarDaySpan(now, dueDate) ?? 1;
  return {
    tone: payment.status === 'failed' ? 'overdue' : 'pending',
    dateCaption: 'Due',
    date: dueDate,
    statusLabel,
    countdown: `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`,
  };
}

/**
 * Splits "USD 15.00" so the number can be set larger than the currency code.
 * Anything that is not "<3-letter code> <rest>" comes back whole.
 */
export function splitAmount(amount: string): { currency: string | null; value: string } {
  const match = /^([A-Z]{3})\s+(\S.*)$/.exec(amount.trim());
  return match ? { currency: match[1], value: match[2] } : { currency: null, value: amount };
}

const TILE_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric' });
const TILE_MONTH_YEAR = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });
const FULL_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Date parts for the tile, in the viewer's own timezone like the rest of the list. */
export function toTileDate(date: Date): { day: string; monthYear: string; full: string } {
  return {
    day: TILE_DAY.format(date),
    monthYear: TILE_MONTH_YEAR.format(date),
    full: FULL_DATE.format(date),
  };
}
