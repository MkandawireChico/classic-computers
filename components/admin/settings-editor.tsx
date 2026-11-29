"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { updateSettingAction } from "@/app/admin/settings/actions";
import type { SiteSettingRow } from "@/lib/services/admin/settings";

function useSettingForm<T extends Record<string, unknown>>(key: string, initial: T) {
  const router = useRouter();
  const [values, setValues] = useState<T>(initial);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function save() {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateSettingAction(key, values);
      if (!result.success) setError(result.error);
      else {
        setSaved(true);
        router.refresh();
      }
    });
  }

  return { values, setValues, isPending, error, saved, save };
}

export function SettingsEditor({ settings }: { settings: SiteSettingRow[] }) {
  const businessInfo = settings.find((s) => s.key === "business_info");
  const hours = settings.find((s) => s.key === "hours");
  const paymentMethods = settings.find((s) => s.key === "payment_methods");
  const siteStatistics = settings.find((s) => s.key === "site_statistics");
  const repairSettings = settings.find((s) => s.key === "repair_settings");
  const documentEmailTemplates = settings.find((s) => s.key === "document_email_templates");

  return (
    <div className="space-y-6">
      {businessInfo ? <BusinessInfoForm initial={businessInfo.value as any} /> : null}
      {hours ? <HoursForm initial={hours.value as any} /> : null}
      {paymentMethods ? <PaymentMethodsForm initial={paymentMethods.value as any} /> : null}
      {siteStatistics ? <StatisticsForm initial={siteStatistics.value as any} /> : null}
      {repairSettings ? <RepairSettingsForm initial={repairSettings.value as any} /> : null}
      {documentEmailTemplates ? <DocumentEmailTemplatesForm initial={documentEmailTemplates.value as any} /> : null}
    </div>
  );
}

function BusinessInfoForm({ initial }: { initial: Record<string, string | null> }) {
  const form = useSettingForm("business_info", initial);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Business information</CardTitle>
      </CardHeader>
      {form.error ? <Alert variant="danger">{form.error}</Alert> : null}
      {form.saved ? <Alert variant="success">Saved.</Alert> : null}
      <div className="grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
        {(["name", "address", "phone", "whatsapp", "email"] as const).map((field) => (
          <div key={field} className="space-y-1 sm:col-span-2">
            <label htmlFor={`business-${field}`} className="text-xs font-semibold capitalize text-navy-800">{field}</label>
            <input
              id={`business-${field}`}
              disabled={form.isPending}
              value={form.values[field] ?? ""}
              onChange={(e) => form.setValues((v) => ({ ...v, [field]: e.target.value }))}
              className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
            />
          </div>
        ))}
      </div>
      <Button size="sm" className="mt-3" onClick={form.save} isLoading={form.isPending}>
        Save
      </Button>
    </Card>
  );
}

function HoursForm({ initial }: { initial: { enabled: boolean; schedule: string | null } }) {
  const form = useSettingForm("hours", initial);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Opening hours</CardTitle>
      </CardHeader>
      {form.error ? <Alert variant="danger">{form.error}</Alert> : null}
      {form.saved ? <Alert variant="success">Saved.</Alert> : null}
      <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          disabled={form.isPending}
          checked={form.values.enabled}
          onChange={(e) => form.setValues((v) => ({ ...v, enabled: e.target.checked }))}
          className="h-4 w-4 rounded border-surface-border text-brand-700 focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        />
        Show hours publicly
      </label>
      <input
        disabled={form.isPending}
        value={form.values.schedule ?? ""}
        onChange={(e) => form.setValues((v) => ({ ...v, schedule: e.target.value }))}
        placeholder="e.g. Mon-Sat 8:00-18:00, closed Sunday"
        className="min-h-11 w-full max-w-md rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
      />
      <Button size="sm" className="mt-3 block" onClick={form.save} isLoading={form.isPending}>
        Save
      </Button>
    </Card>
  );
}

function PaymentMethodsForm({ initial }: { initial: Record<string, boolean> }) {
  const form = useSettingForm("payment_methods", {
    pay_at_shop: Boolean(initial.pay_at_shop),
    bank_transfer: Boolean(initial.bank_transfer),
    mobile_money: Boolean(initial.mobile_money),
  });
  const methods = ["pay_at_shop", "bank_transfer", "mobile_money"] as const;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment methods</CardTitle>
      </CardHeader>
      {form.error ? <Alert variant="danger">{form.error}</Alert> : null}
      {form.saved ? <Alert variant="success">Saved.</Alert> : null}
      <p className="mb-2 text-xs text-slate-500">
        Only enabled methods appear as options at checkout — no payment credentials are stored
        here.
      </p>
      <div className="space-y-1">
        {methods.map((m) => (
          <label key={m} className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              disabled={form.isPending}
              checked={Boolean(form.values[m])}
              onChange={(e) => form.setValues((v) => ({ ...v, [m]: e.target.checked }))}
              className="h-4 w-4 rounded border-surface-border text-brand-700 focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
            />
            {m.replace(/_/g, " ")}
          </label>
        ))}
      </div>
      <Button size="sm" className="mt-3" onClick={form.save} isLoading={form.isPending}>
        Save
      </Button>
    </Card>
  );
}

function StatisticsForm({ initial }: { initial: { enabled: boolean; products: number | null; years: number | null; happy_clients: number | null } }) {
  const form = useSettingForm("site_statistics", initial);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Homepage statistics</CardTitle>
      </CardHeader>
      {form.error ? <Alert variant="danger">{form.error}</Alert> : null}
      {form.saved ? <Alert variant="success">Saved.</Alert> : null}
      <p className="mb-2 text-xs text-slate-500">
        Disabled by default — these are never shown until you enable them AND fill in real,
        verified numbers.
      </p>
      <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={form.values.enabled}
          onChange={(e) => form.setValues((v) => ({ ...v, enabled: e.target.checked }))}
          className="h-4 w-4 rounded border-surface-border text-brand-500"
        />
        Show statistics on homepage
      </label>
      <div className="grid max-w-md grid-cols-3 gap-2">
        {(["products", "years", "happy_clients"] as const).map((field) => (
          <div key={field} className="space-y-1">
            <label htmlFor={`stat-${field}`} className="text-xs font-medium capitalize text-slate-700">{field.replace("_", " ")}</label>
            <input
              id={`stat-${field}`}
              disabled={form.isPending}
              min="0"
              type="number"
              value={form.values[field] ?? ""}
              onChange={(e) => form.setValues((v) => ({ ...v, [field]: e.target.value ? Number(e.target.value) : null }))}
              className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        ))}
      </div>
      <Button size="sm" className="mt-3" onClick={form.save} isLoading={form.isPending}>
        Save
      </Button>
    </Card>
  );
}


function RepairSettingsForm({ initial }: { initial: Record<string, unknown> }) {
  const initialRate = Number(initial.internal_labour_rate_mwk_per_hour);
  const form = useSettingForm("repair_settings", {
    internal_labour_rate_mwk_per_hour: Number.isFinite(initialRate) && initialRate > 0 ? initialRate : "",
  });
  const rate = form.values.internal_labour_rate_mwk_per_hour;
  const valid = rate === "" || (typeof rate === "number" && Number.isFinite(rate) && rate >= 0 && rate <= 1000000);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Repair settings</CardTitle>
      </CardHeader>
      {form.error ? <Alert variant="danger">{form.error}</Alert> : null}
      {form.saved ? <Alert variant="success">Saved.</Alert> : null}
      <p className="mb-3 max-w-2xl text-sm text-slate-600">
        Set the internal labour cost per technician hour in MWK. This rate is used for repair cost estimates only. Leave the field blank until management confirms a rate. No default wage is assumed.
      </p>
      <div className="max-w-sm space-y-1">
        <label htmlFor="repair-labour-rate" className="text-xs font-medium text-slate-700">Internal labour cost per hour (MWK)</label>
        <input
          id="repair-labour-rate"
          disabled={form.isPending}
          type="number"
          min="0"
          max="1000000"
          step="0.01"
          value={rate}
          onChange={(e) => form.setValues((v) => ({ ...v, internal_labour_rate_mwk_per_hour: e.target.value === "" ? "" : Number(e.target.value) }))}
          placeholder="Enter approved hourly cost"
          className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
        <p className="text-xs text-slate-500">Use the company’s internal cost per hour, not the customer billing rate.</p>
      </div>
      <Button size="sm" className="mt-3" onClick={form.save} isLoading={form.isPending} disabled={!valid}>
        Save repair settings
      </Button>
    </Card>
  );
}


function DocumentEmailTemplatesForm({ initial }: { initial: Record<string, string> }) {
  const form = useSettingForm("document_email_templates", {
    quotation_subject: initial.quotation_subject ?? "Quotation {document_number} from Classic Computers",
    quotation_body: initial.quotation_body ?? "Your quotation {document_number} is attached as a PDF. Please review the document and contact our team if you need clarification.",
    invoice_subject: initial.invoice_subject ?? "Invoice {document_number} from Classic Computers",
    invoice_body: initial.invoice_body ?? "Your invoice {document_number} is attached as a PDF. Please review the document and contact our team if you need clarification.",
    signature_name: initial.signature_name ?? "Classic Computers",
    signature_email: initial.signature_email ?? "info@classiccomputers.mw",
    signature_phone: initial.signature_phone ?? "+265 (0) 995837735 / 0 880287483",
  });
  const fields = [
    { key: "quotation_subject", label: "Quotation email subject", multiline: false },
    { key: "quotation_body", label: "Quotation email message", multiline: true },
    { key: "invoice_subject", label: "Invoice email subject", multiline: false },
    { key: "invoice_body", label: "Invoice email message", multiline: true },
    { key: "signature_name", label: "Signature name", multiline: false },
    { key: "signature_email", label: "Signature email", multiline: false },
    { key: "signature_phone", label: "Signature phone", multiline: false },
  ] as const;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quotation and invoice email templates</CardTitle>
      </CardHeader>
      {form.error ? <Alert variant="danger">{form.error}</Alert> : null}
      {form.saved ? <Alert variant="success">Email templates saved.</Alert> : null}
      <p className="mb-4 max-w-3xl text-sm text-slate-600">
        Set the subject, message and signature used when staff email a formal document. The PDF attachment contains the approved document totals, including VAT and PPDA.
        Use <code>{'{customer_name}'}</code>, <code>{'{document_number}'}</code> and <code>{'{document_type}'}</code> as message placeholders.
      </p>
      <div className="grid gap-4">
        {fields.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <label htmlFor={`document-email-${field.key}`} className="text-xs font-semibold text-navy-800">{field.label}</label>
            {field.multiline ? (
              <textarea
                id={`document-email-${field.key}`}
                rows={4}
                disabled={form.isPending}
                value={form.values[field.key]}
                onChange={(e) => form.setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                className="min-h-28 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60"
              />
            ) : (
              <input
                id={`document-email-${field.key}`}
                disabled={form.isPending}
                value={form.values[field.key]}
                onChange={(e) => form.setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60"
              />
            )}
          </div>
        ))}
      </div>
      <Button size="sm" className="mt-4" onClick={form.save} isLoading={form.isPending}>
        Save email templates
      </Button>
    </Card>
  );
}
