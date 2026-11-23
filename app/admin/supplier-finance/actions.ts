"use server";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {createClient} from "@/lib/supabase/server";
import {requirePermission,AuthorizationError} from "@/lib/auth/permissions";

const invoiceSchema=z.object({
 supplierId:z.string().uuid(),supplierInvoiceReference:z.string().trim().min(1).max(120),
 receiptIds:z.array(z.string().uuid()).min(1).max(100),
 invoiceDate:z.string().date(),dueDate:z.string().date().optional().nullable(),
 totalAmount:z.number().finite().positive().max(999999999999.99),
 notes:z.string().trim().max(1000).optional().default(""),
}).superRefine((v,ctx)=>{if(new Set(v.receiptIds).size!==v.receiptIds.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:"A goods-received note must only be selected once."});if(v.dueDate&&v.dueDate<v.invoiceDate)ctx.addIssue({code:z.ZodIssueCode.custom,message:"The due date cannot be before the invoice date.",path:["dueDate"]});});

export async function registerSupplierInvoiceAction(input:unknown){
 try{
  await requirePermission("suppliers.finance.manage");
  const parsed=invoiceSchema.safeParse(input);
  if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check the supplier invoice details."};
  const v=parsed.data;const supabase=createClient();
  const {data,error}=await supabase.rpc("register_supplier_invoice" as any,{
   p_supplier_id:v.supplierId,p_supplier_invoice_reference:v.supplierInvoiceReference,
   p_receipt_ids:v.receiptIds,p_invoice_date:v.invoiceDate,p_due_date:v.dueDate||null,
   p_total_amount:v.totalAmount,p_notes:v.notes||null,
  } as any);
  if(error){
   const message=String(error.message??"");
   if(message.includes("already matched"))return{success:false as const,error:"One or more goods-received notes are already matched to another invoice."};
   if(message.includes("must equal"))return{success:false as const,error:"The invoice total must match the total value of the selected goods-received notes."};
   if(message.includes("already exists")||message.includes("supplier_invoices_reference_ci_uidx"))return{success:false as const,error:"This supplier invoice reference has already been registered."};
   if(message.includes("do not belong"))return{success:false as const,error:"Select goods-received notes from the chosen supplier only."};
   if(message.includes("currency"))return{success:false as const,error:"All selected goods-received notes must use the same currency."};
   throw error;
  }
  revalidatePath("/admin/supplier-finance");revalidatePath("/admin/inventory/receipts");
  return{success:true as const,id:data as string};
 }catch(error){
  if(error instanceof AuthorizationError)return{success:false as const,error:"You do not have permission to register supplier invoices."};
  console.error("registerSupplierInvoiceAction failed:",error);
  return{success:false as const,error:"Could not register the supplier invoice. Check the receipt matches and try again."};
 }
}

const paymentSchema=z.object({
 invoiceId:z.string().uuid(),amount:z.number().finite().positive().max(999999999999.99),
 paymentMethod:z.enum(["bank_transfer","cash","cheque","mobile_money","other"]),
 provider:z.string().trim().min(2).max(80),providerReference:z.string().trim().min(2).max(120),
 providerChecked:z.boolean(),notes:z.string().trim().max(500).optional().default(""),
});
export async function recordSupplierInvoicePaymentAction(input:unknown){
 try{
  await requirePermission("suppliers.finance.manage");
  const parsed=paymentSchema.safeParse(input);
  if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check the payment details."};
  const v=parsed.data;const supabase=createClient();
  const {data,error}=await supabase.rpc("record_supplier_invoice_payment" as any,{
   p_supplier_invoice_id:v.invoiceId,p_amount:v.amount,p_payment_method:v.paymentMethod,
   p_provider:v.provider,p_provider_reference:v.providerReference,
   p_provider_checked:v.providerChecked,p_notes:v.notes||null,
  } as any);
  if(error){
   if(String(error.message).includes("outstanding"))return{success:false as const,error:"The payment exceeds the remaining invoice balance."};
   if(String(error.message).includes("duplicate key"))return{success:false as const,error:"This provider reference has already been recorded."};
   throw error;
  }
  revalidatePath("/admin/supplier-finance");
  return{success:true as const,id:data as string};
 }catch(error){
  if(error instanceof AuthorizationError)return{success:false as const,error:"You do not have permission to record supplier payments."};
  console.error("recordSupplierInvoicePaymentAction failed:",error);
  return{success:false as const,error:"Could not record the supplier payment. Check the reference and balance."};
 }
}
