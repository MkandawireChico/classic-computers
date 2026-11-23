"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/format/money";
import { updateReferralStatusAction } from "@/app/admin/referrals/actions";
import type { AdminReferral } from "@/lib/data/admin/referrals";

const STATUSES = ["pending", "qualified", "rewarded", "rejected"];

export function ReferralRow({ referral }: { referral: AdminReferral }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);

  function updateStatus(status: string) {
    setActionError(null);
    startTransition(async () => {
      try {
        const result = await updateReferralStatusAction({ id: referral.id, status });
        if (!result.success) {
          setActionError(result.error);
          return;
        }
        router.refresh();
      } catch {
        setActionError("Could not update referral status. Please try again.");
      }
    });
  }

  return (
    <div aria-busy={isPending} className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border p-3 text-sm">
      <div>
        <p className="text-slate-900">
          <span className="font-medium text-navy-900">{referral.referrer_name ?? "Unknown"}</span>
          <span className="mx-2 text-sm text-slate-400">•</span>
          <span className="text-slate-700">{referral.referred_name ?? "Pending signup"}</span>
        </p>
        <p className="text-xs text-gray-400">
          {new Date(referral.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}
          {referral.reward_amount ? ` · ${formatMoney(referral.reward_amount)} (${referral.reward_status})` : ""}
        </p>
      </div>
      <div className="flex w-full flex-col items-stretch gap-1 sm:w-auto sm:items-end">
      <select aria-label={`Status for referral from ${referral.referrer_name ?? "unknown referrer"}`} value={referral.status} onChange={(e) => updateStatus(e.target.value)} disabled={isPending} className="min-h-11 w-full rounded-card border border-surface-border bg-white px-3 py-2 text-xs text-navy-900 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:opacity-60 sm:w-auto">
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {actionError ? <p role="alert" className="max-w-56 text-right text-xs font-medium text-rose-700">{actionError}</p> : null}
      </div>
    </div>
  );
}
