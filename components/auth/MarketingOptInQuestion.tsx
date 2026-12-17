// components/auth/MarketingOptInQuestion.tsx
import { MARKETING_OPT_IN_LABEL } from '@/lib/marketing/optIn';

const CHOICES = [
  { label: 'Yes', answer: true },
  { label: 'No', answer: false },
];

/** Required Yes / No consent question. Nothing is preselected and neither choice is favoured. */
export default function MarketingOptInQuestion({
  value,
  onChange,
}: {
  value: boolean | null;
  onChange: (answer: boolean) => void;
}) {
  return (
    <fieldset className="text-sm text-slate-700">
      <legend>{MARKETING_OPT_IN_LABEL}</legend>
      <div className="mt-1 flex gap-6">
        {CHOICES.map(({ label, answer }) => (
          <label key={label} className="inline-flex cursor-pointer items-center gap-2 py-1.5 pr-2">
            <input
              type="radio"
              name="marketingOptIn"
              required
              checked={value === answer}
              onChange={() => onChange(answer)}
              className="h-4 w-4 cursor-pointer accent-[var(--brand-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
