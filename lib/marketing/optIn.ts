// lib/marketing/optIn.ts

/**
 * Wording shown next to every marketing-email opt-in. The API stores its own canonical
 * copy on each consent audit row (MARKETING_CONSENT_TEXT in ybb-platform); if this text
 * changes meaning, bump MARKETING_CONSENT_VERSION there too.
 */
export const MARKETING_OPT_IN_LABEL = 'Send me updates about upcoming YBB programs';

export const MARKETING_ANSWER_REQUIRED_MESSAGE =
  'Please choose Yes or No for updates about upcoming YBB programs';

/** Sends the Yes / No as answered; omitted means "did not answer", so the portal asks later. */
export function marketingOptInField(answer: boolean | null): { marketingOptIn?: boolean } {
  return answer === null ? {} : { marketingOptIn: answer };
}
