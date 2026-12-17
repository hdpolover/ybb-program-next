// __tests__/checkoutMarketingQuestion.test.tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const option = { category: 'self_funded', tierId: 't1', tierName: 'Self Funded', amount: 15, currency: 'USD' };
const edition = { programSlug: 'slug', programName: 'Test Summit', registrationDates: null, options: [option] };
const ready = {
  phase: 'ready',
  notice: false,
  config: { enabled: true, turnstileSiteKey: null, editions: [edition], selected: null },
  selection: { edition, option, line: { programSlug: 'slug', tierId: 't1', category: 'self_funded' }, fellBack: false },
};
vi.mock('@/hooks/useCheckoutSelection', () => ({
  useCheckoutSelection: () => ({ state: ready, chooseEdition: () => {}, chooseCategory: () => {} }),
}));

import CheckoutPage from '@/app/checkout/page';
import { MARKETING_ANSWER_REQUIRED_MESSAGE } from '@/lib/marketing/optIn';

afterEach(() => vi.unstubAllGlobals());

describe('checkout marketing question', () => {
  it('will not submit unanswered, then sends an explicit no', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ message: 'stop here' }) }));
    vi.stubGlobal('fetch', fetchMock);
    const { container } = render(<CheckoutPage />);
    const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    type('Full name', 'Ada Lovelace');
    type('Email', 'ada@gmail.com');
    type('Password', 'Passw0rd!');
    type('Confirm password', 'Passw0rd!');
    fireEvent.click(screen.getByRole('checkbox'));

    // fireEvent.submit skips native validation, so this exercises the submit-time check.
    fireEvent.submit(container.querySelector('form')!);
    expect(await screen.findByText(MARKETING_ANSWER_REQUIRED_MESSAGE)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: 'No' }));
    fireEvent.submit(container.querySelector('form')!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
    expect(JSON.parse(init.body)).toMatchObject({ marketingOptIn: false });
  });
});
