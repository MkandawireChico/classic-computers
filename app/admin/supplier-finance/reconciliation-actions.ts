"use server";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {createClient} from "@/lib/supabase/server";
import {requirePermission,AuthorizationError} from "@/lib/auth/permissions";

const createSchema=z.object({
 supplierId:z.string().uuid(),currencyCode:z.string().regex(/^[A-Z]{3}$/),
 periodStart:z.string().date(),periodEnd:z.string().date(),statementDate:z.string().date(),
 statementBalance:z.number().finite().min(-999999999999.99).max(999999999999.99),
 notes:z.string().trim().max(1000).optional().default(""),
}).superRefine((v,ctx)=>{if(v.periodEnd<v.periodStart)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Statement end date must not precede its start."});if(v.statementDate<v.periodEnd)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Statement date must be on or after the statement period."});});
export async function createSupplierReconciliationAction(input:unknown){
 try{
  await requirePermission("suppliers.finance.manage");
  const parsed=createSchema.safeParse(input);if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check the statement details."};
  const v=parsed.data;const db=createClient();
  const {data,error}=await db.rpc("create_supplier_reconciliation" as any,{p_supplier_id:v.supplierId,p_currency_code:v.currencyCode,p_period_start:v.periodStart,p_period_end:v.periodEnd,p_statement_date:v.statementDate,p_supplier_statement_balance:v.statementBalance,p_notes:v.notes||null} as any);
  if(error)throw error;revalidatePath("/admin/supplier-finance/reconciliations");
  return{success:true as const,id:data as string};
 }catch(error){if(error instanceof AuthorizationError)return{success:false as const,error:"You do not have permission to create supplier reconciliations."};console.error("createSupplierReconciliationAction failed:",error);return{success:false as const,error:"Could not create the reconciliation. Check the supplier statement details."};}
}

const lineSchema=z.object({
 reconciliationId:z.string().uuid(),reference:z.string().trim().min(1).max(120),
 documentType:z.enum(["invoice","payment","credit_note","debit_note","goods_received","purchase_order","other"]),
 transactionDate:z.string().date(),direction:z.enum(["charge","credit"]),
 amount:z.number().finite().positive().max(999999999999.99),
 matchedRecordType:z.enum(["supplier_invoice","supplier_payment","supplier_adjustment","stock_receipt","purchase_order"]).nullable().optional(),
 matchedRecordId:z.string().uuid().nullable().optional(),notes:z.string().trim().max(500).optional().default(""),
});
export async function addSupplierReconciliationLineAction(input:unknown){
 try{
  await requirePermission("suppliers.finance.manage");
  const parsed=lineSchema.safeParse(input);if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check the statement line."};
  const v=parsed.data;const db=createClient();
  const {data,error}=await db.rpc("add_supplier_reconciliation_line" as any,{p_reconciliation_id:v.reconciliationId,p_statement_reference:v.reference,p_document_type:v.documentType,p_transaction_date:v.transactionDate,p_direction:v.direction,p_amount:v.amount,p_matched_record_type:v.matchedRecordType??null,p_matched_record_id:v.matchedRecordId??null,p_notes:v.notes||null} as any);
  if(error){const m=String(error.message);if(m.includes("another supplier or currency"))return{success:false as const,error:"The selected document belongs to a different supplier or currency."};if(m.includes("direction"))return{success:false as const,error:"Choose the correct charge or credit direction for this document."};throw error;}
  revalidatePath("/admin/supplier-finance/reconciliations");
  return{success:true as const,id:data as string};
 }catch(error){if(error instanceof AuthorizationError)return{success:false as const,error:"You do not have permission to add reconciliation lines."};console.error("addSupplierReconciliationLineAction failed:",error);return{success:false as const,error:"Could not add the statement line. Check the matched document and amount."};}
}

export async function submitSupplierReconciliationAction(id:string){
 try{
  await requirePermission("suppliers.finance.manage");
  if(!z.string().uuid().safeParse(id).success)return{success:false as const,error:"Invalid reconciliation."};
  const db=createClient();const {error}=await db.rpc("submit_supplier_reconciliation" as any,{p_reconciliation_id:id} as any);
  if(error)throw error;revalidatePath("/admin/supplier-finance/reconciliations");
  return{success:true as const};
 }catch(error){if(error instanceof AuthorizationError)return{success:false as const,error:"You do not have permission to submit reconciliations."};console.error("submitSupplierReconciliationAction failed:",error);return{success:false as const,error:"Could not submit the reconciliation."};}
}

const decisionSchema=z.object({id:z.string().uuid(),approve:z.boolean(),reason:z.string().trim().max(1000).optional().default("")});
export async function decideSupplierReconciliationAction(input:unknown){
 try{
  await requirePermission("suppliers.finance.approve");
  const parsed=decisionSchema.safeParse(input);if(!parsed.success)return{success:false as const,error:"Check the reconciliation decision."};
  const v=parsed.data;if(!v.approve&&v.reason.length<3)return{success:false as const,error:"Provide a reason when rejecting a reconciliation."};
  const db=createClient();const {error}=await db.rpc("decide_supplier_reconciliation" as any,{p_reconciliation_id:v.id,p_approve:v.approve,p_reason:v.reason||null} as any);
  if(error){if(String(error.message).includes("different authorised approver"))return{success:false as const,error:"A different authorised approver must review this reconciliation."};throw error;}
  revalidatePath("/admin/supplier-finance/reconciliations");
  return{success:true as const};
 }catch(error){if(error instanceof AuthorizationError)return{success:false as const,error:"You do not have permission to approve supplier reconciliations."};console.error("decideSupplierReconciliationAction failed:",error);return{success:false as const,error:"Could not record the reconciliation decision."};}
}
