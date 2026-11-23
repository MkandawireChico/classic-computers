-- Annual procurement budgets with maker-checker approval and atomic PO commitment checks.
create table public.procurement_budgets (
 id uuid primary key default gen_random_uuid(),
 budget_year integer not null check(budget_year between 2020 and 2100),
 currency_code char(3) not null check(currency_code ~ '^[A-Z]{3}$'),
 annual_limit numeric(16,2) not null check(annual_limit > 0),
 revision integer not null default 1 check(revision > 0),
 status text not null default 'draft' check(status in ('draft','submitted','approved','rejected')),
 created_by uuid not null references auth.users(id) on delete restrict,
 last_changed_by uuid not null references auth.users(id) on delete restrict,
 submitted_by uuid references auth.users(id) on delete restrict,
 submitted_at timestamptz,
 approved_by uuid references auth.users(id) on delete restrict,
 approved_at timestamptz,
 decision_reason text check(decision_reason is null or length(decision_reason)<=1000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(budget_year,currency_code),
 check((status <> 'approved') or (approved_by is not null and approved_at is not null))
);
create index procurement_budgets_year_currency_idx on public.procurement_budgets(budget_year,currency_code,status);
create index purchase_orders_budget_commitment_idx on public.purchase_orders(currency_code,approved_at)
 where status in ('approved','partially_received','received');

create table public.procurement_budget_revisions (
 id uuid primary key default gen_random_uuid(),
 budget_id uuid not null references public.procurement_budgets(id) on delete restrict,
 revision integer not null,
 budget_year integer not null,
 currency_code char(3) not null,
 annual_limit numeric(16,2) not null,
 status text not null check(status in ('draft','submitted','approved','rejected')),
 changed_by uuid not null references auth.users(id) on delete restrict,
 change_reason text,
 created_at timestamptz not null default now(),
 unique(budget_id,revision)
);
create index procurement_budget_revisions_budget_idx on public.procurement_budget_revisions(budget_id,revision desc);

create table public.procurement_budget_events (
 id uuid primary key default gen_random_uuid(),
 budget_id uuid not null references public.procurement_budgets(id) on delete restrict,
 event_type text not null check(event_type in ('created','revised','submitted','approved','rejected')),
 actor_id uuid not null references auth.users(id) on delete restrict,
 reason text,
 event_data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index procurement_budget_events_budget_idx on public.procurement_budget_events(budget_id,created_at,id);

alter table public.procurement_budgets enable row level security;
alter table public.procurement_budget_revisions enable row level security;
alter table public.procurement_budget_events enable row level security;
create policy "budget readers can read budgets" on public.procurement_budgets for select to authenticated
 using(public.has_permission(auth.uid(),'procurement.budgets.read'));
create policy "budget readers can read revisions" on public.procurement_budget_revisions for select to authenticated
 using(public.has_permission(auth.uid(),'procurement.budgets.read'));
create policy "budget readers can read events" on public.procurement_budget_events for select to authenticated
 using(public.has_permission(auth.uid(),'procurement.budgets.read'));
create trigger procurement_budget_revisions_append_only before update or delete on public.procurement_budget_revisions
 for each row execute function public.reject_supplier_finance_mutation();
create trigger procurement_budget_events_append_only before update or delete on public.procurement_budget_events
 for each row execute function public.reject_supplier_finance_mutation();
create trigger procurement_budgets_updated_at before update on public.procurement_budgets
 for each row execute function public.set_updated_at();

create or replace function public.create_procurement_budget(
 p_budget_year integer,p_currency_code text,p_annual_limit numeric,p_reason text default null
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid();v_id uuid;
begin
 if v_user is null or not public.has_permission(v_user,'procurement.budgets.manage') then raise exception 'Missing permission: procurement.budgets.manage' using errcode='42501'; end if;
 if p_budget_year not between 2020 and 2100 or p_currency_code !~ '^[A-Z]{3}$' or p_annual_limit is null or p_annual_limit<=0 or p_annual_limit>99999999999999.99 then
  raise exception 'Enter a valid budget year, currency and positive annual limit' using errcode='22023';
 end if;
 if p_reason is not null and length(p_reason)>1000 then raise exception 'Budget reason is too long' using errcode='22023'; end if;
 insert into public.procurement_budgets(budget_year,currency_code,annual_limit,created_by,last_changed_by)
 values(p_budget_year,p_currency_code,p_annual_limit,v_user,v_user) returning id into v_id;
 insert into public.procurement_budget_revisions(budget_id,revision,budget_year,currency_code,annual_limit,status,changed_by,change_reason)
 values(v_id,1,p_budget_year,p_currency_code,p_annual_limit,'draft',v_user,nullif(btrim(p_reason),''));
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,reason,event_data)
 values(v_id,'created',v_user,nullif(btrim(p_reason),''),jsonb_build_object('revision',1,'annual_limit',p_annual_limit));
 perform public.log_audit_event('procurement.budget_created','procurement_budget',v_id,jsonb_build_object('year',p_budget_year,'currency',p_currency_code,'limit',p_annual_limit));
 return v_id;
exception when unique_violation then
 raise exception 'A budget already exists for this year and currency' using errcode='23505';
end;
$function$;

create or replace function public.revise_procurement_budget(
 p_budget_id uuid,p_annual_limit numeric,p_reason text
) returns void language plpgsql security definer set search_path=''
as $function$
declare v_budget public.procurement_budgets%rowtype;
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.budgets.manage') then raise exception 'Missing permission: procurement.budgets.manage' using errcode='42501'; end if;
 if p_annual_limit is null or p_annual_limit<=0 or p_annual_limit>99999999999999.99 or p_reason is null or length(btrim(p_reason))<5 or length(p_reason)>1000 then
  raise exception 'Provide a valid revised limit and a reason of at least five characters' using errcode='22023';
 end if;
 select * into v_budget from public.procurement_budgets where id=p_budget_id for update;
 if not found or v_budget.status not in ('approved','rejected') then raise exception 'Only approved or rejected budgets can be revised' using errcode='55000'; end if;
 update public.procurement_budgets set annual_limit=p_annual_limit,revision=revision+1,status='draft',
  last_changed_by=auth.uid(),submitted_by=null,submitted_at=null,approved_by=null,approved_at=null,decision_reason=null
 where id=p_budget_id returning * into v_budget;
 insert into public.procurement_budget_revisions(budget_id,revision,budget_year,currency_code,annual_limit,status,changed_by,change_reason)
 values(v_budget.id,v_budget.revision,v_budget.budget_year,v_budget.currency_code,v_budget.annual_limit,'draft',auth.uid(),btrim(p_reason));
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,reason,event_data)
 values(v_budget.id,'revised',auth.uid(),btrim(p_reason),jsonb_build_object('revision',v_budget.revision,'annual_limit',v_budget.annual_limit));
 perform public.log_audit_event('procurement.budget_revised','procurement_budget',p_budget_id,jsonb_build_object('revision',v_budget.revision,'annual_limit',v_budget.annual_limit,'reason',p_reason));
end;
$function$;

create or replace function public.submit_procurement_budget(p_budget_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_budget public.procurement_budgets%rowtype;
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.budgets.manage') then raise exception 'Missing permission: procurement.budgets.manage' using errcode='42501'; end if;
 select * into v_budget from public.procurement_budgets where id=p_budget_id for update;
 if not found or v_budget.status<>'draft' then raise exception 'Only draft budgets can be submitted' using errcode='55000'; end if;
 update public.procurement_budgets set status='submitted',submitted_by=auth.uid(),submitted_at=now() where id=p_budget_id;
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,event_data)
 values(p_budget_id,'submitted',auth.uid(),jsonb_build_object('revision',v_budget.revision));
 perform public.log_audit_event('procurement.budget_submitted','procurement_budget',p_budget_id,jsonb_build_object('revision',v_budget.revision));
end;
$function$;

create or replace function public.decide_procurement_budget(p_budget_id uuid,p_approve boolean,p_reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_budget public.procurement_budgets%rowtype;v_committed numeric(16,2);
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.budgets.approve') then raise exception 'Missing permission: procurement.budgets.approve' using errcode='42501'; end if;
 select * into v_budget from public.procurement_budgets where id=p_budget_id for update;
 if not found or v_budget.status<>'submitted' then raise exception 'Only submitted budgets can be decided' using errcode='55000'; end if;
 if v_budget.created_by=auth.uid() or v_budget.last_changed_by=auth.uid() or v_budget.submitted_by=auth.uid() then
  raise exception 'A budget creator or submitter cannot approve their own budget' using errcode='42501';
 end if;
 if not p_approve and nullif(btrim(p_reason),'') is null then raise exception 'A rejection reason is required' using errcode='22023'; end if;
 if p_reason is not null and length(p_reason)>1000 then raise exception 'Decision reason is too long' using errcode='22023'; end if;
 if p_approve then
  select coalesce(sum(x.order_total),0) into v_committed from (
   select po.id,sum(poi.line_total)::numeric(16,2) as order_total
   from public.purchase_orders po join public.purchase_order_items poi on poi.purchase_order_id=po.id
   where po.currency_code=v_budget.currency_code and po.status in ('approved','partially_received','received')
    and po.approved_at >= (make_date(v_budget.budget_year,1,1)::timestamp at time zone 'Africa/Blantyre')
    and po.approved_at < (make_date(v_budget.budget_year+1,1,1)::timestamp at time zone 'Africa/Blantyre')
   group by po.id
  ) x;
  if v_committed>v_budget.annual_limit then raise exception 'Budget limit is below existing purchase order commitments' using errcode='23514'; end if;
 end if;
 update public.procurement_budgets set status=case when p_approve then 'approved' else 'rejected' end,
  approved_by=auth.uid(),approved_at=now(),decision_reason=nullif(btrim(p_reason),'') where id=p_budget_id;
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,reason,event_data)
 values(p_budget_id,case when p_approve then 'approved' else 'rejected' end,auth.uid(),nullif(btrim(p_reason),''),
  jsonb_build_object('revision',v_budget.revision,'annual_limit',v_budget.annual_limit,'existing_commitments',v_committed));
 perform public.log_audit_event('procurement.budget_'||case when p_approve then 'approved' else 'rejected' end,'procurement_budget',p_budget_id,
  jsonb_build_object('revision',v_budget.revision,'reason',p_reason,'existing_commitments',v_committed));
end;
$function$;

-- Approval serializes against budget revisions and competing purchase-order approvals.
create or replace function public.approve_purchase_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_order public.purchase_orders%rowtype;v_budget public.procurement_budgets%rowtype;
 v_order_total numeric(16,2);v_committed numeric(16,2);v_year integer;
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.orders.approve') then
  raise exception 'Missing permission: procurement.orders.approve' using errcode='42501';
 end if;
 select * into v_order from public.purchase_orders where id=p_order_id for update;
 if not found or v_order.status<>'submitted' then raise exception 'Only submitted purchase orders can be approved' using errcode='55000'; end if;
 v_year:=extract(year from (now() at time zone 'Africa/Blantyre'))::integer;
 select * into v_budget from public.procurement_budgets
 where budget_year=v_year and currency_code=v_order.currency_code for update;
 if not found or v_budget.status<>'approved' then
  raise exception 'An approved procurement budget is required for this financial year and currency' using errcode='55000';
 end if;
 select coalesce(sum(line_total),0)::numeric(16,2) into v_order_total from public.purchase_order_items where purchase_order_id=p_order_id;
 select coalesce(sum(x.order_total),0)::numeric(16,2) into v_committed from (
  select po.id,sum(poi.line_total)::numeric(16,2) as order_total
  from public.purchase_orders po join public.purchase_order_items poi on poi.purchase_order_id=po.id
  where po.currency_code=v_order.currency_code and po.status in ('approved','partially_received','received')
   and po.id<>p_order_id
   and po.approved_at >= (make_date(v_year,1,1)::timestamp at time zone 'Africa/Blantyre')
   and po.approved_at < (make_date(v_year+1,1,1)::timestamp at time zone 'Africa/Blantyre')
  group by po.id
 ) x;
 if v_committed+v_order_total>v_budget.annual_limit then
  raise exception 'Purchase order exceeds the remaining procurement budget. Available: %, requested: % %',greatest(v_budget.annual_limit-v_committed,0),v_order_total,v_order.currency_code using errcode='23514';
 end if;
 update public.purchase_orders set status='approved',approved_by=auth.uid(),approved_at=now(),updated_at=now()
 where id=p_order_id;
 perform public.log_audit_event('procurement.purchase_order_approved','purchase_order',p_order_id,
  jsonb_build_object('budget_id',v_budget.id,'budget_year',v_year,'currency',v_order.currency_code,'committed_before',v_committed,'order_value',v_order_total));
end;
$function$;

insert into public.permissions(key,description) values
 ('procurement.budgets.read','View procurement budgets, revisions and approval history.'),
 ('procurement.budgets.manage','Create, revise and submit procurement budgets.'),
 ('procurement.budgets.approve','Approve or reject procurement budgets.')
on conflict(key) do nothing;
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p
where r.name='admin' and p.key in ('procurement.budgets.read','procurement.budgets.manage','procurement.budgets.approve')
on conflict do nothing;

revoke all on public.procurement_budgets,public.procurement_budget_revisions,public.procurement_budget_events from public,anon,authenticated;
grant select on public.procurement_budgets,public.procurement_budget_revisions,public.procurement_budget_events to authenticated;
revoke all on function public.create_procurement_budget(integer,text,numeric,text) from public,anon;
revoke all on function public.revise_procurement_budget(uuid,numeric,text) from public,anon;
revoke all on function public.submit_procurement_budget(uuid) from public,anon;
revoke all on function public.decide_procurement_budget(uuid,boolean,text) from public,anon;
revoke all on function public.approve_purchase_order(uuid) from public,anon;
grant execute on function public.create_procurement_budget(integer,text,numeric,text) to authenticated;
grant execute on function public.revise_procurement_budget(uuid,numeric,text) to authenticated;
grant execute on function public.submit_procurement_budget(uuid) to authenticated;
grant execute on function public.decide_procurement_budget(uuid,boolean,text) to authenticated;
grant execute on function public.approve_purchase_order(uuid) to authenticated;
comment on table public.procurement_budgets is 'Annual company-wide procurement limits, separated by currency and governed by maker-checker approval.';
