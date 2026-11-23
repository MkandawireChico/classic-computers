"use server";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {createClient} from "@/lib/supabase/server";
import {requirePermission,AuthorizationError} from "@/lib/auth/permissions";

const createSchema=z.object({year:z.number().int().min(2020).max(2100),currency:z.string().regex(/^[A-Z]{3}$/),limit:z.number().finite().positive().max(99999999999999.99),reason:z.string().trim().max(1000).optional().default("")});
function authMessage(e:unknown){return e instanceof AuthorizationError?"You do not have permission to perform this budget action.":null;}
async function invoke(permission:string,fn:string,args:Record<string,unknown>){
 try{
  await requirePermission(permission);
  const supabase=createClient();
  const {error}=await supabase.rpc(fn as any,args as any);
  if(error)throw error;
  revalidatePath("/admin/procurement-budgets");
  revalidatePath("/admin/purchase-orders");
  return {success:true as const};
 }catch(e){
  const message=authMessage(e);if(message)return{success:false as const,error:message};
  console.error(fn+" failed:",e);
  return {success:false as const,error:e instanceof Error?e.message:"The budget action failed."};
 }
}
export async function createProcurementBudgetAction(input:unknown){
 try{
  await requirePermission("procurement.budgets.manage");
  const parsed=createSchema.safeParse(input);
  if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check the budget details."};
  const v=parsed.data;const supabase=createClient();
  const {data,error}=await supabase.rpc("create_procurement_budget" as any,{p_budget_year:v.year,p_currency_code:v.currency,p_annual_limit:v.limit,p_reason:v.reason||null} as any);
  if(error)throw error;
  revalidatePath("/admin/procurement-budgets");
  return{success:true as const,id:data as string};
 }catch(e){const message=authMessage(e);if(message)return{success:false as const,error:message};console.error("createProcurementBudgetAction:",e);return{success:false as const,error:e instanceof Error?e.message:"Could not create this budget."};}
}
export async function reviseProcurementBudgetAction(id:string,limit:number,reason:string){
 const parsed=z.object({id:z.string().uuid(),limit:z.number().finite().positive().max(99999999999999.99),reason:z.string().trim().min(5).max(1000)}).safeParse({id,limit,reason});
 if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check the revision details."};
 return invoke("procurement.budgets.manage","revise_procurement_budget",{p_budget_id:parsed.data.id,p_annual_limit:parsed.data.limit,p_reason:parsed.data.reason});
}
export async function submitProcurementBudgetAction(id:string){
 const parsed=z.string().uuid().safeParse(id);if(!parsed.success)return{success:false as const,error:"Invalid budget."};
 return invoke("procurement.budgets.manage","submit_procurement_budget",{p_budget_id:parsed.data});
}
export async function decideProcurementBudgetAction(id:string,approve:boolean,reason:string){
 const parsed=z.object({id:z.string().uuid(),approve:z.boolean(),reason:z.string().trim().max(1000)}).safeParse({id,approve,reason});
 if(!parsed.success)return{success:false as const,error:"Invalid budget decision."};
 return invoke("procurement.budgets.approve","decide_procurement_budget",{p_budget_id:parsed.data.id,p_approve:parsed.data.approve,p_reason:parsed.data.reason||null});
}

export async function saveMonthlyProcurementAllocationsAction(id:string,allocations:{month_number:number;allocation:number}[]){
 const parsed=z.object({id:z.string().uuid(),allocations:z.array(z.object({month_number:z.number().int().min(1).max(12),allocation:z.number().finite().min(0).max(99999999999999.99)})).length(12)}).safeParse({id,allocations});
 if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Enter twelve valid monthly allocations."};
 return invoke("procurement.budgets.manage","set_procurement_budget_monthly_allocations",{p_budget_id:parsed.data.id,p_allocations:parsed.data.allocations});
}
