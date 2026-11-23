"use server";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {createClient} from "@/lib/supabase/server";
import {requirePermission,AuthorizationError} from "@/lib/auth/permissions";

const schema=z.object({
 supplierId:z.string().uuid(),recordType:z.enum(["supplier","purchase_order","stock_receipt","supplier_invoice","supplier_reconciliation","supplier_invoice_adjustment","supplier_invoice_payment","supplier_contract"]),
 recordId:z.string().uuid(),documentType:z.enum(["supplier_invoice","supplier_statement","purchase_order","delivery_note","goods_received_note","credit_note","debit_note","payment_proof","reconciliation_evidence","tax_document","business_registration","contract","correspondence","other"]),
 documentReference:z.string().trim().max(120).optional().default(""),originalFileName:z.string().trim().min(1).max(255),
 storagePath:z.string().min(40).max(220),mimeType:z.enum(["application/pdf","image/jpeg","image/png","image/webp","text/csv","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]),
 fileSizeBytes:z.number().int().positive().max(15728640),description:z.string().trim().max(1000).optional().default("")
});
export async function registerSupplierDocumentAction(input:unknown){
 try{
  await requirePermission("suppliers.documents.manage");
  const parsed=schema.safeParse(input);
  if(!parsed.success)return{success:false as const,error:parsed.error.issues[0]?.message??"Check the document details."};
  const v=parsed.data;const db=createClient();
  const {data,error}=await db.rpc("register_supplier_document" as any,{
   p_supplier_id:v.supplierId,p_record_type:v.recordType,p_record_id:v.recordId,p_document_type:v.documentType,
   p_document_reference:v.documentReference||null,p_original_file_name:v.originalFileName,p_storage_path:v.storagePath,
   p_mime_type:v.mimeType,p_file_size_bytes:v.fileSizeBytes,p_description:v.description||null
  } as any);
  if(error){console.error("registerSupplierDocumentAction:",error.message);return{success:false as const,error:error.message.includes("belongs to another supplier")?"The selected record belongs to another supplier.":error.message.includes("could not be verified")?"The uploaded file could not be verified. Upload again.":"Could not register the supplier document. Check the selected record and file."};}
  revalidatePath("/admin/supplier-documents");
  return{success:true as const,id:data as string};
 }catch(error){
  if(error instanceof AuthorizationError)return{success:false as const,error:"You do not have permission to upload supplier documents."};
  console.error("registerSupplierDocumentAction failed:",error);
  return{success:false as const,error:"Could not save the supplier document."};
 }
}
export async function getSupplierDocumentDownloadAction(documentId:string){
 try{
  await requirePermission("suppliers.documents.read");
  if(!z.string().uuid().safeParse(documentId).success)return{success:false as const,error:"Invalid document."};
  const db=createClient();
  const {data:doc,error}=await (db.from("supplier_documents" as any) as any).select("storage_path,original_file_name").eq("id",documentId).maybeSingle();
  if(error||!doc)return{success:false as const,error:"Document not found or access denied."};
  const {data,error:signError}=await db.storage.from("supplier-documents").createSignedUrl(doc.storage_path,300,{download:doc.original_file_name});
  if(signError||!data)return{success:false as const,error:"Could not create a secure download link."};
  return{success:true as const,url:data.signedUrl};
 }catch(error){
  if(error instanceof AuthorizationError)return{success:false as const,error:"You do not have permission to download supplier documents."};
  console.error("getSupplierDocumentDownloadAction failed:",error);
  return{success:false as const,error:"Could not prepare the document download."};
 }
}
