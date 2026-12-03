"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { recordPaymentTransactionAction } from "@/app/admin/orders/actions";

export function PaymentTransactionForm({
  orderId,
  currency,
  paymentMethod,
  outstanding,
  refundable,
}: {
  orderId: string;
  currency: string;
  paymentMethod: string;
  outstanding: number;
  refundable: number;
}) {
  const router = useRouter();
  const [transactionType, setTransactionType] = useState<"payment" | "refund">("payment");
  const providerOptions = ["TNM Mpamba", "Airtel Money", "Standard Bank", "National Bank of Malawi", "FDH Bank", "Cash at shop", "Bank transfer"];
  const initialProvider = paymentMethod === "pay_at_shop" ? "Cash at shop" : paymentMethod === "bank_transfer" ? "Bank transfer" : "";
  const [providerChoice, setProviderChoice] = useState(initialProvider || "Other");
  const [otherProvider, setOtherProvider] = useState("");
  const provider = providerChoice === "Other" ? otherProvider : providerChoice;
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [verified, setVerified] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmTransaction, setConfirmTransaction] = useState(false);

  const limit = transactionType === "payment" ? outstanding : refundable;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    if (!verified) {
      setError("Confirm you have verified this payment or refund in the provider account.");
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > limit) {
      setError(transactionType === "payment"
        ? "Enter an amount within the outstanding balance."
        : "Enter an amount within the verified refundable balance.");
      return;
    }

    setConfirmTransaction(true);
  }

  async function confirmTransactionSubmission() {
    if (pending) return;
    const confirmedAmount = Number(amount);
    if (!verified || !provider.trim() || !Number.isFinite(confirmedAmount) || confirmedAmount <= 0 || confirmedAmount > limit) {
      setError("Review the provider verification, amount and available balance before recording.");
      setConfirmTransaction(false);
      return;
    }
    setConfirmTransaction(false);
    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await recordPaymentTransactionAction({
        orderId,
        transactionType,
        provider,
        amount: Number(amount),
        currency,
        providerReference: reference,
        providerChecked: verified,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setAmount("");
      setReference("");
      setVerified(false);
      setSuccess(transactionType === "payment"
        ? "Payment transaction recorded. The order balance is refreshing."
        : "Refund transaction recorded. The order balance is refreshing.");
      router.refresh();
    } catch {
      setError("We could not record this transaction. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={pending} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Order finance</p>
        <h3 className="mt-1 text-lg font-bold text-navy-950">Record a verified transaction</h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Record funds only after confirming the transaction in the bank or mobile-money provider account. A customer-submitted reference alone is not verified payment.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Outstanding balance</p><p className="mt-1 text-xl font-bold tabular-nums text-navy-950">{currency} {outstanding.toLocaleString()}</p></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Verified refundable amount</p><p className="mt-1 text-xl font-bold tabular-nums text-navy-950">{currency} {refundable.toLocaleString()}</p></div>
      </div>

      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}
      {success ? <div role="status" aria-live="polite"><Alert variant="success">{success}</Alert></div> : null}
      {confirmTransaction ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4" role="group" aria-label="Confirm financial transaction">
          <h4 className="text-sm font-bold text-amber-950">Confirm {transactionType === "payment" ? "payment received" : "refund processed"}</h4>
          <p className="mt-1 text-sm leading-5 text-amber-900">Record {Number(amount).toLocaleString()} {currency} through {provider}. Only continue after checking the provider account and confirming the reference is correct.</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirmTransaction(false)}>Review details</Button>
            <Button type="button" disabled={pending} isLoading={pending} onClick={confirmTransactionSubmission}>Confirm and record</Button>
          </div>
        </div>
      ) : null}

      <section className="cc-form-section grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm font-semibold text-slate-700">
          Transaction type
          <select
            id="order-transaction-type"
            disabled={pending || confirmTransaction}
            value={transactionType}
            onChange={(event) => { setTransactionType(event.target.value as "payment" | "refund"); setVerified(false); setSuccess(null); setError(null); }}
            className="cc-form-control mt-1"
          >
            <option value="payment">Payment received</option>
            <option value="refund">Refund processed</option>
          </select>
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Payment provider
          <select id="order-transaction-provider" disabled={pending || confirmTransaction} required value={providerChoice}
            onChange={(event) => { setProviderChoice(event.target.value); setError(null); }}
            className="cc-form-control mt-1">
            {providerOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            <option value="Other">Other provider</option>
          </select>
        </label>
        {providerChoice === "Other" ? (
          <label className="block text-xs font-semibold text-slate-700">
            Specify provider
            <input id="order-transaction-provider-other" disabled={pending || confirmTransaction} required maxLength={80}
              value={otherProvider} onChange={(event) => setOtherProvider(event.target.value)}
              placeholder="Enter provider name" className="cc-form-control mt-1" />
          </label>
        ) : null}
        <label className="block text-xs font-semibold text-slate-700">
          Amount ({currency})
          <input
            id="order-transaction-amount"
            disabled={pending || confirmTransaction}
            required
            type="number"
            min="0.01"
            max={limit}
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-describedby="order-transaction-amount-limit"
            className="cc-form-control mt-1"
          />
          <span id="order-transaction-amount-limit" className="mt-1 block font-normal text-slate-500">
            Maximum: {limit.toLocaleString()} {currency}
          </span>
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Provider transaction reference
          <input
            id="order-transaction-reference"
            disabled={pending || confirmTransaction}
            maxLength={120}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="Optional"
            className="cc-form-control mt-1"
          />
        </label>
      </section>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <input
          id="order-transaction-verified"
          disabled={pending || confirmTransaction}
          type="checkbox"
          checked={verified}
          onChange={(event) => setVerified(event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-amber-400 text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed"
        />
        <span>
          I have checked the provider account and confirmed this {transactionType === "payment" ? "payment was received" : "refund was processed"}.
        </span>
      </label>

      <div className="cc-form-submit-bar flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500" aria-live="polite">
          {transactionType === "payment"
            ? "The order balance updates after the payment is recorded."
            : "Refunds reduce the verified amount received."}
        </p>
        <Button type="submit" size="sm" isLoading={pending} disabled={limit <= 0 || !provider.trim() || !verified || confirmTransaction}>
          {transactionType === "payment" ? "Record payment" : "Record refund"}
        </Button>
      </div>
    </form>
  );
}
