import "server-only";
import { createClient } from "@/lib/supabase/server";

type RawOrder = {
 id:string;supplier_id:string;order_number:string;supplier_name_snapshot:string;status:string;currency_code:string;
 expected_delivery_date:string|null;created_at:string;
 purchase_order_items:Array<{quantity_ordered:number;quantity_received:number;unit_cost:number;line_total:number}>;
 purchase_order_receipts:Array<{linked_at:string}>;
};

export async function getSupplierPerformanceAnalytics() {
 const supabase=createClient();
 const pageSize=1000;
 const data:RawOrder[]=[];
 for(let offset=0;;offset+=pageSize){
  const {data:page,error}=await (supabase.from("purchase_orders" as any) as any)
   .select("id,supplier_id,order_number,supplier_name_snapshot,status,currency_code,expected_delivery_date,created_at,purchase_order_items(quantity_ordered,quantity_received,unit_cost,line_total),purchase_order_receipts(linked_at)")
   .order("created_at",{ascending:false}).order("id",{ascending:false})
   .range(offset,offset+pageSize-1);
  if(error){console.error("getSupplierPerformanceAnalytics failed:",error.message);throw new Error("Could not load supplier performance. Refresh and try again.");}
  data.push(...(page??[]) as RawOrder[]);
  if(!page||page.length<pageSize)break;
 }
 const orders=(data??[]) as RawOrder[];
 const now=new Date();
 const todayBlantyre=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Blantyre",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
 const groups=new Map<string,any>();
 let totalOrders=0,eligibleOrders=0,completed=0,open=0,lateCompleted=0,overdueOpen=0,splitDeliveries=0;
 let totalCompletionDays=0,completionCount=0;
 for(const order of orders){
  if(order.status==="cancelled")continue;
  totalOrders++;
  const eligible=["approved","partially_received","received"].includes(order.status);
  if(eligible)eligibleOrders++;
  const key=order.supplier_id+"::"+order.currency_code;
  if(!groups.has(key))groups.set(key,{supplierId:order.supplier_id,supplier:order.supplier_name_snapshot,currency:order.currency_code,orders:0,eligibleOrders:0,completed:0,open:0,late:0,overdue:0,split:0,ordered:0,received:0,eligibleOrdered:0,eligibleReceived:0,spend:0,completionDays:0,completionCount:0,receipts:0});
  const g=groups.get(key);
  g.orders++;
  if(eligible)g.eligibleOrders++;
  const lines=order.purchase_order_items??[];
  const ordered=lines.reduce((s,l)=>s+Number(l.quantity_ordered),0);
  const received=lines.reduce((s,l)=>s+Number(l.quantity_received),0);
  const spend=lines.reduce((s,l)=>s+Number(l.line_total),0);
  g.ordered+=ordered;g.received+=received;g.spend+=spend;
  if(eligible){g.eligibleOrdered+=ordered;g.eligibleReceived+=received;}
  const receiptDates=(order.purchase_order_receipts??[]).map(r=>new Date(r.linked_at)).filter(d=>!Number.isNaN(d.getTime())).sort((a,b)=>a.getTime()-b.getTime());
  g.receipts+=receiptDates.length;
  const isComplete=order.status==="received";
  if(isComplete){
   completed++;g.completed++;
   const lastReceiptDate: Date | undefined = receiptDates[receiptDates.length - 1];
   if(lastReceiptDate){
    const days=Math.max(0,(lastReceiptDate.getTime()-new Date(order.created_at).getTime())/86400000);
    totalCompletionDays+=days;completionCount++;g.completionDays+=days;g.completionCount++;
    if(order.expected_delivery_date && new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Blantyre",year:"numeric",month:"2-digit",day:"2-digit"}).format(lastReceiptDate)>order.expected_delivery_date){lateCompleted++;g.late++;}
   }
  }else if(["approved","partially_received"].includes(order.status)){
   open++;g.open++;
   if(order.expected_delivery_date && order.expected_delivery_date<todayBlantyre){overdueOpen++;g.overdue++;}
  }
  if(receiptDates.length>1){splitDeliveries++;g.split++;}
 }
 const suppliers=Array.from(groups.values()).map(g=>({
  ...g,deliveryRate:g.eligibleOrders?g.completed/g.eligibleOrders*100:0,
  fillRate:g.eligibleOrdered?g.eligibleReceived/g.eligibleOrdered*100:0,
  averageDays:g.completionCount?g.completionDays/g.completionCount:null,
  lateRate:g.completed?g.late/g.completed*100:0,
  splitRate:g.eligibleOrders?g.split/g.eligibleOrders*100:0,
 })).sort((a,b)=>b.deliveryRate-a.deliveryRate||b.orders-a.orders||a.supplier.localeCompare(b.supplier));
 return {
  totals:{orders:totalOrders,eligibleOrders,completed,open,lateCompleted,overdueOpen,splitDeliveries,
   completionRate:eligibleOrders?completed/eligibleOrders*100:0,
   averageDays:completionCount?totalCompletionDays/completionCount:null},
  suppliers,
  generatedAt:now.toISOString(),
 };
}
