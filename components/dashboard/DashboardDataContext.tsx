'use client';

import { createContext, useContext } from 'react';
import type { AmbassadorData, AmbassadorReferral, AmbassadorReferralStatus } from '@/lib/dashboard/ambassador';

export type PortalDashboardMoney = {
  amount: number;
  currency: string;
};

export type PortalDashboardStats = {
  applicationsCount: number;
  completedProgramsCount: number;
  certificatesCount: number;
  totalRequired: PortalDashboardMoney;
};

export type PortalDashboardGuidebook = {
  label?: string;
  url?: string;
};

export type PortalDashboardSummary = {
  greeting?: string;
  activeApplication?: {
    id?: string;
    programName?: string;
    status?: string;
    category?: string;
    canSwitchCategory?: boolean;
    switchCategoryMessage?: string;
    switchCategoryBlockingInvoiceId?: string;
    fullyFundedRegistrationClosed?: boolean;
    progress?: number;
    currentStep?: string;
    daysUntilDeadline?: number;
    /** ISO date: FF registration window end while open, else the SF one. */
    submissionDeadline?: string;
    /** Close date of the OTHER category while its window is open (switch still possible), else null. */
    alternateCategoryDeadline?: {
      category: 'fully_funded' | 'self_funded';
      deadline: string;
    } | null;
    guidebooks?: PortalDashboardGuidebook[];
    // The four fields below are absent on older API builds; consumers must not assume them.
    submissionChecklist?: {
      formComplete: boolean;
      registrationFeePaid: boolean;
      submitted: boolean;
    };
    /** Draft whose deadline for its current category has passed. */
    isSubmissionClosed?: boolean;
    fundingDecision?: 'awarded' | 'not_awarded' | null;
    /** ISO, program-level. */
    fundingResultsAnnouncedAt?: string | null;
    /** Program already completed or cancelled; absent on older API builds. */
    isProgramClosed?: boolean;
  };
  alerts?: Array<{
    id?: string;
    type?: string;
    title?: string;
    message?: string;
    actionLabel?: string;
    actionUrl?: string;
  }>;
  recentAnnouncements?: Array<{
    id?: string;
    title?: string;
    preview?: string;
    date?: string;
    isRead?: boolean;
  }>;
  stats?: PortalDashboardStats;
};

export type ActiveRole = 'participant' | 'ambassador';

export type AuthMeData = {
  userId: string;
  email: string;
  brandId?: string;
  programCategoryId?: string;
  participantId?: string;
  registeredPrograms?: Array<{
    programId: string;
    programName: string;
    programSlug: string;
    year?: number;
    applicationId?: string;
    applicationStatus?: string;
    // Edition lifecycle (published, completed, cancelled, ...); absent on older API builds.
    programStatus?: string;
  }>;
  // The brand's open edition the participant has no application on, if any.
  joinableProgram?: { id: string; name: string; slug?: string } | null;
  isProfileCompleted?: boolean;
  activeRole?: ActiveRole;
};

export type ParticipantOnboardingData = {
  profileCompletionPercentage?: number;
  displayName?: string;
  fullName?: string;
  originCity?: string;
  originState?: string;
  originCountry?: string;
};

export type ParticipantMeData = {
  id?: string;
  profileCompletionPercentage?: number;
  displayName?: string;
  fullName?: string;
  profilePictureUrl?: string;
};

export type { AmbassadorData, AmbassadorReferral, AmbassadorReferralStatus };

type DashboardDataContextValue = {
  dashboardSummary: PortalDashboardSummary | null;
  isDashboardSummaryLoading: boolean;
  me: AuthMeData | null;
  onboarding: ParticipantOnboardingData | null;
  participantProfile: ParticipantMeData | null;
  ambassadorData: AmbassadorData | null;
  isAmbassador: boolean;
  isAmbassadorDataLoading: boolean;
};

const DashboardDataContext = createContext<DashboardDataContextValue>({
  dashboardSummary: null,
  isDashboardSummaryLoading: false,
  me: null,
  onboarding: null,
  participantProfile: null,
  ambassadorData: null,
  isAmbassador: false,
  isAmbassadorDataLoading: false,
});

export function DashboardDataProvider({
  dashboardSummary,
  isDashboardSummaryLoading,
  me,
  onboarding,
  participantProfile,
  ambassadorData,
  isAmbassador,
  isAmbassadorDataLoading,
  children,
}: {
  dashboardSummary: PortalDashboardSummary | null;
  isDashboardSummaryLoading: boolean;
  me: AuthMeData | null;
  onboarding: ParticipantOnboardingData | null;
  participantProfile: ParticipantMeData | null;
  ambassadorData: AmbassadorData | null;
  isAmbassador: boolean;
  isAmbassadorDataLoading: boolean;
  children: React.ReactNode;
}) {
  return (
    <DashboardDataContext.Provider
      value={{
        dashboardSummary,
        isDashboardSummaryLoading,
        me,
        onboarding,
        participantProfile,
        ambassadorData,
        isAmbassador,
        isAmbassadorDataLoading,
      }}
    >
      {children}
    </DashboardDataContext.Provider>
  );
}

export function useDashboardData() {
  return useContext(DashboardDataContext);
}
