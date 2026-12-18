// __tests__/paymentRow.test.tsx
//
// The payments list is one row layout at every width, so each row's actions
// are the only way to pay, open details or print. Pin which actions a row
// offers for the three shapes participants actually see.

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import PaymentRow from '@/components/dashboard/payments/PaymentRow';
import { REGISTRATION_WINDOW_CLOSED_ROW_MESSAGE } from '@/lib/dashboard/paymentOutcome';

type RowPayment = Parameters<typeof PaymentRow>[0]['payment'];

function renderRow(payment: Partial<RowPayment>) {
  render(
    <ul>
      <PaymentRow
        payment={{
          id: 'p-1',
          label: 'Registration Fee',
          status: 'unpaid',
          paymentType: 'Registration Fee',
          period: '1 Oct 2026 - 31 Oct 2026',
          deadline: '5 days left',
          amount: 'USD 15.00',
          ...payment,
        }}
        isLoading={false}
        canSwitchCategory={false}
        switchTargetLabel="Self Funded"
        onSwitch={vi.fn()}
        onAction={vi.fn()}
      />
    </ul>
  );
}

describe('PaymentRow actions', () => {
  it('paid row offers Details and Invoice, not Pay now', () => {
    renderRow({ status: 'paid', hasInvoice: true, deadline: 'Paid 22 Oct 2026, 06:27' });
    expect(screen.getByRole('button', { name: 'Details' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Invoice' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pay now' })).toBeNull();
  });

  it('payable unpaid row offers Pay now', () => {
    renderRow({ status: 'unpaid', canPay: true, hasInvoice: false });
    expect(screen.getByRole('button', { name: 'Pay now' })).toBeInTheDocument();
  });

  it('window-closed row with no invoice explains the closure and hides Details', () => {
    renderRow({ status: 'unpaid', windowClosed: true, canPay: false, hasInvoice: false });
    expect(screen.getByText(REGISTRATION_WINDOW_CLOSED_ROW_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Details' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pay now' })).toBeNull();
  });

  it('shows the payment type only when the label does not already say it', () => {
    renderRow({ label: 'Batch 1', paymentType: 'Program Fee 1' });
    expect(screen.getByText('Program Fee 1')).toBeInTheDocument();
  });
});
