import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getProcurementBudgetWorkspace() {
 const supabase=createClient();
 const [budgetsResult,ordersResult]=await Promise.all([
  (supabase.from("procurement_budgets" as any) as any)
   .select("id,budget_year,currency_code,annual_limit,revision,status,created_by,last_changed_by,submitted_by,submitted_at,approved_by,approved_at,decision_reason,created_at,procurement_budget_revisions(id,revision,annual_limit,status,changed_by,change_reason,created_at),procurement_budget_events(id,event_type,actor_id,reason,event_data,created_at)")
   .order("budget_year",{ascending:false}).order("currency_code",{ascending:true}),
  (supabase.from("purchase_orders" as any) as any)
   .select("id,currency_code,status,approved_at,purchase_order_items(line_total,quantity_received,unit_cost)")
   .in("status",["approved","partially_received","received"])
   .not("approved_at","is",null),
 ]);
 const failure=budgetsResult.error??ordersResult.error;
 if(failure){console.error("getProcurementBudgetWorkspace:",failure.message);throw new Error("Could not load procurement budgets.");}
 const orders=ordersResult.data??[];
 const budgets=(budgetsResult.data??[]).map((b:any)=>{
   const matching=orders.filter((o:any)=>{
   const approvedYear=Number(new Intl.DateTimeFormat("en",{timeZone:"Africa/Blantyre",year:"numeric"}).format(new Date(o.approved_at)));
   return o.currency_code===b.currency_code&&approvedYear===b.budget_year;
  });
  const committed=matching.reduce((sum:number,o:any)=>sum+(o.purchase_order_items??[]).reduce((n:number,l:any)=>n+Number(l.line_total??0),0),0);
  const received=matching.reduce((sum:number,o:any)=>sum+(o.purchase_order_items??[]).reduce((n:number,l:any)=>n+Number(l.quantity_received??0)*Number(l.unit_cost??0),0),0);
  return {
   id:b.id,year:b.budget_year,currency:b.currency_code,limit:Number(b.annual_limit),revision:b.revision,status:b.status,
   committed,received,available:Number(b.annual_limit)-committed,utilization:Number(b.annual_limit)>0?committed/Number(b.annual_limit)*100:0,
   createdAt:b.created_at,submittedAt:b.submitted_at,approvedAt:b.approved_at,decisionReason:b.decision_reason,
   revisions:(b.procurement_budget_revisions??[]).sort((a:any,c:any)=>c.revision-a.revision),
   events:(b.procurement_budget_events??[]).sort((a:any,c:any)=>new Date(c.created_at).getTime()-new Date(a.created_at).getTime()),
  };
 });
 return {budgets};
}
