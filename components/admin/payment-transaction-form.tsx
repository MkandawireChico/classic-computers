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
  const [provider, setProvider] = useState(paymentMethod.replace(/_/g, " "));
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [verified, setVerified] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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

    const actionLabel = transactionType === "payment" ? "payment received" : "refund processed";
    const confirmed = window.confirm(
      `Confirm this ${actionLabel}: ${numericAmount.toLocaleString()} ${currency} through ${provider}? Only continue after checking the provider account.`,
    );
    if (!confirmed) return;

    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await recordPaymentTransactionAction({
        orderId,
        transactionType,
        provider,
        amount: numericAmount,
        currency,
        providerReference: reference,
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
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h3 className="text-sm font-bold text-slate-950">Record verified transaction</h3>
        <p className="mt-1 text-xs leading-5 text-slate-600">
          Record funds only after confirming the transaction in the bank or mobile-money account.
        </p>
      </div>

      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}
      {success ? <div role="status" aria-live="polite"><Alert variant="success">{success}</Alert></div> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-slate-700">
          Transaction type
          <select
            id="order-transaction-type"
            disabled={pending}
            value={transactionType}
            onChange={(event) => { setTransactionType(event.target.value as "payment" | "refund"); setVerified(false); setSuccess(null); setError(null); }}
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60"
          >
            <option value="payment">Payment received</option>
            <option value="refund">Refund processed</option>
          </select>
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Provider
          <input
            id="order-transaction-provider"
            disabled={pending}
            required
            maxLength={80}
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
            placeholder="e.g. Standard Bank, TNM Mpamba"
            className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm font-medium text-navy-950 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Amount ({currency})
          <input
            id="order-transaction-amount"
            disabled={pending}
            required
            type="number"
            min="0.01"
            max={limit}
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-describedby="order-transaction-amount-limit"
            className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm font-medium text-navy-950 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
          <span id="order-transaction-amount-limit" className="mt-1 block font-normal text-slate-500">
            Maximum: {limit.toLocaleString()} {currency}
          </span>
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Provider transaction reference
          <input
            id="order-transaction-reference"
            disabled={pending}
            maxLength={120}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="Optional"
            className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm font-medium text-navy-950 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </label>
      </div>

      <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
        <input
          id="order-transaction-verified"
          disabled={pending}
          type="checkbox"
          checked={verified}
          onChange={(event) => setVerified(event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-amber-400 text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed"
        />
        <span>
          I have checked the provider account and confirmed this {transactionType === "payment" ? "payment was received" : "refund was processed"}.
        </span>
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500" aria-live="polite">
          {transactionType === "payment"
            ? "The order balance updates after the payment is recorded."
            : "Refunds reduce the verified amount received."}
        </p>
        <Button type="submit" size="sm" isLoading={pending} disabled={limit <= 0 || !provider.trim() || !verified}>
          {transactionType === "payment" ? "Record payment" : "Record refund"}
        </Button>
      </div>
    </form>
  );
}
