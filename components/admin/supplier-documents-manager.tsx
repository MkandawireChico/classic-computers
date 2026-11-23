"use client";
import {useMemo,useRef,useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import {registerSupplierDocumentAction,getSupplierDocumentDownloadAction} from "@/app/admin/supplier-documents/actions";
import type {SupplierDocumentItem} from "@/lib/data/admin/supplier-documents";

type Supplier={id:string;name:string;is_active:boolean};
type RecordOption={id:string;supplier_id:string;record_type:string;label:string};
const inputClass="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-60";
const documentTypes=[
 ["supplier_invoice","Supplier invoice"],["supplier_statement","Supplier statement"],["purchase_order","Purchase order"],["delivery_note","Delivery note"],["goods_received_note","Goods-received note"],["credit_note","Credit note"],["debit_note","Debit note"],["payment_proof","Payment proof"],["reconciliation_evidence","Reconciliation evidence"],["tax_document","Tax document"],["business_registration","Business registration"],["contract","Signed contract"],["correspondence","Correspondence"],["other","Other"]
];
const recordTypes=[["supplier","Supplier"],["purchase_order","Purchase order"],["stock_receipt","Goods received note"],["supplier_invoice","Supplier invoice"],["supplier_reconciliation","Supplier reconciliation"],["supplier_invoice_adjustment","Credit / debit note"],["supplier_invoice_payment","Supplier payment"],["supplier_contract","Supplier contract"]];
const mimeExtensions:Record<string,string>={"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png","image/webp":"webp","text/csv":"csv","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"xlsx"};
function sizeLabel(bytes:number){return bytes>=1048576?(bytes/1048576).toFixed(1)+" MB":Math.max(1,Math.round(bytes/1024))+" KB";}
function dateLabel(value:string){return new Date(value).toLocaleString("en-MW",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Blantyre"});}
export function SupplierDocumentsManager({suppliers,records,documents,canManage}:{suppliers:Supplier[];records:RecordOption[];documents:SupplierDocumentItem[];canManage:boolean}){
 const router=useRouter();const fileRef=useRef<HTMLInputElement>(null);
 const [supplierId,setSupplierId]=useState("");const [recordType,setRecordType]=useState("supplier_invoice");const [recordId,setRecordId]=useState("");
 const [documentType,setDocumentType]=useState("supplier_invoice");const [reference,setReference]=useState("");const [description,setDescription]=useState("");
 const [error,setError]=useState<string|null>(null);const [notice,setNotice]=useState<string|null>(null);const [pending,startTransition]=useTransition();const [downloading,setDownloading]=useState<string|null>(null);
 const filteredRecords=useMemo(()=>records.filter(r=>r.supplier_id===supplierId&&r.record_type===recordType),[records,supplierId,recordType]);
 const filteredDocs=useMemo(()=>documents.filter(d=>!supplierId||d.supplier_id===supplierId),[documents,supplierId]);
 function upload(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setError(null);setNotice(null);
  const file=fileRef.current?.files?.[0];if(!supplierId){setError("Select a supplier.");return;}if(!recordId){setError("Select the record this document belongs to.");return;}if(!file){setError("Choose a document to upload.");return;}
  const extension=mimeExtensions[file.type];if(!extension){setError("Use PDF, JPEG, PNG, WebP, CSV or XLSX files.");return;}
  if(file.size<1||file.size>15*1024*1024){setError("Documents must be smaller than 15MB.");return;}
  if(!window.confirm("Upload and permanently attach this document to the selected supplier record?"))return;
  startTransition(async()=>{
   const storagePath=supplierId+"/"+crypto.randomUUID()+"."+extension;const db=createClient();
   const {error:uploadError}=await db.storage.from("supplier-documents").upload(storagePath,file,{contentType:file.type,cacheControl:"3600",upsert:false});
   if(uploadError){setError("Upload failed. Check the document format, size and your permissions.");return;}
   const result=await registerSupplierDocumentAction({supplierId,recordType,recordId,documentType,documentReference:reference,originalFileName:file.name,storagePath,mimeType:file.type,fileSizeBytes:file.size,description});
   if(!result.success){await db.storage.from("supplier-documents").remove([storagePath]);setError(result.error);return;}
   setNotice("Document uploaded and linked successfully.");setReference("");setDescription("");if(fileRef.current)fileRef.current.value="";router.refresh();
  });
 }
 function download(id:string){
  setError(null);setNotice(null);setDownloading(id);
  startTransition(async()=>{const result=await getSupplierDocumentDownloadAction(id);setDownloading(null);if(!result.success){setError(result.error);return;}window.location.assign(result.url);});
 }
 return <div className="space-y-5">
  {canManage?<section className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:p-6">
   <div><h2 className="text-base font-bold text-navy-950">Upload supplier document</h2><p className="mt-1 text-sm text-slate-500">Files stay private. Each upload is permanently linked to one supplier record.</p></div>
   <form onSubmit={upload} className="mt-5 grid gap-4 md:grid-cols-2">
    <label className="space-y-1.5 text-sm font-semibold text-slate-700">Supplier
     <select className={inputClass} value={supplierId} onChange={e=>{setSupplierId(e.target.value);setRecordId("");}} required><option value="">Choose supplier</option>{suppliers.filter(s=>s.is_active).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
    </label>
    <label className="space-y-1.5 text-sm font-semibold text-slate-700">Linked record type
     <select className={inputClass} value={recordType} onChange={e=>{setRecordType(e.target.value);setRecordId("");}}>{recordTypes.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
    </label>
    <label className="space-y-1.5 text-sm font-semibold text-slate-700 md:col-span-2">Linked record
     <select className={inputClass} value={recordId} onChange={e=>setRecordId(e.target.value)} required disabled={!supplierId}><option value="">Choose record</option>{filteredRecords.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select>
     {supplierId&&filteredRecords.length===0?<span className="block text-xs font-normal text-amber-700">No records of this type exist for the selected supplier.</span>:null}
    </label>
    <label className="space-y-1.5 text-sm font-semibold text-slate-700">Document category
     <select className={inputClass} value={documentType} onChange={e=>setDocumentType(e.target.value)}>{documentTypes.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
    </label>
    <label className="space-y-1.5 text-sm font-semibold text-slate-700">External document reference <span className="font-normal text-slate-400">Optional</span>
     <input className={inputClass} value={reference} onChange={e=>setReference(e.target.value)} maxLength={120} placeholder="Invoice / statement reference"/>
    </label>
    <label className="space-y-1.5 text-sm font-semibold text-slate-700 md:col-span-2">File
     <input ref={fileRef} className={inputClass+" file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-brand-700"} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xlsx,application/pdf,image/jpeg,image/png,image/webp,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required/>
     <span className="block text-xs font-normal text-slate-500">PDF, JPEG, PNG, WebP, CSV or XLSX. Maximum 15MB.</span>
    </label>
    <label className="space-y-1.5 text-sm font-semibold text-slate-700 md:col-span-2">Description <span className="font-normal text-slate-400">Optional</span>
     <textarea className={inputClass+" min-h-20"} value={description} onChange={e=>setDescription(e.target.value)} maxLength={1000} placeholder="Describe the document or explain why it is retained."/>
    </label>
    {error?<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 md:col-span-2">{error}</p>:null}
    {notice?<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 md:col-span-2">{notice}</p>:null}
    <div className="md:col-span-2"><button type="submit" disabled={pending||!supplierId||!recordId} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-5 text-sm font-bold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60">{pending?"Uploading…":"Upload and link document"}</button></div>
   </form>
  </section>:null}
  <section className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:p-6">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-navy-950">Supplier document register</h2><p className="mt-1 text-sm text-slate-500">Private files linked to supplier, procurement and finance records.</p></div>
    <select className={inputClass+" w-auto min-w-48"} value={supplierId} onChange={e=>setSupplierId(e.target.value)}><option value="">All suppliers</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
   </div>
   {error&&!canManage?<p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>:null}
   {filteredDocs.length===0?<p className="mt-4 rounded-xl bg-surface-muted p-5 text-sm text-slate-500">No supplier documents have been uploaded.</p>:
    <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-surface-muted text-xs uppercase text-slate-500"><tr><th className="p-3">Document</th><th className="p-3">Supplier</th><th className="p-3">Linked record</th><th className="p-3">Uploaded</th><th className="p-3">Size</th><th className="p-3"></th></tr></thead><tbody className="divide-y divide-surface-border">{filteredDocs.map(doc=><tr key={doc.id}><td className="p-3"><strong className="block max-w-64 truncate text-navy-950">{doc.original_file_name}</strong><span className="text-xs text-slate-500">{doc.document_type.replace(/_/g," ")}{doc.document_reference?" · "+doc.document_reference:""}</span>{doc.description?<span className="block max-w-64 truncate text-xs text-slate-500">{doc.description}</span>:null}</td><td className="p-3">{doc.supplier_name}</td><td className="p-3"><span className="capitalize">{doc.record_type.replace(/_/g," ")}</span><span className="block max-w-64 truncate text-xs text-slate-500">{records.find(r=>r.id===doc.record_id&&r.record_type===doc.record_type)?.label??doc.record_id.slice(0,8)+"…"}</span></td><td className="p-3 whitespace-nowrap text-xs text-slate-600">{dateLabel(doc.created_at)}</td><td className="p-3 whitespace-nowrap text-xs tabular-nums text-slate-600">{sizeLabel(doc.file_size_bytes)}</td><td className="p-3"><button type="button" onClick={()=>download(doc.id)} disabled={pending} className="min-h-9 rounded-lg border border-surface-border px-3 text-xs font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-50">{downloading===doc.id?"Preparing…":"Download"}</button></td></tr>)}</tbody></table></div>}
   <p className="mt-3 text-xs text-slate-500">Download links expire after five minutes. Linked evidence cannot be edited or deleted from the register.</p>
  </section>
 </div>;
}
