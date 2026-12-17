// components/auth/__tests__/MarketingOptInQuestion.test.tsx
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MarketingOptInQuestion from '@/components/auth/MarketingOptInQuestion';
import { MARKETING_OPT_IN_LABEL } from '@/lib/marketing/optIn';

describe('MarketingOptInQuestion', () => {
  it('asks with the exact consent wording, required, with nothing preselected', () => {
    render(<MarketingOptInQuestion value={null} onChange={() => {}} />);
    expect(screen.getByRole('group', { name: MARKETING_OPT_IN_LABEL })).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    radios.forEach((radio) => {
      expect(radio).not.toBeChecked();
      expect(radio).toBeRequired();
    });
  });

  it('reports Yes as true and No as false', async () => {
    const onChange = vi.fn();
    render(<MarketingOptInQuestion value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    await userEvent.click(screen.getByRole('radio', { name: 'No' }));
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it('shows a stored No as selected', () => {
    render(<MarketingOptInQuestion value={false} onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'No' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Yes' })).not.toBeChecked();
  });
});
