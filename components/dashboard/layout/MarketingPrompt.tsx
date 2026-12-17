// components/dashboard/layout/MarketingPrompt.tsx
"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getEnvelopeData, isRecord } from "@/lib/api/response";
import { MARKETING_OPT_IN_LABEL } from "@/lib/marketing/optIn";

const PREFERENCES_URL = "/api/portal/preferences";

/** Asks the marketing-email question once, only when the API says it was never answered. */
export default function MarketingPrompt() {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(PREFERENCES_URL, { cache: "no-store" });
        const data = res.ok ? getEnvelopeData(await res.json()) : null;
        // Missing means an older API or a support session: unknown, so do not ask.
        if (!cancelled && isRecord(data) && data.marketingAnswered === false) setIsOpen(true);
      } catch {
        // The prompt is optional; Settings has the same choice.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function answer(marketingEmails: boolean) {
    setIsSaving(true);
    try {
      const res = await fetch(PREFERENCES_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketingEmails }),
      });
      const data = res.ok ? getEnvelopeData(await res.json()) : null;
      if (!isRecord(data) || data.marketingEmails !== marketingEmails) throw new Error("save failed");
      setIsOpen(false);
      toast.success(marketingEmails ? "You will get program updates by email." : "You will not get program updates by email.");
    } catch {
      toast.error("Could not save your answer. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  if (!isOpen) return null;

  return (
    <section
      aria-labelledby="marketing-prompt-label"
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h2 id="marketing-prompt-label" className="text-sm font-semibold text-slate-900">
          {MARKETING_OPT_IN_LABEL}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Account and payment emails are not affected. You can change this in Settings.
        </p>
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => answer(true)} disabled={isSaving} className="disabled:opacity-60">
          Yes
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => answer(false)} disabled={isSaving} className="disabled:opacity-60">
          No thanks
        </Button>
      </div>
    </section>
  );
}
