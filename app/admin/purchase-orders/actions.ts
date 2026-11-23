"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission,AuthorizationError } from "@/lib/auth/permissions";

const lineSchema=z.object({inventoryId:z.string().uuid(),quantity:z.number().int().positive().max(2147483647),unitCost:z.number().finite().min(0).max(999999999999.99)});
const createSchema=z.object({supplierId:z.string().uuid(),currencyCode:z.string().regex(/^[A-Z]{3}$/),expectedDeliveryDate:z.string().optional().nullable(),notes:z.string().trim().max(1000).optional().default(""),lines:z.array(lineSchema).min(1).max(100)}).superRefine((v,ctx)=>{if(new Set(v.lines.map(l=>l.inventoryId)).size!==v.lines.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Each inventory item must appear once."});});
function authMessage(error:unknown){return error instanceof AuthorizationError?"You do not have permission to perform this procurement action.":null;}
export async function createPurchaseOrderAction(input:unknown){
 try{
  await requirePermission("procurement.orders.manage");
  const parsed=createSchema.safeParse(input);if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check the order details."};
  const v=parsed.data;const supabase=createClient();
  const {data,error}=await supabase.rpc("create_purchase_order" as any,{p_supplier_id:v.supplierId,p_lines:v.lines.map(l=>({inventory_id:l.inventoryId,quantity:l.quantity,unit_cost:l.unitCost})),p_currency_code:v.currencyCode,p_expected_delivery_date:v.expectedDeliveryDate||null,p_notes:v.notes||null} as any);
  if(error)throw error;
  revalidatePath("/admin/purchase-orders");return{success:true as const,id:data as string};
 }catch(e){const a=authMessage(e);if(a)return{success:false as const,error:a};console.error("createPurchaseOrderAction:",e);return{success:false as const,error:"Could not create purchase order. Check the supplier and item details."};}
}
async function runOrderAction(permission:string,fn:string,id:string){
 try{
  await requirePermission(permission);
  const parsed=z.string().uuid().safeParse(id);if(!parsed.success)return{success:false as const,error:"Invalid purchase order."};
  const supabase=createClient();const {error}=await supabase.rpc(fn as any,{p_order_id:parsed.data} as any);if(error)throw error;
  revalidatePath("/admin/purchase-orders");revalidatePath(`/admin/purchase-orders/${id}`);
  return{success:true as const};
 }catch(e){const a=authMessage(e);if(a)return{success:false as const,error:a};console.error(fn+" failed:",e);return{success:false as const,error:e instanceof Error?e.message:"The purchase order action failed."};}
}
export async function submitPurchaseOrderAction(id:string){return runOrderAction("procurement.orders.manage","submit_purchase_order",id);}
export async function approvePurchaseOrderAction(id:string){return runOrderAction("procurement.orders.approve","approve_purchase_order",id);}

const receiveSchema=z.object({id:z.string().uuid(),supplierInvoiceReference:z.string().trim().max(120).optional().default(""),notes:z.string().trim().max(1000).optional().default(""),lines:z.array(z.object({inventoryId:z.string().uuid(),quantity:z.number().int().positive()})).min(1).max(100)}).superRefine((v,ctx)=>{if(new Set(v.lines.map(l=>l.inventoryId)).size!==v.lines.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Each inventory item must appear once per delivery."});});
export async function receivePurchaseOrderAction(input:unknown){
 try{
  await requirePermission("inventory.write");
  const parsed=receiveSchema.safeParse(input);if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check received quantities."};
  const v=parsed.data;const supabase=createClient();
  const {data,error}=await supabase.rpc("receive_purchase_order" as any,{p_order_id:v.id,p_lines:v.lines.map(l=>({inventory_id:l.inventoryId,quantity:l.quantity})),p_supplier_invoice_reference:v.supplierInvoiceReference||null,p_notes:v.notes||null} as any);
  if(error)throw error;
  revalidatePath("/admin/purchase-orders");revalidatePath(`/admin/purchase-orders/${v.id}`);revalidatePath("/admin/inventory");revalidatePath("/admin/inventory/receipts");
  return{success:true as const,receiptId:data as string};
 }catch(e){const a=authMessage(e);if(a)return{success:false as const,error:a};console.error("receivePurchaseOrderAction:",e);return{success:false as const,error:"Could not record the delivery. Check the outstanding quantities and permissions."};}
}
