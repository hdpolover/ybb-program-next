// Programs page API types

import type { RegistrationProgramEdition } from './home';

export type ProgramsSectionType =
  | 'hero'
  | 'program_list'
  | 'program_overview'
  | 'registration_info'
  | 'program_activities'
  | 'program_journey'
  | 'program_important_dates'
  | 'previous_programs'
  | 'program_faqs'
  | 'other_programs';

export type ProgramsHeroSection = {
  type: 'hero';
  content: {
    id?: string;
    title: string;
    subtitle: string;
    bg_image: string | null;
    thumbnail?: string | null;
    status?: string;
  };
};

export type ProgramOverviewSubtheme = {
  id: string;
  title: string;
  description: string;
};

export type ProgramOverviewGuidebook = {
  label: string;
  url: string;
};

export type ProgramOverviewSection = {
  type: 'program_overview';
  content: {
    program_name: string | null;
    program_slug: string | null;
    description: string | null;
    theme: string | null;
    subthemes: ProgramOverviewSubtheme[] | null;
    location: string | null;
    program_format: 'in_person' | 'hybrid' | 'online' | null;
    start_date: string | null;
    end_date: string | null;
    duration: string | null;
    guidebooks: ProgramOverviewGuidebook[] | null;
  };
};

export type RegistrationInfoPricingTier = {
  id: string;
  name: string;
  description: string;
  price: string;
  currency: string;
  benefits: string[];
  requirements?: string[];
  fee_type: 'full_fee' | 'registration_fee' | string;
  target?: 'self_funded' | 'fully_funded' | string;
  allowed_categories?: Array<'self_funded' | 'fully_funded' | string>;
  validity_periods?: {
    start_date: string;
    end_date: string;
  }[];
};

export type RegistrationInfoInstruction = {
  title: string;
  icon: string;
  text: string;
};

export type RegistrationInfoSection = {
  type: 'registration_info';
  content: {
    title: string;
    description: string;
    status: string;
    registration_dates: {
      open: string | null;
      close: string | null;
    } | null;
    pricing_tiers: RegistrationInfoPricingTier[];
    instructions: RegistrationInfoInstruction[];
    // Additive: every currently-relevant edition for this brand, soonest-
    // close-first (MEYS 6th/7th concurrent-active-programs bug). The fields
    // above stay driven by the single resolved `currentProgram`, untouched.
    programs?: RegistrationProgramEdition[];
  };
};

export type ProgramActivitiesItem = {
  day: string;
  title: string;
  date: string;
  time_range: string;
  duration: string;
  description: string;
  checklist: string[];
};

export type ProgramActivitiesSection = {
  type: 'program_activities';
  content: {
    title: string;
    subtitle: string;
    items: ProgramActivitiesItem[];
  };
};

export type ProgramJourneyItem = {
  step_number: string;
  title: string;
  description: string;
  date_display: string;
};

export type ProgramJourneySection = {
  type: 'program_journey';
  content: {
    title: string;
    subtitle: string;
    items: ProgramJourneyItem[];
  };
};

export type ProgramImportantDatesItem = {
  date_display: string;
  /**
   * Structured ISO instants backing date_display. Optional for backward compatibility:
   * legacy payloads (or any content source that hasn't been re-edited) may omit these,
   * in which case date_display is heuristically parsed as a fallback. See
   * lib/format/timeline.ts.
   */
  start_date?: string | null;
  end_date?: string | null;
  status: string;
  name: string;
  description: string;
  is_active: boolean;
};

export type ProgramImportantDatesSection = {
  type: 'program_important_dates';
  content: {
    title: string;
    subtitle: string;
    items: ProgramImportantDatesItem[];
  };
};

export type PreviousProgramItem = {
  id: string;
  name: string;
  slug: string;
  thumbnail: string | null;
  year: number | null;
  location: string | null;
  summary?: string | null;
};

export type PreviousProgramsSection = {
  type: 'previous_programs';
  content: {
    title: string;
    items: PreviousProgramItem[];
  };
};

export type ProgramFaqItem = {
  question: string;
  answer: string;
  category: string;
};

export type ProgramFaqsSection = {
  type: 'program_faqs';
  content: {
    title: string;
    items: ProgramFaqItem[];
  };
};

export type OtherProgramsItem = {
  id: string;
  name: string;
  slug: string;
  thumbnail: string | null;
  brand_name: string | null;
  brand_logo: string | null;
  start_date: string | null;
  location: string | null;
  /** Owning brand's website (e.g. https://chinayouthsummit.com); absent on older cached payloads. */
  brand_url?: string | null;
};

export type OtherProgramsSection = {
  type: 'other_programs';
  content: {
    title: string;
    items: OtherProgramsItem[];
  };
};

export type ProgramsListItem = {
  id: string;
  name: string;
  slug: string;
  description: string;
  thumbnail: string | null;
  startDate: string;
  endDate: string;
  location: string;
};

export type ProgramsListSection = {
  type: 'program_list';
  data: ProgramsListItem[];
};

export type ProgramsSection =
  | ProgramsHeroSection
  | ProgramsListSection
  | ProgramOverviewSection
  | RegistrationInfoSection
  | ProgramActivitiesSection
  | ProgramJourneySection
  | ProgramImportantDatesSection
  | PreviousProgramsSection
  | ProgramFaqsSection
  | OtherProgramsSection;

export type ProgramsPageData = {
  slug: string;
  title: string;
  sections: ProgramsSection[];
};

export type ProgramsApiResponse = {
  statusCode: number;
  message: string;
  data: ProgramsPageData;
};
