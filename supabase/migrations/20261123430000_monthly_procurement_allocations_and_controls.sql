-- Monthly procurement allocations, monthly reporting and atomic monthly commitment checks.
create table public.procurement_budget_monthly_allocations(
 id uuid primary key default gen_random_uuid(),
 budget_id uuid not null references public.procurement_budgets(id) on delete restrict,
 month_number integer not null check(month_number between 1 and 12),
 allocation numeric(16,2) not null check(allocation>=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(budget_id,month_number)
);
create index procurement_budget_monthly_budget_idx on public.procurement_budget_monthly_allocations(budget_id,month_number);
alter table public.procurement_budget_monthly_allocations enable row level security;
create policy "budget readers can read monthly allocations" on public.procurement_budget_monthly_allocations for select to authenticated
 using(public.has_permission(auth.uid(),'procurement.budgets.read'));
create trigger procurement_budget_monthly_updated_at before update on public.procurement_budget_monthly_allocations
 for each row execute function public.set_updated_at();
revoke all on public.procurement_budget_monthly_allocations from public,anon,authenticated;
grant select on public.procurement_budget_monthly_allocations to authenticated;

alter table public.procurement_budget_events drop constraint if exists procurement_budget_events_event_type_check;
alter table public.procurement_budget_events add constraint procurement_budget_events_event_type_check
 check(event_type in ('created','revised','submitted','approved','rejected','monthly_allocations_updated'));

-- Existing and newly created annual budgets receive an even monthly split. The
-- final month absorbs rounding so monthly allocations always equal the annual cap.
insert into public.procurement_budget_monthly_allocations(budget_id,month_number,allocation)
select b.id,m.month_number,
 case when m.month_number=12 then b.annual_limit-(round(b.annual_limit/12,2)*11) else round(b.annual_limit/12,2) end
from public.procurement_budgets b cross join generate_series(1,12) as m(month_number)
on conflict(budget_id,month_number) do nothing;

create or replace function public.create_procurement_budget(
 p_budget_year integer,p_currency_code text,p_annual_limit numeric,p_reason text default null
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid();v_id uuid;v_month integer;v_monthly numeric(16,2);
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
 v_monthly:=round(p_annual_limit/12,2);
 for v_month in 1..12 loop
  insert into public.procurement_budget_monthly_allocations(budget_id,month_number,allocation)
  values(v_id,v_month,case when v_month=12 then p_annual_limit-(v_monthly*11) else v_monthly end);
 end loop;
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,reason,event_data)
 values(v_id,'created',v_user,nullif(btrim(p_reason),''),jsonb_build_object('revision',1,'annual_limit',p_annual_limit));
 perform public.log_audit_event('procurement.budget_created','procurement_budget',v_id,jsonb_build_object('year',p_budget_year,'currency',p_currency_code,'limit',p_annual_limit));
 return v_id;
exception when unique_violation then
 raise exception 'A budget already exists for this year and currency' using errcode='23505';
end;
$function$;

create or replace function public.set_procurement_budget_monthly_allocations(p_budget_id uuid,p_allocations jsonb)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_budget public.procurement_budgets%rowtype;v_count integer;v_sum numeric(16,2);v_month record;
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.budgets.manage') then raise exception 'Missing permission: procurement.budgets.manage' using errcode='42501'; end if;
 if p_allocations is null or jsonb_typeof(p_allocations)<>'array' or jsonb_array_length(p_allocations)<>12 then
  raise exception 'Provide all twelve monthly allocations' using errcode='22023';
 end if;
 select * into v_budget from public.procurement_budgets where id=p_budget_id for update;
 if not found or v_budget.status<>'draft' then raise exception 'Monthly allocations can only change while the budget is a draft' using errcode='55000'; end if;
 select count(*),coalesce(sum(x.allocation),0)::numeric(16,2) into v_count,v_sum
 from jsonb_to_recordset(p_allocations) x(month_number integer,allocation numeric)
 where x.month_number between 1 and 12 and x.allocation>=0 and x.allocation<=99999999999999.99 and x.allocation=round(x.allocation,2);
 if v_count<>12 or (select count(distinct x.month_number) from jsonb_to_recordset(p_allocations) x(month_number integer))<>12 then
  raise exception 'Monthly allocations must contain each month exactly once with a non-negative amount' using errcode='22023';
 end if;
 if v_sum<>v_budget.annual_limit then
  raise exception 'Monthly allocations must total the annual budget of % %',v_budget.annual_limit,v_budget.currency_code using errcode='23514';
 end if;
 for v_month in select x.month_number,x.allocation from jsonb_to_recordset(p_allocations) x(month_number integer,allocation numeric) order by x.month_number loop
  update public.procurement_budget_monthly_allocations set allocation=v_month.allocation
  where budget_id=p_budget_id and month_number=v_month.month_number;
  if not found then insert into public.procurement_budget_monthly_allocations(budget_id,month_number,allocation) values(p_budget_id,v_month.month_number,v_month.allocation); end if;
 end loop;
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,reason,event_data)
 values(p_budget_id,'monthly_allocations_updated',auth.uid(),'Monthly allocations configured',jsonb_build_object('allocations',p_allocations,'total',v_sum));
 perform public.log_audit_event('procurement.budget_monthly_allocations_updated','procurement_budget',p_budget_id,jsonb_build_object('allocations',p_allocations,'total',v_sum));
end;
$function$;

create or replace function public.revise_procurement_budget(p_budget_id uuid,p_annual_limit numeric,p_reason text)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_budget public.procurement_budgets%rowtype;v_month integer;v_monthly numeric(16,2);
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
 delete from public.procurement_budget_monthly_allocations where budget_id=p_budget_id;
 v_monthly:=round(p_annual_limit/12,2);
 for v_month in 1..12 loop
  insert into public.procurement_budget_monthly_allocations(budget_id,month_number,allocation)
  values(p_budget_id,v_month,case when v_month=12 then p_annual_limit-(v_monthly*11) else v_monthly end);
 end loop;
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,reason,event_data)
 values(p_budget_id,'revised',auth.uid(),btrim(p_reason),jsonb_build_object('revision',v_budget.revision,'annual_limit',v_budget.annual_limit));
 perform public.log_audit_event('procurement.budget_revised','procurement_budget',p_budget_id,jsonb_build_object('revision',v_budget.revision,'annual_limit',v_budget.annual_limit,'reason',p_reason));
end;
$function$;

create or replace function public.submit_procurement_budget(p_budget_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_budget public.procurement_budgets%rowtype;v_total numeric(16,2);
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.budgets.manage') then raise exception 'Missing permission: procurement.budgets.manage' using errcode='42501'; end if;
 select * into v_budget from public.procurement_budgets where id=p_budget_id for update;
 if not found or v_budget.status<>'draft' then raise exception 'Only draft budgets can be submitted' using errcode='55000'; end if;
 select coalesce(sum(allocation),0)::numeric(16,2) into v_total from public.procurement_budget_monthly_allocations where budget_id=p_budget_id;
 if (select count(*) from public.procurement_budget_monthly_allocations where budget_id=p_budget_id)<>12 or v_total<>v_budget.annual_limit then
  raise exception 'Configure all twelve months and allocate the full annual budget before submission' using errcode='23514';
 end if;
 update public.procurement_budgets set status='submitted',submitted_by=auth.uid(),submitted_at=now() where id=p_budget_id;
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,event_data)
 values(p_budget_id,'submitted',auth.uid(),jsonb_build_object('revision',v_budget.revision));
 perform public.log_audit_event('procurement.budget_submitted','procurement_budget',p_budget_id,jsonb_build_object('revision',v_budget.revision));
end;
$function$;

-- Serialize every purchase order approval against annual and month-specific
-- balances. A single budget-row lock protects both totals from concurrent approvals.
create or replace function public.approve_purchase_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_order public.purchase_orders%rowtype;v_budget public.procurement_budgets%rowtype;
 v_order_total numeric(16,2);v_committed numeric(16,2);v_month_committed numeric(16,2);
 v_year integer;v_month integer;v_month_limit numeric(16,2);v_month_available numeric(16,2);
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.orders.approve') then raise exception 'Missing permission: procurement.orders.approve' using errcode='42501'; end if;
 select * into v_order from public.purchase_orders where id=p_order_id for update;
 if not found or v_order.status<>'submitted' then raise exception 'Only submitted purchase orders can be approved' using errcode='55000'; end if;
 v_year:=extract(year from (now() at time zone 'Africa/Blantyre'))::integer;
 v_month:=extract(month from (now() at time zone 'Africa/Blantyre'))::integer;
 select * into v_budget from public.procurement_budgets where budget_year=v_year and currency_code=v_order.currency_code for update;
 if not found or v_budget.status<>'approved' then raise exception 'An approved procurement budget is required for this financial year and currency' using errcode='55000'; end if;
 select allocation into v_month_limit from public.procurement_budget_monthly_allocations where budget_id=v_budget.id and month_number=v_month;
 if not found then raise exception 'The current month has no approved procurement allocation' using errcode='55000'; end if;
 select coalesce(sum(line_total),0)::numeric(16,2) into v_order_total from public.purchase_order_items where purchase_order_id=p_order_id;
 select coalesce(sum(x.order_total),0)::numeric(16,2) into v_committed from (
  select po.id,sum(poi.line_total)::numeric(16,2) as order_total from public.purchase_orders po join public.purchase_order_items poi on poi.purchase_order_id=po.id
  where po.currency_code=v_order.currency_code and po.status in ('approved','partially_received','received') and po.id<>p_order_id
   and po.approved_at >= (make_date(v_year,1,1)::timestamp at time zone 'Africa/Blantyre')
   and po.approved_at < (make_date(v_year+1,1,1)::timestamp at time zone 'Africa/Blantyre') group by po.id
 ) x;
 select coalesce(sum(x.order_total),0)::numeric(16,2) into v_month_committed from (
  select po.id,sum(poi.line_total)::numeric(16,2) as order_total from public.purchase_orders po join public.purchase_order_items poi on poi.purchase_order_id=po.id
  where po.currency_code=v_order.currency_code and po.status in ('approved','partially_received','received') and po.id<>p_order_id
   and po.approved_at >= (make_date(v_year,v_month,1)::timestamp at time zone 'Africa/Blantyre')
   and po.approved_at < ((make_date(v_year,v_month,1)+interval '1 month')::timestamp at time zone 'Africa/Blantyre') group by po.id
 ) x;
 v_month_available:=greatest(v_month_limit-v_month_committed,0);
 if v_committed+v_order_total>v_budget.annual_limit then raise exception 'Purchase order exceeds the remaining annual procurement budget' using errcode='23514'; end if;
 if v_month_committed+v_order_total>v_month_limit then
  raise exception 'Purchase order exceeds the remaining monthly allocation. Available: %, requested: % %',v_month_available,v_order_total,v_order.currency_code using errcode='23514';
 end if;
 update public.purchase_orders set status='approved',approved_by=auth.uid(),approved_at=now(),updated_at=now() where id=p_order_id;
 perform public.log_audit_event('procurement.purchase_order_approved','purchase_order',p_order_id,jsonb_build_object('budget_id',v_budget.id,'budget_year',v_year,'budget_month',v_month,'currency',v_order.currency_code,'annual_committed_before',v_committed,'monthly_committed_before',v_month_committed,'order_value',v_order_total));
end;
$function$;

revoke all on function public.set_procurement_budget_monthly_allocations(uuid,jsonb) from public,anon;
grant execute on function public.set_procurement_budget_monthly_allocations(uuid,jsonb) to authenticated;

-- A budget cannot be activated if existing approved commitments already exceed
-- any one of its month allocations.
create or replace function public.decide_procurement_budget(p_budget_id uuid,p_approve boolean,p_reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_budget public.procurement_budgets%rowtype;v_committed numeric(16,2);v_over_month integer;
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
  select a.month_number into v_over_month
  from public.procurement_budget_monthly_allocations a
  left join (
   select extract(month from (po.approved_at at time zone 'Africa/Blantyre'))::integer as month_number,
    sum(poi.line_total)::numeric(16,2) as committed
   from public.purchase_orders po join public.purchase_order_items poi on poi.purchase_order_id=po.id
   where po.currency_code=v_budget.currency_code and po.status in ('approved','partially_received','received')
    and po.approved_at >= (make_date(v_budget.budget_year,1,1)::timestamp at time zone 'Africa/Blantyre')
    and po.approved_at < (make_date(v_budget.budget_year+1,1,1)::timestamp at time zone 'Africa/Blantyre')
   group by 1
  ) m on m.month_number=a.month_number
  where a.budget_id=p_budget_id and coalesce(m.committed,0)>a.allocation
  order by a.month_number limit 1;
  if v_over_month is not null then raise exception 'Monthly allocation for month % is below existing purchase order commitments',v_over_month using errcode='23514'; end if;
 end if;
 update public.procurement_budgets set status=case when p_approve then 'approved' else 'rejected' end,
  approved_by=auth.uid(),approved_at=now(),decision_reason=nullif(btrim(p_reason),'') where id=p_budget_id;
 insert into public.procurement_budget_revisions(budget_id,revision,budget_year,currency_code,annual_limit,status,changed_by,change_reason)
 values(v_budget.id,v_budget.revision,v_budget.budget_year,v_budget.currency_code,v_budget.annual_limit,
  case when p_approve then 'approved' else 'rejected' end,auth.uid(),nullif(btrim(p_reason),''));
 insert into public.procurement_budget_events(budget_id,event_type,actor_id,reason,event_data)
 values(p_budget_id,case when p_approve then 'approved' else 'rejected' end,auth.uid(),nullif(btrim(p_reason),''),
  jsonb_build_object('revision',v_budget.revision,'annual_limit',v_budget.annual_limit,'existing_commitments',v_committed));
 perform public.log_audit_event('procurement.budget_'||case when p_approve then 'approved' else 'rejected' end,'procurement_budget',p_budget_id,
  jsonb_build_object('revision',v_budget.revision,'reason',p_reason,'existing_commitments',v_committed,'over_month',v_over_month));
end;
$function$;
