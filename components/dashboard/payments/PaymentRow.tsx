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
  type PaymentTone,
} from '@/components/dashboard/payments/paymentRowDisplay';
import StatusTile, { TONE_BADGE, type Tone } from '@/components/dashboard/ui/StatusTile';

const paymentsTheme = componentsTheme.dashboardPayments;
const listTheme = componentsTheme.dashboardList;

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

// Same colour families as the summary cards above the list.
const TONE: Record<PaymentTone, { icon: LucideIcon; tile: Tone; countdown: string }> = {
  paid: { icon: CheckCircle2, tile: 'emerald', countdown: 'text-emerald-800' },
  pending: { icon: Clock4, tile: 'amber', countdown: 'text-amber-800' },
  overdue: { icon: AlertTriangle, tile: 'rose', countdown: 'text-rose-700' },
  closed: { icon: Lock, tile: 'slate', countdown: 'text-slate-700' },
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
  const amount = splitAmount(payment.amount);

  return (
    <li className={listTheme.row}>
      {/* The date as a calendar leaf: its colour is the status, its band says
          which date it is, so neither has to be spelled out in a sentence. */}
      <StatusTile tone={tone.tile} caption={display.dateCaption} icon={ToneIcon} date={display.date} />

      <div className={listTheme.rowIdentity}>
        {typePrefix ? <p className={listTheme.rowEyebrow}>{typePrefix}</p> : null}
        <p className={listTheme.rowLabel}>{payment.label}</p>
        {/* A paid row is settled: the green tile already says so, nothing to add. */}
        {display.tone !== 'paid' ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`${listTheme.badgeBase} ${TONE_BADGE[tone.tile]}`}>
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
        <div className={listTheme.rowActions}>
          {rowAction === 'pay' ? (
            <button
              type="button"
              className={`grow ${listTheme.primaryButton}`}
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
                  className={`grow ${listTheme.secondaryButton}`}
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
                  className={`grow ${listTheme.secondaryButton}`}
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
            <button type="button" className={listTheme.secondaryButton} onClick={onSwitch}>
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              Switch to {switchTargetLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
