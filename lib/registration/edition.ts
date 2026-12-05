// lib/registration/edition.ts
//
// Plain module, deliberately NOT 'use client': app/page.tsx is a server
// component and HomeRegistrationStrip is a client component, and both need
// this rule. Exporting it from the client component threw at runtime
// ("Attempted to call pickDefaultEditionIndex() from the server").

import {
  getEditionRegistrationPhase,
  type RegistrationDates,
  type RegistrationTierLike,
} from '@/lib/registration/isRegistrationOpen';

type EditionLike = {
  status?: string;
  year?: number;
  registration_types?: RegistrationTierLike[] | null;
  registration_dates?: RegistrationDates;
};

/** 'open' program-side AND, when the edition carries its fee tiers, a tier
 * window covering now. MEYS 6th on 2026-12-05: program close date still today,
 * last tier window ended 30 Nov, so the homepage featured an edition whose
 * cards all said Closed while the 7th was genuinely open. */
function isPurchasable(edition: EditionLike, now: Date): boolean {
  if (edition.status !== 'open') return false;
  if (!edition.registration_types?.length) return true;
  return getEditionRegistrationPhase(edition.registration_types, edition.registration_dates, now) === 'open';
}

/**
 * The edition a visitor should land on: the running one with the closest
 * deadline, else the newest. Editions arrive ordered soonest close first
 * (see home.strategy.ts), so the running one is the first open entry, and an
 * edition someone can actually register for beats one that is open in name only.
 */
export function pickDefaultEditionIndex(editions: EditionLike[], now: Date = new Date()): number {
  const purchasableIndex = editions.findIndex((edition) => isPurchasable(edition, now));
  if (purchasableIndex >= 0) return purchasableIndex;
  const openIndex = editions.findIndex((edition) => edition.status === 'open');
  if (openIndex >= 0) return openIndex;
  if (editions.length === 0) return 0;
  let newest = 0;
  editions.forEach((edition, index) => {
    if ((edition.year ?? 0) > (editions[newest].year ?? 0)) newest = index;
  });
  return newest;
}

/**
 * The edition slug a signup should register into: the one the visitor arrived
 * with (an edition-specific CTA carries ?programSlug=), else the default
 * edition above. Returns '' when there are no editions, which leaves the
 * server to pick exactly as it did before.
 *
 * MEYS 6th/7th incident: for one afternoon signup silently assigned everyone
 * to whichever edition happened to be newest and open. The slug this returns
 * is what the signup form submits, so the assignment matches what the person
 * was shown.
 */
export function resolveSignupEditionSlug(
  editions: (EditionLike & { program_slug?: string })[],
  requestedSlug: string,
): string {
  if (editions.length === 0) return '';
  if (requestedSlug && editions.some((edition) => edition.program_slug === requestedSlug)) {
    return requestedSlug;
  }
  return editions[pickDefaultEditionIndex(editions)]?.program_slug ?? '';
}
