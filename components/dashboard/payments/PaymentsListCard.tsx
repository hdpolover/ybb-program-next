// components/dashboard/payments/PaymentsListCard.tsx
import Image from 'next/image';
import EmptyState from '@/components/ui/EmptyState';
import { componentsTheme } from '@/lib/theme/components';
import PaymentRow, {
  type PaymentRowData,
  type PaymentRowTarget,
} from '@/components/dashboard/payments/PaymentRow';

const paymentsTheme = componentsTheme.dashboardPayments;

interface PaymentsListCardProps<T extends PaymentRowData> {
  payments: T[];
  actionError: string | null;
  loadingPaymentId: string | null;
  canSwitchCategory: boolean;
  switchTargetLabel: string;
  onSwitch: () => void;
  onAction: (payment: T, target: PaymentRowTarget) => void;
}

export default function PaymentsListCard<T extends PaymentRowData>({
  payments,
  actionError,
  loadingPaymentId,
  canSwitchCategory,
  switchTargetLabel,
  onSwitch,
  onAction,
}: PaymentsListCardProps<T>) {
  return (
    <div className={paymentsTheme.paymentListCard}>
      <div className={paymentsTheme.paymentListHeader}>
        <h2 className="text-sm font-extrabold uppercase tracking-wide">Payment Details</h2>
      </div>

      <div className="p-4 sm:p-5">
        {actionError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {actionError}
          </div>
        )}

        {payments.length === 0 ? (
          <EmptyState
            className="w-full rounded-xl bg-slate-50 px-6 py-10 text-center"
            icon={
              <Image
                src="/img/tablenotfounds.png"
                alt=""
                width={160}
                height={144}
                className="h-auto max-h-36 w-auto"
              />
            }
            title="No payments yet"
            description="Your payment records will appear here once payments are assigned to your account."
          />
        ) : (
          <ul className={paymentsTheme.paymentList}>
            {payments.map(payment => (
              <PaymentRow
                key={payment.id}
                payment={payment}
                isLoading={loadingPaymentId === payment.id}
                canSwitchCategory={canSwitchCategory}
                switchTargetLabel={switchTargetLabel}
                onSwitch={onSwitch}
                onAction={target => onAction(payment, target)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
