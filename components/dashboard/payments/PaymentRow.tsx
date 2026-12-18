// components/dashboard/payments/PaymentRow.tsx
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock4,
  CreditCard,
  Eye,
  Hourglass,
  Lock,
  Printer,
  type LucideIcon,
} from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import {
  REGISTRATION_WINDOW_CLOSED_ROW_MESSAGE,
  resolvePaymentRowAction,
} from '@/lib/dashboard/paymentOutcome';
import {
  describePaymentRow,
  splitAmount,
  toTileDate,
  type PaymentTone,
} from '@/components/dashboard/payments/paymentRowDisplay';

const paymentsTheme = componentsTheme.dashboardPayments;

export type PaymentRowTarget = 'make-payment' | 'detail' | 'print';

export interface PaymentRowData {
  id: string;
  label: string;
  status: 'paid' | 'unpaid' | 'processing' | 'failed';
  paymentType: string;
  amount: string;
  hasInvoice?: boolean;
  canPay?: boolean;
  windowClosed?: boolean;
  dueDate?: string;
  paidAt?: string;
}

interface PaymentRowProps {
  payment: PaymentRowData;
  isLoading: boolean;
  canSwitchCategory: boolean;
  switchTargetLabel: string;
  onSwitch: () => void;
  onAction: (target: PaymentRowTarget) => void;
}

// Same colour families as the summary cards above the list. Band text pairs
// are picked for AA contrast, which is why amber is dark-on-bright.
const TONE: Record<
  PaymentTone,
  { icon: LucideIcon; tile: string; band: string; badge: string; countdown: string }
> = {
  paid: {
    icon: CheckCircle2,
    tile: 'bg-emerald-50 text-emerald-900 ring-emerald-200',
    band: 'bg-emerald-700 text-white',
    badge: paymentsTheme.statusBadgePaid,
    countdown: 'text-emerald-800',
  },
  pending: {
    icon: Clock4,
    tile: 'bg-amber-50 text-amber-950 ring-amber-200',
    band: 'bg-amber-400 text-amber-950',
    badge: 'bg-amber-50 text-amber-800 ring-amber-200',
    countdown: 'text-amber-800',
  },
  overdue: {
    icon: AlertTriangle,
    tile: 'bg-rose-50 text-rose-900 ring-rose-200',
    band: 'bg-rose-600 text-white',
    badge: paymentsTheme.statusBadgeUnpaid,
    countdown: 'text-rose-700',
  },
  closed: {
    icon: Lock,
    tile: 'bg-slate-50 text-slate-700 ring-slate-200',
    band: 'bg-slate-600 text-white',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
    countdown: 'text-slate-700',
  },
};

export default function PaymentRow({
  payment,
  isLoading,
  canSwitchCategory,
  switchTargetLabel,
  onSwitch,
  onAction,
}: PaymentRowProps) {
  const rowAction = resolvePaymentRowAction(payment);
  const windowClosed = rowAction === 'window-closed';
  // A closed-window fee with no invoice has nothing to show: the detail view
  // would try to mint one and be refused.
  const canViewDetail = !(windowClosed && payment.hasInvoice === false);
  const canPrintInvoice = payment.hasInvoice !== false;
  // The type ("Registration Fee") is only worth showing when the tier name the
  // admin typed does not already say it.
  const typePrefix =
    payment.paymentType &&
    payment.paymentType !== 'General' &&
    !payment.label.toLowerCase().includes(payment.paymentType.toLowerCase())
      ? payment.paymentType
      : null;

  const display = describePaymentRow(payment);
  const tone = TONE[display.tone];
  const ToneIcon = payment.status === 'processing' ? Hourglass : tone.icon;
  const tileDate = display.date ? toTileDate(display.date) : null;
  const amount = splitAmount(payment.amount);

  return (
    <li className={paymentsTheme.paymentRow}>
      {/* The date as a calendar leaf: its colour is the status, its band says
          which date it is, so neither has to be spelled out in a sentence. */}
      <div
        className={`flex w-16 shrink-0 flex-col self-start overflow-hidden rounded-xl text-center ring-1 ${tone.tile}`}
      >
        <p className={`px-1 py-1 text-[10px] font-bold uppercase leading-none tracking-wide ${tone.band}`}>
          {display.dateCaption}
        </p>
        <div className="flex min-h-[2.75rem] flex-col items-center justify-center px-1 py-1.5">
          {tileDate ? (
            <time dateTime={display.date?.toISOString()} title={tileDate.full}>
              <span className="block text-2xl font-extrabold leading-none tabular-nums">
                {tileDate.day}
              </span>
              <span className="mt-1 block text-[10px] font-semibold leading-none">
                {tileDate.monthYear}
              </span>
            </time>
          ) : (
            <ToneIcon className="h-6 w-6" aria-hidden="true" />
          )}
        </div>
      </div>

      <div className={paymentsTheme.paymentRowIdentity}>
        {typePrefix ? <p className={paymentsTheme.paymentRowType}>{typePrefix}</p> : null}
        <p className={paymentsTheme.paymentRowLabel}>{payment.label}</p>
        {/* A paid row is settled: the green tile already says so, nothing to add. */}
        {display.tone !== 'paid' ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`${paymentsTheme.statusBadgeBase} ${tone.badge}`}>
              <ToneIcon className="h-3 w-3" aria-hidden="true" />
              {display.statusLabel}
            </span>
            {display.countdown ? (
              <span className={`text-xs font-bold ${tone.countdown}`}>{display.countdown}</span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className={paymentsTheme.paymentRowSettle}>
        <p className="min-w-0 break-words text-xl font-extrabold leading-none tracking-tight text-slate-900 tabular-nums">
          {amount.currency ? (
            <span className="mr-1 text-[11px] font-bold tracking-normal text-slate-500">
              {amount.currency}
            </span>
          ) : null}
          {amount.value}
        </p>

        {/* Pay now and the Details/Invoice pair are the two things that wrap,
            so a narrow row gets Pay now across the line and the pair sharing
            the next one, never a lone button. Nothing grows until it wraps:
            the container is only as wide as its content while that fits. */}
        <div className={paymentsTheme.paymentRowActions}>
          {rowAction === 'pay' ? (
            <button
              type="button"
              className={`grow ${paymentsTheme.primaryActionButton}`}
              disabled={isLoading}
              onClick={() => onAction('make-payment')}
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              Pay now
            </button>
          ) : null}
          {canViewDetail || canPrintInvoice ? (
            <div className="flex grow gap-2">
              {canViewDetail ? (
                <button
                  type="button"
                  className={`grow ${paymentsTheme.secondaryActionButton}`}
                  disabled={isLoading}
                  onClick={() => onAction('detail')}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  Details
                </button>
              ) : null}
              {canPrintInvoice ? (
                <button
                  type="button"
                  className={`grow ${paymentsTheme.secondaryActionButton}`}
                  disabled={isLoading}
                  onClick={() => onAction('print')}
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Invoice
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Replaces Pay on a registration fee whose category window has closed.
          The only way forward is the other category, so offer the switch here
          rather than leaving a dead row. */}
      {windowClosed ? (
        <div className="flex basis-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-amber-50 px-3 py-2.5 ring-1 ring-amber-200">
          <p className="min-w-0 flex-[1_1_12rem] text-xs font-medium text-amber-900">
            {REGISTRATION_WINDOW_CLOSED_ROW_MESSAGE}
          </p>
          {canSwitchCategory ? (
            <button type="button" className={paymentsTheme.secondaryActionButton} onClick={onSwitch}>
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              Switch to {switchTargetLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
