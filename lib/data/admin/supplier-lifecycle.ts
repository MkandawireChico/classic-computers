import "server-only";
import {createClient} from "@/lib/supabase/server";
import {getMyPermissions} from "@/lib/auth/permissions";

export async function getSupplierLifecycleWorkspace(){
 const permissions=await getMyPermissions();const db=createClient();
 const [suppliers,contracts,compliance,profiles,documents,contractEvents,complianceEvents]=await Promise.all([
  (db.from("suppliers" as any) as any).select("id,name,is_active").order("name"),
  permissions.has("suppliers.contracts.read")?((db.from("supplier_contract_register" as any) as any).select("id,contract_number,supplier_id,title,contract_type,status,effective_status,effective_date,expiry_date,renewal_notice_days,currency_code,contract_value,created_by,submitted_by,approved_by,decision_reason,termination_reason,created_at").order("expiry_date").limit(500)):Promise.resolve({data:[],error:null}),
  (db.from("supplier_compliance_register" as any) as any).select("id,supplier_id,requirement_code,requirement_name,is_required,status,effective_status,reference_number,issued_at,expires_at,document_id,submitted_by,reviewed_by,review_reason,created_at").order("supplier_id").order("requirement_name").limit(1000),
  (db.from("supplier_compliance_profiles" as any) as any).select("supplier_id,status,decision_reason,reviewed_by,reviewed_at"),
  permissions.has("suppliers.documents.read")||permissions.has("suppliers.compliance.read")?((db.from("supplier_documents" as any) as any).select("id,supplier_id,record_type,record_id,document_type,original_file_name,created_at").order("created_at",{ascending:false}).limit(1000)):Promise.resolve({data:[],error:null}),
  permissions.has("suppliers.contracts.read")?((db.from("supplier_contract_events" as any) as any).select("id,contract_id,event_type,actor_id,reason,created_at").order("created_at",{ascending:false}).limit(100)):Promise.resolve({data:[],error:null}),
  (db.from("supplier_compliance_events" as any) as any).select("id,supplier_id,compliance_record_id,event_type,actor_id,reason,created_at").order("created_at",{ascending:false}).limit(100)
 ]);
 for(const [name,result] of [["suppliers",suppliers],["contracts",contracts],["compliance",compliance],["profiles",profiles],["documents",documents],["contract events",contractEvents],["compliance events",complianceEvents]] as const){if(result.error){console.error("getSupplierLifecycleWorkspace "+name+":",result.error.message);throw new Error("Could not load supplier lifecycle "+name+".");}}
 const supplierNames=new Map((suppliers.data??[]).map((s:any)=>[s.id,s.name]));
 return {
  suppliers:suppliers.data??[],
  contracts:(contracts.data??[]).map((c:any)=>({...c,supplier_name:supplierNames.get(c.supplier_id)??"Supplier"})),
  compliance:(compliance.data??[]).map((c:any)=>({...c,supplier_name:supplierNames.get(c.supplier_id)??"Supplier"})),
  profiles:(profiles.data??[]).map((p:any)=>({...p,supplier_name:supplierNames.get(p.supplier_id)??"Supplier"})),
  documents:documents.data??[],
  contractEvents:contractEvents.data??[],
  complianceEvents:complianceEvents.data??[],
  permissions:Array.from(permissions)
 };
}
