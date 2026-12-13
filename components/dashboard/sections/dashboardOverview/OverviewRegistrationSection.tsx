"use client";

import { ArrowLeftRight, GraduationCap, AlertTriangle, Info } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useDashboardData } from "@/components/dashboard/DashboardDataContext";
import { getErrorMessage, getMessage, isRecord } from "@/lib/api/response";
import {
  flushSwitchCategoryFeedback,
  queueSwitchCategoryFeedback,
} from "@/lib/dashboard/switchCategoryFeedback";
import { componentsTheme } from "@/lib/theme/components";
import ApplicationStatusCard from "./ApplicationStatusCard";
import DashboardPageSkeleton from "@/components/dashboard/ui/DashboardPageSkeleton";
import { toast } from "sonner";

const overviewTheme = componentsTheme.dashboardOverview;

export default function OverviewRegistrationSection() {
  const { dashboardSummary, isDashboardSummaryLoading } = useDashboardData();
  const activeApplication = dashboardSummary?.activeApplication ?? null;

  const [showModal, setShowModal] = useState(false);
  // Informational popup shown when the user tries to switch INTO Fully Funded
  // but its registration period has already closed. Distinct from the standard
  // confirm modal — no API call is made; the participant stays Self Funded.
  const [showFfClosedPopup, setShowFfClosedPopup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Track the category that was active when the user last expanded the description.
  // When the category changes, the key changes and the expanded state resets to false.
  const [expandedForCategory, setExpandedForCategory] = useState<string | undefined>(undefined);
  const isDescriptionExpanded = expandedForCategory === activeApplication?.category;
  const setIsDescriptionExpanded = (value: boolean) => {
    setExpandedForCategory(value ? (activeApplication?.category ?? '') : undefined);
  };

  useEffect(() => {
    flushSwitchCategoryFeedback();
  }, []);

  const categoryUi = useMemo(() => {
    const category = activeApplication?.category;
    if (category === "fully_funded") {
      return {
        label: "Fully Funded Participant",
        description:
          "You're registered as a Fully Funded participant. Complete all requirements including essays and interviews. You'll pay program fees in scheduled batches, and if selected after the evaluation process, all your payments will be reimbursed.",
      };
    }
    if (category === "self_funded") {
      return {
        label: "Self Funded Participant",
        description:
          "You're registered as a Self Funded participant. Complete all requirements including essays and interviews. You'll pay program fees in scheduled batches to confirm your participation.",
      };
    }

    return {
      label: "Participant",
      description:
        "Review your application category and complete all required steps to continue your journey.",
    };
  }, [activeApplication?.category]);

  const canSwitchCategory = activeApplication?.canSwitchCategory ?? false;
  const switchCategoryMessage = activeApplication?.switchCategoryMessage?.trim() || "";
  const switchCategoryBlockingInvoiceId =
    activeApplication?.switchCategoryBlockingInvoiceId?.trim() || "";
  // The API sends the blocking invoice whether it is processing or already paid.
  const blockingPaymentLabel = activeApplication?.submissionChecklist?.registrationFeePaid
    ? "View payment"
    : "View pending payment";
  const currentCategory = activeApplication?.category;
  const switchTarget = currentCategory === "self_funded" ? "fully_funded" : "self_funded";
  const switchTargetLabel = switchTarget === "fully_funded" ? "Fully Funded" : "Self Funded";
  const fullyFundedRegistrationClosed =
    activeApplication?.fullyFundedRegistrationClosed ?? false;
  // The participant is currently Fully Funded and that window has closed:
  // the switch text below needs to say why, not just that a switch exists.
  const isStuckOnClosedFullyFunded =
    currentCategory === "fully_funded" && fullyFundedRegistrationClosed;
  const shouldCollapseDescription = categoryUi.description.length > 150;
  const collapsedDescription = `${categoryUi.description.slice(0, 150).trimEnd()}...`;

  if (isDashboardSummaryLoading) {
    return <DashboardPageSkeleton variant="overview-registration" className="w-full" />;
  }

  async function handleSwitch() {
    if (!activeApplication?.id) {
      setError("Application ID not found. Please refresh the page and try again.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/switch-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: activeApplication.id,
          targetCategory: switchTarget,
        }),
      });
      const json = (await res.json().catch(() => null)) as unknown;
      if (!res.ok) {
        const message = getMessage(json) ?? "Failed to switch category. Please try again.";
        const normalized = message.toLowerCase();
        // Defense against a race: the dashboard flag may have been stale when
        // the user clicked, but the authoritative backend guard rejected the
        // switch because Fully Funded registration has closed. In that case,
        // suppress the error toast and surface the informational popup instead.
        const errorCode = isRecord(json) && typeof json.errorCode === "string" ? json.errorCode : "";
        if (
          errorCode === "FULLY_FUNDED_REGISTRATION_CLOSED" ||
          normalized.includes("fully funded registration has closed")
        ) {
          setShowModal(false);
          setError(null);
          setShowFfClosedPopup(true);
          return;
        }
        if (normalized.includes("already in the target category")) {
          queueSwitchCategoryFeedback("info", "Category already switched. Dashboard has been synced.");
          setShowModal(false);
          window.location.reload();
          return;
        }
        setError(getErrorMessage(json, "Failed to switch category. Please try again."));
        toast.error(message);
        return;
      }
      queueSwitchCategoryFeedback("success", `Switched to ${switchTargetLabel}.`);
      setShowModal(false);
      window.location.reload();
    } catch {
      const fallback = "Something went wrong. Please try again.";
      setError(fallback);
      toast.error(fallback);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <ApplicationStatusCard onSwitch={() => setShowModal(true)} />
      <div className={overviewTheme.registrationCard}>
        <div className="flex flex-wrap items-start gap-4">
          <div className={overviewTheme.registrationIconCircle}>
            <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className={overviewTheme.registrationBodyWrapper}>
            <div className={overviewTheme.registrationHeaderRow}>
              <div>
                <h2 className={overviewTheme.registrationTitle}>Your Registration Category</h2>
                <p className={overviewTheme.registrationSubtitle}>{categoryUi.label}</p>
              </div>
            </div>

            <p className={overviewTheme.registrationDescription}>
              <span className="hidden md:inline">{categoryUi.description}</span>
              <span className="md:hidden">
                {shouldCollapseDescription && !isDescriptionExpanded
                  ? collapsedDescription
                  : categoryUi.description}
              </span>
            </p>
            {shouldCollapseDescription ? (
              <button
                type="button"
                className={`${overviewTheme.registrationDescriptionToggle} md:hidden`}
                onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                aria-expanded={isDescriptionExpanded}
              >
                {isDescriptionExpanded ? "Show less" : "Read more"}
              </button>
            ) : null}

            {currentCategory === "self_funded" || currentCategory === "fully_funded" ? (
              <div className={overviewTheme.registrationFooterRow}>
                <div className="flex items-start gap-2">
                  <div
                    className={
                      isStuckOnClosedFullyFunded
                        ? `${overviewTheme.registrationSwitchIconCircle} bg-amber-100 text-amber-600`
                        : overviewTheme.registrationSwitchIconCircle
                    }
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </div>
                  <p
                    className={
                      isStuckOnClosedFullyFunded
                        ? `${overviewTheme.registrationSwitchText} text-amber-700`
                        : overviewTheme.registrationSwitchText
                    }
                  >
                    {isStuckOnClosedFullyFunded && canSwitchCategory ? (
                      <>
                        <span className="font-semibold">Fully Funded registration has closed:</span>{" "}
                        this fee can no longer be paid. Self Funded registration is still open, so
                        switch to Self Funded to continue your application.
                      </>
                    ) : canSwitchCategory ? (
                      <>
                        <span className="font-semibold">Switch Available:</span> You can switch to {switchTargetLabel}
                        registration for guaranteed program participation with standard payment requirements.
                      </>
                    ) : (
                      <>
                        <span className="font-semibold">
                          {isStuckOnClosedFullyFunded
                            ? "Fully Funded registration has closed:"
                            : "Switch Unavailable:"}
                        </span>{" "}
                        {switchCategoryMessage || "Category switching is currently locked."}
                        {switchCategoryBlockingInvoiceId ? (
                          <>
                            {" "}
                            <Link
                              href={`/dashboard/payments/${switchCategoryBlockingInvoiceId}`}
                              className="underline decoration-current/60 underline-offset-2 hover:decoration-current cursor-pointer"
                            >
                              {blockingPaymentLabel} &rarr;
                            </Link>
                          </>
                        ) : null}
                      </>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  className={`${overviewTheme.registrationSwitchButton} disabled:cursor-not-allowed disabled:opacity-50`}
                  onClick={() => {
                    if (!canSwitchCategory) return;
                    // If the switch targets Fully Funded but its registration
                    // window has closed, do NOT call the API or open the confirm
                    // modal — show the informational popup and keep the
                    // participant on Self Funded.
                    if (switchTarget === "fully_funded" && fullyFundedRegistrationClosed) {
                      setShowFfClosedPopup(true);
                      return;
                    }
                    setShowModal(true);
                  }}
                  disabled={!canSwitchCategory}
                  aria-disabled={!canSwitchCategory}
                  title={!canSwitchCategory && switchCategoryMessage ? switchCategoryMessage : undefined}
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  <span>Switch to {switchTargetLabel}</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {showModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 px-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">
                Switch to {switchTargetLabel}?
              </h2>
            </div>

            <p className="mb-3 text-sm text-slate-600">
              This will switch your registration category from{" "}
              <span className="font-medium capitalize">{currentCategory?.replace("_", " ")}</span> to{" "}
              <span className="font-medium">{switchTargetLabel}</span>. Your payment requirements and
              program participation terms will change accordingly.
            </p>

            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="mb-2 font-semibold">What happens to your existing payments</p>
              <ul className="ml-4 list-disc space-y-1 text-xs">
                <li>
                  Any <span className="font-medium">unpaid</span> invoices on your current category will
                  be automatically <span className="font-medium">cancelled</span>.
                </li>
                <li>
                  Payments that are <span className="font-medium">processing</span> (awaiting admin
                  verification) will block the switch — cancel them from the Payments page first.
                </li>
                <li>
                  Already <span className="font-medium">paid</span> payments will block the switch.
                </li>
              </ul>
            </div>

            {error && (
              <p className="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                onClick={() => { setShowModal(false); setError(null); }}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                onClick={handleSwitch}
                disabled={loading}
              >
                <ArrowLeftRight className="h-4 w-4" />
                {loading ? "Switching…" : `Confirm Switch to ${switchTargetLabel}`}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {showFfClosedPopup && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 px-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                <Info className="h-5 w-5 text-blue-600" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">
                Fully Funded registration has closed
              </h2>
            </div>

            <p className="mb-5 text-sm text-slate-600">
              The Fully Funded registration period has ended. You can continue your application as
              Self Funded.
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                onClick={() => setShowFfClosedPopup(false)}
              >
                Got it
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
