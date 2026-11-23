-- Supplier contracts, compliance evidence, approval and suspension controls.
create sequence public.supplier_contract_number_seq;

create table public.supplier_contracts(
 id uuid primary key default gen_random_uuid(),
 contract_number text not null unique,
 supplier_id uuid not null references public.suppliers(id) on delete restrict,
 title text not null check(length(btrim(title)) between 3 and 180),
 contract_type text not null check(contract_type in ('supply_agreement','service_agreement','framework_agreement','maintenance','rental','other')),
 status text not null default 'draft' check(status in ('draft','submitted','active','rejected','terminated')),
 effective_date date not null,
 expiry_date date not null,
 renewal_notice_days integer not null default 30 check(renewal_notice_days between 0 and 365),
 currency_code char(3) not null default 'MWK' check(currency_code ~ '^[A-Z]{3}$'),
 contract_value numeric(14,2) check(contract_value is null or contract_value>=0),
 summary text check(summary is null or length(summary)<=2000),
 created_by uuid not null references auth.users(id) on delete restrict,
 submitted_by uuid references auth.users(id) on delete restrict,
 submitted_at timestamptz,
 approved_by uuid references auth.users(id) on delete restrict,
 approved_at timestamptz,
 decision_reason text check(decision_reason is null or length(decision_reason)<=1000),
 terminated_by uuid references auth.users(id) on delete restrict,
 terminated_at timestamptz,
 termination_reason text check(termination_reason is null or length(termination_reason)<=1000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(expiry_date>=effective_date),
 check((status not in ('active','rejected') or (submitted_at is not null and approved_at is not null)))
);
create index supplier_contracts_supplier_expiry_idx on public.supplier_contracts(supplier_id,expiry_date,status);
create index supplier_contracts_status_expiry_idx on public.supplier_contracts(status,expiry_date);
create trigger supplier_contracts_updated_at before update on public.supplier_contracts
 for each row execute function public.set_updated_at();

create table public.supplier_contract_events(
 id uuid primary key default gen_random_uuid(),
 contract_id uuid not null references public.supplier_contracts(id) on delete restrict,
 event_type text not null check(event_type in ('created','submitted','approved','rejected','terminated')),
 actor_id uuid not null references auth.users(id) on delete restrict,
 reason text,
 event_data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index supplier_contract_events_contract_idx on public.supplier_contract_events(contract_id,created_at,id);
alter table public.supplier_contract_events enable row level security;
create policy "contract readers can read contract events" on public.supplier_contract_events for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.contracts.read'));
create trigger supplier_contract_events_append_only before update or delete on public.supplier_contract_events
 for each row execute function public.reject_supplier_finance_mutation();

create table public.supplier_compliance_records(
 id uuid primary key default gen_random_uuid(),
 supplier_id uuid not null references public.suppliers(id) on delete restrict,
 requirement_code text not null check(requirement_code in ('business_registration','tax_clearance','taxpayer_identification','bank_confirmation','insurance','operating_licence','health_and_safety','other')),
 requirement_name text not null check(length(btrim(requirement_name)) between 3 and 160),
 is_required boolean not null default true,
 status text not null default 'pending' check(status in ('pending','submitted','verified','rejected','waived')),
 reference_number text,
 issued_at date,
 expires_at date,
 document_id uuid references public.supplier_documents(id) on delete restrict,
 submitted_by uuid references auth.users(id) on delete restrict,
 submitted_at timestamptz,
 reviewed_by uuid references auth.users(id) on delete restrict,
 reviewed_at timestamptz,
 review_reason text check(review_reason is null or length(review_reason)<=1000),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(supplier_id,requirement_code),
 check(expires_at is null or issued_at is null or expires_at>=issued_at),
 check(status not in ('verified','waived') or reviewed_at is not null)
);
create index supplier_compliance_supplier_status_idx on public.supplier_compliance_records(supplier_id,status,expires_at);
create trigger supplier_compliance_records_updated_at before update on public.supplier_compliance_records
 for each row execute function public.set_updated_at();

create table public.supplier_compliance_events(
 id uuid primary key default gen_random_uuid(),
 compliance_record_id uuid not null references public.supplier_compliance_records(id) on delete restrict,
 supplier_id uuid not null references public.suppliers(id) on delete restrict,
 event_type text not null check(event_type in ('requirement_created','evidence_submitted','verified','rejected','waived','reopened')),
 actor_id uuid not null references auth.users(id) on delete restrict,
 reason text,
 event_data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index supplier_compliance_events_supplier_idx on public.supplier_compliance_events(supplier_id,created_at desc);
alter table public.supplier_compliance_events enable row level security;
create policy "compliance readers can read compliance events" on public.supplier_compliance_events for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.compliance.read'));
create trigger supplier_compliance_events_append_only before update or delete on public.supplier_compliance_events
 for each row execute function public.reject_supplier_finance_mutation();

create policy "compliance readers can read suppliers" on public.suppliers for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.compliance.read'));
create policy "compliance readers can read supplier documents" on public.supplier_documents for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.compliance.read') or public.has_permission(auth.uid(),'suppliers.compliance.manage'));
create policy "compliance readers can download supplier evidence" on storage.objects for select to authenticated
 using(bucket_id='supplier-documents' and (public.has_permission(auth.uid(),'suppliers.compliance.read') or public.has_permission(auth.uid(),'suppliers.compliance.manage')));

create table public.supplier_compliance_profiles(
 supplier_id uuid primary key references public.suppliers(id) on delete restrict,
 status text not null default 'pending' check(status in ('pending','approved','suspended')),
 decision_reason text,
 reviewed_by uuid references auth.users(id) on delete restrict,
 reviewed_at timestamptz,
 updated_at timestamptz not null default now()
);
insert into public.supplier_compliance_profiles(supplier_id,status,decision_reason)
select id,'approved','Existing supplier grandfathered at compliance workflow launch.' from public.suppliers
on conflict(supplier_id) do nothing;

alter table public.supplier_contracts enable row level security;
alter table public.supplier_compliance_records enable row level security;
alter table public.supplier_compliance_profiles enable row level security;
create policy "contract readers can read supplier contracts" on public.supplier_contracts for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.contracts.read'));
create policy "document readers can read supplier contracts" on public.supplier_contracts for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.documents.read') or public.has_permission(auth.uid(),'suppliers.documents.manage'));
create policy "compliance readers can read supplier compliance records" on public.supplier_compliance_records for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.compliance.read'));
create policy "compliance readers can read supplier compliance profiles" on public.supplier_compliance_profiles for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.compliance.read'));
grant select on public.supplier_contracts,public.supplier_contract_events,public.supplier_compliance_records,public.supplier_compliance_events,public.supplier_compliance_profiles to authenticated;

create view public.supplier_contract_register with (security_invoker=true) as
select c.*,case when c.status='active' and c.expiry_date<current_date then 'expired'
 when c.status='active' and c.expiry_date<=current_date+c.renewal_notice_days then 'renewal_due'
 else c.status end as effective_status,
 (c.expiry_date-current_date) as days_until_expiry
from public.supplier_contracts c;
grant select on public.supplier_contract_register to authenticated;

create view public.supplier_compliance_register with (security_invoker=true) as
select r.*,
 case when r.status='verified' and r.expires_at is not null and r.expires_at<current_date then 'expired'
 else r.status end as effective_status
from public.supplier_compliance_records r;
grant select on public.supplier_compliance_register to authenticated;

create or replace function public.create_supplier_contract(
 p_supplier_id uuid,p_title text,p_contract_type text,p_effective_date date,p_expiry_date date,
 p_renewal_notice_days integer default 30,p_currency_code text default 'MWK',
 p_contract_value numeric default null,p_summary text default null
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid();v_id uuid;v_number text;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.contracts.manage') then raise exception 'Missing permission: suppliers.contracts.manage' using errcode='42501'; end if;
 if not exists(select 1 from public.suppliers where id=p_supplier_id) then raise exception 'Supplier not found' using errcode='P0002'; end if;
 if p_title is null or length(btrim(p_title)) not between 3 and 180 or p_contract_type not in ('supply_agreement','service_agreement','framework_agreement','maintenance','rental','other') then raise exception 'Invalid supplier contract details' using errcode='22023'; end if;
 if p_effective_date is null or p_expiry_date is null or p_expiry_date<p_effective_date then raise exception 'Contract expiry must be on or after its effective date' using errcode='22023'; end if;
 if p_renewal_notice_days not between 0 and 365 or p_currency_code !~ '^[A-Z]{3}$' or (p_contract_value is not null and p_contract_value<0) then raise exception 'Invalid renewal, currency or contract value' using errcode='22023'; end if;
 if p_summary is not null and length(p_summary)>2000 then raise exception 'Contract summary is too long' using errcode='22023'; end if;
 v_number:='SC-'||to_char(now() at time zone 'Africa/Blantyre','YYYY')||'-'||lpad(nextval('public.supplier_contract_number_seq')::text,6,'0');
 insert into public.supplier_contracts(contract_number,supplier_id,title,contract_type,effective_date,expiry_date,renewal_notice_days,currency_code,contract_value,summary,created_by)
 values(v_number,p_supplier_id,btrim(p_title),p_contract_type,p_effective_date,p_expiry_date,p_renewal_notice_days,p_currency_code,p_contract_value,nullif(btrim(p_summary),''),v_user)
 returning id into v_id;
 insert into public.supplier_contract_events(contract_id,event_type,actor_id,event_data) values(v_id,'created',v_user,jsonb_build_object('contract_number',v_number));
 perform public.log_audit_event('procurement.supplier_contract_created','supplier_contract',v_id,jsonb_build_object('contract_number',v_number,'supplier_id',p_supplier_id));
 return v_id;
end;
$function$;

create or replace function public.submit_supplier_contract(p_contract_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_contract public.supplier_contracts%rowtype;v_user uuid:=auth.uid();
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.contracts.manage') then raise exception 'Missing permission: suppliers.contracts.manage' using errcode='42501'; end if;
 select * into v_contract from public.supplier_contracts where id=p_contract_id for update;
 if not found or v_contract.status<>'draft' then raise exception 'Only draft supplier contracts can be submitted' using errcode='55000'; end if;
 if not exists(select 1 from public.supplier_documents where record_type='supplier_contract' and record_id=p_contract_id and document_type='contract') then
  raise exception 'Attach the signed contract document before submission' using errcode='55000';
 end if;
 update public.supplier_contracts set status='submitted',submitted_by=v_user,submitted_at=now() where id=p_contract_id;
 insert into public.supplier_contract_events(contract_id,event_type,actor_id) values(p_contract_id,'submitted',v_user);
 perform public.log_audit_event('procurement.supplier_contract_submitted','supplier_contract',p_contract_id,'{}'::jsonb);
end;
$function$;

create or replace function public.decide_supplier_contract(p_contract_id uuid,p_approve boolean,p_reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_contract public.supplier_contracts%rowtype;v_user uuid:=auth.uid();v_event text;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.contracts.approve') then raise exception 'Missing permission: suppliers.contracts.approve' using errcode='42501'; end if;
 select * into v_contract from public.supplier_contracts where id=p_contract_id for update;
 if not found or v_contract.status<>'submitted' then raise exception 'Only submitted supplier contracts can be decided' using errcode='55000'; end if;
 if v_contract.created_by=v_user or v_contract.submitted_by=v_user then raise exception 'A contract creator cannot approve their own submission' using errcode='42501'; end if;
 if p_approve and (v_contract.expiry_date<current_date or not exists(select 1 from public.supplier_documents where record_type='supplier_contract' and record_id=p_contract_id and document_type='contract')) then
  raise exception 'A valid signed contract document is required before approval' using errcode='55000';
 end if;
 if not p_approve and nullif(btrim(p_reason),'') is null then raise exception 'A rejection reason is required' using errcode='22023'; end if;
 if p_reason is not null and length(p_reason)>1000 then raise exception 'Decision reason is too long' using errcode='22023'; end if;
 update public.supplier_contracts set status=case when p_approve then 'active' else 'rejected' end,approved_by=v_user,approved_at=now(),decision_reason=nullif(btrim(p_reason),'') where id=p_contract_id;
 v_event:=case when p_approve then 'approved' else 'rejected' end;
 insert into public.supplier_contract_events(contract_id,event_type,actor_id,reason) values(p_contract_id,v_event,v_user,nullif(btrim(p_reason),''));
 perform public.log_audit_event('procurement.supplier_contract_'||v_event,'supplier_contract',p_contract_id,jsonb_build_object('reason',p_reason));
end;
$function$;

create or replace function public.terminate_supplier_contract(p_contract_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_contract public.supplier_contracts%rowtype;v_user uuid:=auth.uid();
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.contracts.manage') then raise exception 'Missing permission: suppliers.contracts.manage' using errcode='42501'; end if;
 if p_reason is null or length(btrim(p_reason))<5 or length(p_reason)>1000 then raise exception 'Provide a clear contract termination reason' using errcode='22023'; end if;
 select * into v_contract from public.supplier_contracts where id=p_contract_id for update;
 if not found or v_contract.status<>'active' then raise exception 'Only active supplier contracts can be terminated' using errcode='55000'; end if;
 update public.supplier_contracts set status='terminated',terminated_by=v_user,terminated_at=now(),termination_reason=btrim(p_reason) where id=p_contract_id;
 insert into public.supplier_contract_events(contract_id,event_type,actor_id,reason) values(p_contract_id,'terminated',v_user,btrim(p_reason));
 perform public.log_audit_event('procurement.supplier_contract_terminated','supplier_contract',p_contract_id,jsonb_build_object('reason',p_reason));
end;
$function$;

create or replace function public.save_supplier_compliance_requirement(
 p_supplier_id uuid,p_requirement_code text,p_requirement_name text,p_is_required boolean default true,
 p_reference_number text default null,p_issued_at date default null,p_expires_at date default null,p_document_id uuid default null
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid();v_id uuid;v_document_supplier uuid;v_event text;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.compliance.manage') then raise exception 'Missing permission: suppliers.compliance.manage' using errcode='42501'; end if;
 if p_requirement_code not in ('business_registration','tax_clearance','taxpayer_identification','bank_confirmation','insurance','operating_licence','health_and_safety','other') then raise exception 'Unsupported compliance requirement' using errcode='22023'; end if;
 if p_requirement_name is null or length(btrim(p_requirement_name)) not between 3 and 160 then raise exception 'Enter a valid compliance requirement name' using errcode='22023'; end if;
 if p_requirement_code in ('business_registration','tax_clearance') and p_is_required is distinct from true then
  raise exception 'Business registration and tax clearance are mandatory requirements' using errcode='22023';
 end if;
 if p_document_id is null then raise exception 'Attach supporting evidence before submitting compliance information' using errcode='22023'; end if;
 if p_requirement_code in ('tax_clearance','insurance','operating_licence') and p_expires_at is null then
  raise exception 'An expiry date is required for this compliance document' using errcode='22023';
 end if;
 if p_expires_at is not null and p_issued_at is not null and p_expires_at<p_issued_at then raise exception 'Expiry date cannot precede issue date' using errcode='22023'; end if;
 if p_reference_number is not null and length(p_reference_number)>120 then raise exception 'Compliance reference is too long' using errcode='22023'; end if;
 if not exists(select 1 from public.suppliers where id=p_supplier_id) then raise exception 'Supplier not found' using errcode='P0002'; end if;
 if p_document_id is not null then
  select supplier_id into v_document_supplier from public.supplier_documents where id=p_document_id and record_type='supplier';
  if v_document_supplier is null or v_document_supplier<>p_supplier_id then raise exception 'Compliance evidence must be a supplier document for this supplier' using errcode='22023'; end if;
 end if;
 insert into public.supplier_compliance_records(supplier_id,requirement_code,requirement_name,is_required,status,reference_number,issued_at,expires_at,document_id,created_by,submitted_by,submitted_at)
 values(p_supplier_id,p_requirement_code,btrim(p_requirement_name),coalesce(p_is_required,true),'submitted',nullif(btrim(p_reference_number),''),p_issued_at,p_expires_at,p_document_id,v_user,v_user,now())
 on conflict(supplier_id,requirement_code) do update set requirement_name=excluded.requirement_name,is_required=excluded.is_required,status='submitted',reference_number=excluded.reference_number,issued_at=excluded.issued_at,expires_at=excluded.expires_at,document_id=excluded.document_id,submitted_by=v_user,submitted_at=now(),reviewed_by=null,reviewed_at=null,review_reason=null
 returning id into v_id;
 insert into public.supplier_compliance_events(compliance_record_id,supplier_id,event_type,actor_id,event_data)
 values(v_id,p_supplier_id,'evidence_submitted',v_user,jsonb_build_object('requirement_code',p_requirement_code,'document_id',p_document_id));
 perform public.log_audit_event('procurement.supplier_compliance_submitted','supplier_compliance_record',v_id,jsonb_build_object('supplier_id',p_supplier_id,'requirement_code',p_requirement_code));
 return v_id;
end;
$function$;

create or replace function public.decide_supplier_compliance(p_record_id uuid,p_decision text,p_reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_record public.supplier_compliance_records%rowtype;v_user uuid:=auth.uid();
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.compliance.approve') then raise exception 'Missing permission: suppliers.compliance.approve' using errcode='42501'; end if;
 if p_decision not in ('verified','rejected','waived') then raise exception 'Invalid compliance decision' using errcode='22023'; end if;
 select * into v_record from public.supplier_compliance_records where id=p_record_id for update;
 if not found or v_record.status not in ('submitted','rejected') then raise exception 'Only submitted or rejected compliance records can be reviewed' using errcode='55000'; end if;
 if v_record.submitted_by=v_user then raise exception 'A compliance submitter cannot review their own evidence' using errcode='42501'; end if;
 if p_decision='rejected' and nullif(btrim(p_reason),'') is null then raise exception 'A rejection reason is required' using errcode='22023'; end if;
 if p_decision='verified' and v_record.document_id is null then raise exception 'Attach supporting evidence before verification' using errcode='22023'; end if;
 if p_decision='waived' and (v_record.is_required or nullif(btrim(p_reason),'') is null) then raise exception 'Only optional requirements can be waived with a reason' using errcode='22023'; end if;
 update public.supplier_compliance_records set status=p_decision,reviewed_by=v_user,reviewed_at=now(),review_reason=nullif(btrim(p_reason),'') where id=p_record_id;
 insert into public.supplier_compliance_events(compliance_record_id,supplier_id,event_type,actor_id,reason)
 values(p_record_id,v_record.supplier_id,p_decision,v_user,nullif(btrim(p_reason),''));
 perform public.log_audit_event('procurement.supplier_compliance_'||p_decision,'supplier_compliance_record',p_record_id,jsonb_build_object('supplier_id',v_record.supplier_id,'reason',p_reason));
end;
$function$;

create or replace function public.decide_supplier_compliance_profile(p_supplier_id uuid,p_decision text,p_reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid();v_missing integer;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.compliance.approve') then raise exception 'Missing permission: suppliers.compliance.approve' using errcode='42501'; end if;
 if p_decision not in ('approved','suspended') then raise exception 'Invalid supplier compliance status' using errcode='22023'; end if;
 if p_reason is null or length(btrim(p_reason))<5 or length(p_reason)>1000 then raise exception 'Provide a reason for the supplier compliance decision' using errcode='22023'; end if;
 perform 1 from public.suppliers where id=p_supplier_id for update;
 if not found then raise exception 'Supplier not found' using errcode='P0002'; end if;
 if exists(select 1 from public.suppliers s where s.id=p_supplier_id and s.created_by=v_user)
  or exists(select 1 from public.supplier_compliance_records r where r.supplier_id=p_supplier_id and r.is_required and r.submitted_by=v_user) then
  raise exception 'A supplier creator or compliance evidence submitter cannot decide the supplier profile' using errcode='42501';
 end if;
 if p_decision='approved' then
  select count(*) into v_missing from public.supplier_compliance_records
  where supplier_id=p_supplier_id and is_required and (status<>'verified' or (expires_at is not null and expires_at<current_date));
  if v_missing=0 and not exists(select 1 from public.supplier_compliance_records where supplier_id=p_supplier_id and is_required) then
   raise exception 'Create required compliance checks before approving this supplier' using errcode='55000';
  end if;
  if v_missing>0 then raise exception 'Required compliance evidence is missing, rejected or expired' using errcode='55000'; end if;
 end if;
 insert into public.supplier_compliance_profiles(supplier_id,status,decision_reason,reviewed_by,reviewed_at,updated_at)
 values(p_supplier_id,p_decision,btrim(p_reason),v_user,now(),now())
 on conflict(supplier_id) do update set status=excluded.status,decision_reason=excluded.decision_reason,reviewed_by=excluded.reviewed_by,reviewed_at=excluded.reviewed_at,updated_at=now();
 perform public.log_audit_event('procurement.supplier_compliance_profile_'||p_decision,'supplier',p_supplier_id,jsonb_build_object('reason',p_reason));
end;
$function$;

create or replace function public.enforce_supplier_compliance_eligibility()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_supplier_id uuid;v_status text;
begin
 if tg_table_name='purchase_orders' and tg_op='UPDATE'
  and new.status not in ('submitted','approved','partially_received','received') then
  return new;
 end if;
 v_supplier_id:=new.supplier_id;
 select status into v_status from public.supplier_compliance_profiles where supplier_id=v_supplier_id;
 if v_status is distinct from 'approved' then raise exception 'Supplier is not approved for procurement. Complete compliance review first.' using errcode='55000'; end if;
 return new;
end;
$function$;
create or replace function public.initialize_supplier_compliance()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
 insert into public.supplier_compliance_profiles(supplier_id,status,decision_reason)
 values(new.id,'pending','Awaiting supplier compliance review.')
 on conflict(supplier_id) do nothing;
 insert into public.supplier_compliance_records(supplier_id,requirement_code,requirement_name,is_required,status,created_by)
 values
 (new.id,'business_registration','Business registration certificate',true,'pending',new.created_by),
 (new.id,'tax_clearance','Tax clearance certificate',true,'pending',new.created_by)
 on conflict(supplier_id,requirement_code) do nothing;
 return new;
end;
$function$;
create trigger suppliers_initialize_compliance after insert on public.suppliers
 for each row execute function public.initialize_supplier_compliance();

create trigger purchase_orders_supplier_compliance_guard before insert or update of status on public.purchase_orders
 for each row execute function public.enforce_supplier_compliance_eligibility();
create trigger stock_receipts_supplier_compliance_guard before insert on public.stock_receipts
 for each row execute function public.enforce_supplier_compliance_eligibility();

insert into public.permissions(key,description) values
 ('suppliers.contracts.read','View supplier contracts and renewal schedules.'),
 ('suppliers.contracts.manage','Create, submit and terminate supplier contracts.'),
 ('suppliers.contracts.approve','Approve or reject submitted supplier contracts.'),
 ('suppliers.compliance.read','View supplier compliance evidence and status.'),
 ('suppliers.compliance.manage','Maintain supplier compliance requirements and submit evidence.'),
 ('suppliers.compliance.approve','Review compliance evidence and approve or suspend suppliers.')
on conflict(key) do nothing;
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p
where r.name='admin' and p.key in ('suppliers.contracts.read','suppliers.contracts.manage','suppliers.contracts.approve','suppliers.compliance.read','suppliers.compliance.manage','suppliers.compliance.approve')
on conflict do nothing;

revoke all on function public.create_supplier_contract(uuid,text,text,date,date,integer,text,numeric,text) from public,anon;
revoke all on function public.submit_supplier_contract(uuid) from public,anon;
revoke all on function public.decide_supplier_contract(uuid,boolean,text) from public,anon;
revoke all on function public.terminate_supplier_contract(uuid,text) from public,anon;
revoke all on function public.save_supplier_compliance_requirement(uuid,text,text,boolean,text,date,date,uuid) from public,anon;
revoke all on function public.decide_supplier_compliance(uuid,text,text) from public,anon;
revoke all on function public.decide_supplier_compliance_profile(uuid,text,text) from public,anon;
grant execute on function public.create_supplier_contract(uuid,text,text,date,date,integer,text,numeric,text) to authenticated;
grant execute on function public.submit_supplier_contract(uuid) to authenticated;
grant execute on function public.decide_supplier_contract(uuid,boolean,text) to authenticated;
grant execute on function public.terminate_supplier_contract(uuid,text) to authenticated;
grant execute on function public.save_supplier_compliance_requirement(uuid,text,text,boolean,text,date,date,uuid) to authenticated;
grant execute on function public.decide_supplier_compliance(uuid,text,text) to authenticated;
grant execute on function public.decide_supplier_compliance_profile(uuid,text,text) to authenticated;
