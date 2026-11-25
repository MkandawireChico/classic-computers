import "server-only";
import { createClient } from "@/lib/supabase/server";

export type ProcurementAlert = {
  id: string;
  category: "budget" | "delivery" | "approval" | "contract" | "compliance";
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
  date: string | null;
  href: string;
};

function dateKey(value: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Blantyre", year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
}
function daysFromToday(value: string, today: string) {
  const parts = value.slice(0, 10).split("-").map(Number);
  const todayParts = today.split("-").map(Number);
  if (parts.length !== 3 || todayParts.length !== 3 || [...parts, ...todayParts].some((part) => !Number.isFinite(part))) return 0;
  const [y, m, d] = parts as [number, number, number];
  const [ty, tm, td] = todayParts as [number, number, number];
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
}
function money(value: number, currency: string) {
  return currency + " " + value.toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function readAll(query: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: { message: string } | null }>, label: string) {
  const rows: any[] = [];
  const size = 500;
  for (let from = 0; ; from += size) {
    const { data, error } = await query(from, from + size - 1);
    if (error) {
      console.error("getProcurementAlerts " + label + ":", error.message);
      throw new Error("Could not load procurement alerts. Refresh and try again.");
    }
    rows.push(...(data ?? []));
    if (!data || data.length < size) break;
  }
  return rows;
}

export async function getProcurementAlerts(permissions: Set<string>) {
  const db = createClient();
  const today = dateKey(new Date());
  const [budgets, orders, contracts, compliance] = await Promise.all([
    permissions.has("procurement.budgets.read")
      ? (db.from("procurement_budgets" as any) as any).select("id,budget_year,currency_code,annual_limit,status,procurement_budget_monthly_allocations(month_number,allocation)").in("status", ["approved", "submitted"])
      : Promise.resolve({ data: [], error: null }),
    permissions.has("procurement.orders.read")
      ? readAll((from, to) => (db.from("purchase_orders" as any) as any).select("id,order_number,supplier_name_snapshot,status,currency_code,expected_delivery_date,approved_at,purchase_order_items(line_total)").in("status", ["approved", "partially_received", "received"]).order("approved_at", { ascending: true }).order("id", { ascending: true }).range(from, to), "purchase orders")
      : Promise.resolve([]),
    permissions.has("suppliers.contracts.read")
      ? readAll((from, to) => (db.from("supplier_contract_register" as any) as any).select("id,supplier_id,title,contract_number,status,effective_status,expiry_date,renewal_notice_days,currency_code,contract_value").not("expiry_date", "is", null).order("expiry_date").order("id").range(from, to), "supplier contracts")
      : Promise.resolve([]),
    permissions.has("suppliers.compliance.read")
      ? readAll((from, to) => (db.from("supplier_compliance_register" as any) as any).select("id,supplier_id,requirement_name,is_required,status,effective_status,expires_at").not("expires_at", "is", null).order("expires_at").order("id").range(from, to), "supplier compliance")
      : Promise.resolve([]),
  ]);
  if (budgets.error) {
    console.error("getProcurementAlerts budgets:", budgets.error.message);
    throw new Error("Could not load procurement alerts. Refresh and try again.");
  }
  const alerts: ProcurementAlert[] = [];
  const now = new Date();
  const year = Number(new Intl.DateTimeFormat("en", { timeZone: "Africa/Blantyre", year: "numeric" }).format(now));
  const month = Number(new Intl.DateTimeFormat("en", { timeZone: "Africa/Blantyre", month: "numeric" }).format(now));

  for (const budget of budgets.data ?? []) {
    if (budget.status === "submitted") {
      alerts.push({ id: "budget-approval-" + budget.id, category: "approval", severity: "info", title: "Procurement budget awaiting approval", detail: year === budget.budget_year ? "Current-year " + budget.currency_code + " budget is awaiting an independent decision." : budget.budget_year + " " + budget.currency_code + " budget is awaiting an independent decision.", date: null, href: "/admin/procurement-budgets" });
    }
    if (budget.status !== "approved" || Number(budget.budget_year) !== year || !permissions.has("procurement.orders.read")) continue;
    const allocation = (budget.procurement_budget_monthly_allocations ?? []).find((row: any) => Number(row.month_number) === month);
    const limit = Number(allocation?.allocation ?? 0);
    if (limit <= 0) continue;
    const approvedOrders = orders.filter((order: any) => {
      if (!order.approved_at || order.currency_code !== budget.currency_code) return false;
      const orderYear = Number(new Intl.DateTimeFormat("en", { timeZone: "Africa/Blantyre", year: "numeric" }).format(new Date(order.approved_at)));
      const orderMonth = Number(new Intl.DateTimeFormat("en", { timeZone: "Africa/Blantyre", month: "numeric" }).format(new Date(order.approved_at)));
      return orderYear === year && orderMonth === month;
    });
    const committed = approvedOrders.reduce((sum: number, order: any) => sum + (order.purchase_order_items ?? []).reduce((lineSum: number, line: any) => lineSum + Number(line.line_total ?? 0), 0), 0);
    const utilization = committed / limit * 100;
    const level = utilization >= 100 ? 100 : utilization >= 90 ? 90 : utilization >= 75 ? 75 : 0;
    if (level) alerts.push({
      id: "budget-" + budget.id + "-" + month,
      category: "budget",
      severity: level >= 100 ? "critical" : level >= 90 ? "warning" : "info",
      title: "Monthly procurement allocation at " + Math.floor(utilization) + "%",
      detail: year + " " + budget.currency_code + " allocation: " + money(committed, budget.currency_code) + " committed of " + money(limit, budget.currency_code) + ". Threshold: " + level + "%.",
      date: null,
      href: "/admin/procurement-budgets",
    });
  }

  for (const order of orders) {
    if (order.status === "received" || !order.expected_delivery_date) continue;
    const days = daysFromToday(order.expected_delivery_date, today);
    if (days < 0) alerts.push({ id: "delivery-overdue-" + order.id, category: "delivery", severity: "critical", title: "Supplier delivery overdue", detail: order.order_number + " · " + order.supplier_name_snapshot + " · " + Math.abs(days) + " day(s) overdue.", date: order.expected_delivery_date, href: "/admin/purchase-orders/" + order.id });
    else if (days <= 7) alerts.push({ id: "delivery-due-" + order.id, category: "delivery", severity: days <= 2 ? "warning" : "info", title: days === 0 ? "Supplier delivery due today" : "Supplier delivery due in " + days + " day(s)", detail: order.order_number + " · " + order.supplier_name_snapshot + " · " + order.currency_code + " order.", date: order.expected_delivery_date, href: "/admin/purchase-orders/" + order.id });
  }

  for (const contract of contracts) {
    if (contract.status !== "active" || !contract.expiry_date) continue;
    const days = daysFromToday(contract.expiry_date, today);
    const notice = Math.max(1, Number(contract.renewal_notice_days ?? 30));
    if (days < 0 || days <= notice) alerts.push({ id: "contract-" + contract.id, category: "contract", severity: days < 0 ? "critical" : days <= 7 ? "warning" : "info", title: days < 0 ? "Supplier contract expired" : "Supplier contract renewal window", detail: (contract.contract_number || contract.title || "Supplier contract") + " · " + Math.abs(days) + " day(s) " + (days < 0 ? "past expiry" : "until expiry") + ".", date: contract.expiry_date, href: "/admin/supplier-lifecycle" });
  }

  for (const record of compliance) {
    if (record.status !== "verified" || !record.expires_at) continue;
    const days = daysFromToday(record.expires_at, today);
    if (days < 0 || days <= 30) alerts.push({ id: "compliance-" + record.id, category: "compliance", severity: days < 0 ? "critical" : days <= 7 ? "warning" : "info", title: days < 0 ? "Supplier compliance evidence expired" : "Supplier compliance evidence expiring", detail: record.requirement_name + (record.is_required ? " · Mandatory evidence" : " · Optional evidence") + " · " + Math.abs(days) + " day(s) " + (days < 0 ? "past expiry" : "until expiry") + ".", date: record.expires_at, href: "/admin/supplier-lifecycle" });
  }

  const rank = { critical: 0, warning: 1, info: 2 };
  alerts.sort((a, b) => rank[a.severity] - rank[b.severity] || (a.date ?? "9999-12-31").localeCompare(b.date ?? "9999-12-31") || a.title.localeCompare(b.title));
  return { asOf: today, alerts, budgetThresholdsAvailable: permissions.has("procurement.budgets.read") && permissions.has("procurement.orders.read"), counts: { critical: alerts.filter(a => a.severity === "critical").length, warning: alerts.filter(a => a.severity === "warning").length, info: alerts.filter(a => a.severity === "info").length } };
}
