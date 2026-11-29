"use client";
import {useMemo,useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {createPurchaseOrderAction} from "@/app/admin/purchase-orders/actions";
type Option={id:string;name:string};type Item={id:string;label:string;sku:string};
type Line={inventoryId:string;quantity:string;unitCost:string};
const field="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";
export function PurchaseOrderCreateForm({suppliers,inventory}:{suppliers:Option[];inventory:Item[]}){
 const router=useRouter();const [supplierId,setSupplierId]=useState("");const [currency,setCurrency]=useState("MWK");const [date,setDate]=useState("");const [notes,setNotes]=useState("");const [lines,setLines]=useState<Line[]>([{inventoryId:"",quantity:"1",unitCost:"0"}]);const [error,setError]=useState<string|null>(null);const [pending,start]=useTransition();
 const total=useMemo(()=>lines.reduce((s,l)=>s+(Number(l.quantity)||0)*(Number(l.unitCost)||0),0),[lines]);
 function submit(e:React.FormEvent){e.preventDefault();setError(null);const clean=lines.map(l=>({inventoryId:l.inventoryId,quantity:Number(l.quantity),unitCost:Number(l.unitCost)}));if(!supplierId||clean.some(l=>!l.inventoryId||!Number.isSafeInteger(l.quantity)||l.quantity<1||!Number.isFinite(l.unitCost)||l.unitCost<0)){setError("Select a supplier and enter valid product quantities and costs.");return;}if(new Set(clean.map(l=>l.inventoryId)).size!==clean.length){setError("Each inventory item must appear once.");return;}start(async()=>{const r=await createPurchaseOrderAction({supplierId,currencyCode:currency,expectedDeliveryDate:date||null,notes,lines:clean});if(!r.success){setError(r.error);return;}router.push("/admin/purchase-orders/"+r.id);router.refresh();});}
 return <form onSubmit={submit} className="space-y-6 rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-[0_20px_55px_-35px_rgba(9,20,38,0.3)] sm:p-7">
 {error?<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>:null}
 <div className="grid gap-4 sm:grid-cols-2">
 <label className="space-y-1"><span className="text-sm font-semibold">Supplier *</span><select required value={supplierId} onChange={e=>setSupplierId(e.target.value)} className={field}><option value="">Choose supplier</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <label className="space-y-1"><span className="text-sm font-semibold">Expected delivery</span><input type="date" value={date} onChange={e=>setDate(e.target.value)} className={field}/></label>
 <label className="space-y-1"><span className="text-sm font-semibold">Currency</span><input value={currency} onChange={e=>setCurrency(e.target.value.toUpperCase().replace(/[^A-Z]/g,"").slice(0,3))} minLength={3} maxLength={3} className={field}/></label>
 <label className="space-y-1"><span className="text-sm font-semibold">Notes</span><input value={notes} onChange={e=>setNotes(e.target.value)} maxLength={1000} className={field}/></label>
 </div>
 <div className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-bold text-navy-950">Order items</h2><button type="button" disabled={lines.length>=100} onClick={()=>setLines(v=>[...v,{inventoryId:"",quantity:"1",unitCost:"0"}])} className="min-h-10 rounded-lg border border-surface-border px-3 text-sm font-semibold">Add item +</button></div>
 {lines.map((l,i)=><div key={i} className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(100px,0.7fr)_minmax(140px,1fr)_auto] sm:items-end">
 <label className="space-y-1"><span className="text-xs font-semibold">Product / variant</span><select required value={l.inventoryId} onChange={e=>setLines(v=>v.map((x,j)=>j===i?{...x,inventoryId:e.target.value}:x))} className={field}><option value="">Select item</option>{inventory.map(x=><option key={x.id} value={x.id}>{x.label} {x.sku?"· "+x.sku:""}</option>)}</select></label>
 <label className="space-y-1"><span className="text-xs font-semibold">Quantity</span><input type="number" min="1" step="1" value={l.quantity} onChange={e=>setLines(v=>v.map((x,j)=>j===i?{...x,quantity:e.target.value}:x))} className={field}/></label>
 <label className="space-y-1"><span className="text-xs font-semibold">Unit cost</span><input type="number" min="0" step="0.01" value={l.unitCost} onChange={e=>setLines(v=>v.map((x,j)=>j===i?{...x,unitCost:e.target.value}:x))} className={field}/></label>
 <button type="button" disabled={lines.length===1} onClick={()=>setLines(v=>v.filter((_,j)=>j!==i))} className="min-h-11 rounded-lg border border-surface-border px-3 text-sm text-rose-700 disabled:opacity-40">Remove</button></div>)}
 </div>
 <div className="flex flex-col gap-3 border-t border-surface-border pt-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs uppercase text-slate-500">Estimated order total</p><p className="text-2xl font-bold tabular-nums">{currency} {total.toLocaleString("en-MW",{minimumFractionDigits:2,maximumFractionDigits:2})}</p></div><button disabled={pending||!suppliers.length||!inventory.length} className="min-h-12 rounded-xl bg-brand-700 px-6 text-sm font-bold text-white disabled:opacity-50">{pending?"Creating…":"Create draft order"}</button></div>
 </form>;
}
