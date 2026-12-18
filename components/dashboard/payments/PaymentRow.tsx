// components/dashboard/payments/PaymentRow.tsx
import { CreditCard, Eye, Printer } from 'lucide-react';
import { componentsTheme } from '@/lib/theme/components';
import {
  REGISTRATION_WINDOW_CLOSED_ROW_MESSAGE,
  resolvePaymentRowAction,
} from '@/lib/dashboard/paymentOutcome';

const paymentsTheme = componentsTheme.dashboardPayments;

export type PaymentRowTarget = 'make-payment' | 'detail' | 'print';

type PaymentStatus = 'paid' | 'unpaid' | 'processing' | 'failed';

interface PaymentRowData {
  id: string;
  label: string;
  status: PaymentStatus;
  paymentType: string;
  period: string;
  deadline: string;
  amount: string;
  hasInvoice?: boolean;
  canPay?: boolean;
  windowClosed?: boolean;
}

interface PaymentRowProps {
  payment: PaymentRowData;
  isLoading: boolean;
  canSwitchCategory: boolean;
  switchTargetLabel: string;
  onSwitch: () => void;
  onAction: (target: PaymentRowTarget) => void;
}

const STATUS_LABEL: Record<PaymentStatus, string> = {
  paid: 'Paid',
  processing: 'Processing',
  failed: 'Failed',
  unpaid: 'Unpaid',
};

const STATUS_BADGE: Record<PaymentStatus, string> = {
  paid: paymentsTheme.statusBadgePaid,
  processing: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  failed: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  unpaid: paymentsTheme.statusBadgeUnpaid,
};

const DEADLINE_TONE: Record<PaymentStatus, string> = {
  paid: 'text-emerald-700',
  processing: 'text-amber-700',
  failed: 'text-red-700',
  unpaid: 'text-slate-700',
};

/**
 * Replaces Pay on a registration fee whose category window has closed. The
 * participant's only way forward is the other category, so point at the
 * switch flow (the category card above) rather than leaving a dead row.
 */
function RegistrationWindowClosedAction({
  canSwitch,
  switchTargetLabel,
  onSwitch,
}: {
  canSwitch: boolean;
  switchTargetLabel: string;
  onSwitch: () => void;
}) {
  return (
    <span className="max-w-[16rem] text-right text-xs font-medium text-amber-700">
      {REGISTRATION_WINDOW_CLOSED_ROW_MESSAGE}
      {canSwitch ? (
        <>
          {' '}
          <button
            type="button"
            className="cursor-pointer underline decoration-amber-700/60 underline-offset-2 hover:decoration-amber-700"
            onClick={onSwitch}
          >
            Switch to {switchTargetLabel} &rarr;
          </button>
        </>
      ) : null}
    </span>
  );
}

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

  return (
    <li className={paymentsTheme.paymentRow}>
      <div className={paymentsTheme.paymentRowIdentity}>
        {typePrefix ? <p className={paymentsTheme.paymentRowType}>{typePrefix}</p> : null}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className={paymentsTheme.paymentRowLabel}>{payment.label}</p>
          <span className={`${paymentsTheme.statusBadgeBase} ${STATUS_BADGE[payment.status]}`}>
            {STATUS_LABEL[payment.status]}
          </span>
        </div>
        <p className={paymentsTheme.paymentRowMeta}>{payment.period}</p>
      </div>

      <div className={paymentsTheme.paymentRowMoney}>
        <p className={paymentsTheme.paymentRowAmount}>{payment.amount}</p>
        <p className={`text-xs font-semibold ${DEADLINE_TONE[payment.status]}`}>
          {payment.deadline}
        </p>
      </div>

      <div className={paymentsTheme.paymentRowActions}>
        {windowClosed ? (
          <RegistrationWindowClosedAction
            canSwitch={canSwitchCategory}
            switchTargetLabel={switchTargetLabel}
            onSwitch={onSwitch}
          />
        ) : null}
        {rowAction === 'pay' ? (
          <button
            type="button"
            className={paymentsTheme.primaryActionButton}
            disabled={isLoading}
            onClick={() => onAction('make-payment')}
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            Pay now
          </button>
        ) : null}
        {canViewDetail ? (
          <button
            type="button"
            className={paymentsTheme.secondaryActionButton}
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
            className={paymentsTheme.tertiaryActionButton}
            disabled={isLoading}
            onClick={() => onAction('print')}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Invoice
          </button>
        ) : null}
      </div>
    </li>
  );
}
