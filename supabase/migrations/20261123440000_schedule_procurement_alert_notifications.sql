-- Durable, deduplicated procurement alerts delivered through the existing admin notification bell.
-- The scheduled job runs daily at 06:00 Africa/Blantyre (04:00 UTC).

alter table public.notifications add column if not exists dedupe_key text;
create unique index if not exists notifications_role_dedupe_key_uidx
  on public.notifications(recipient_role_id, dedupe_key)
  where recipient_role_id is not null and dedupe_key is not null;

create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.generate_procurement_alert_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_inserted integer := 0;
  v_count integer := 0;
begin
  -- Budgets submitted for independent approval.
  insert into public.notifications(recipient_role_id,type,title,body,related_entity_type,related_entity_id,dedupe_key)
  select r.id,'procurement.budget.awaiting_approval','Procurement budget awaiting approval',
    b.budget_year::text||' '||b.currency_code||' budget revision '||b.revision||' is awaiting an independent decision.',
    'procurement_budget',b.id,'budget:approval:'||b.id::text||':'||b.revision::text
  from public.procurement_budgets b
  join public.roles r on exists(
    select 1 from public.role_permissions rp join public.permissions p on p.id=rp.permission_id
    where rp.role_id=r.id and p.key in ('procurement.budgets.approve','procurement.budgets.read','procurement.orders.read')
    group by rp.role_id having count(distinct p.key)=3
  )
  where b.status='submitted'
  on conflict (recipient_role_id,dedupe_key) where recipient_role_id is not null and dedupe_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_inserted := v_inserted + v_count;

  -- Submitted purchase orders are sent to staff roles with approval authority.
  insert into public.notifications(recipient_role_id,type,title,body,related_entity_type,related_entity_id,dedupe_key)
  select r.id,'procurement.purchase_order.awaiting_approval','Purchase order awaiting approval',
    po.order_number||' · '||po.supplier_name_snapshot||' · '||po.currency_code,
    'purchase_order',po.id,'purchase-order:approval:'||po.id::text
  from public.purchase_orders po
  join public.roles r on exists(
    select 1 from public.role_permissions rp join public.permissions p on p.id=rp.permission_id
    where rp.role_id=r.id and p.key='procurement.orders.approve'
  )
  where po.status='submitted'
  on conflict (recipient_role_id,dedupe_key) where recipient_role_id is not null and dedupe_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_inserted := v_inserted + v_count;

  -- Monthly allocation thresholds. Each threshold is delivered once per budget/month.
  with period as (
    select (now() at time zone 'Africa/Blantyre')::date as local_today
  ), exposure as (
    select b.id,b.budget_year,b.currency_code,a.month_number,a.allocation,
      coalesce(sum(poi.line_total),0)::numeric(16,2) as committed,
      p.local_today
    from public.procurement_budgets b
    join public.procurement_budget_monthly_allocations a on a.budget_id=b.id
    cross join period p
    left join public.purchase_orders po
      on po.currency_code=b.currency_code
      and po.status in ('approved','partially_received','received')
      and po.approved_at >= (date_trunc('month',p.local_today::timestamp) at time zone 'Africa/Blantyre')
      and po.approved_at < ((date_trunc('month',p.local_today::timestamp)+interval '1 month') at time zone 'Africa/Blantyre')
    left join public.purchase_order_items poi on poi.purchase_order_id=po.id
    where b.status='approved'
      and b.budget_year=extract(year from p.local_today)::integer
      and a.month_number=extract(month from p.local_today)::integer
    group by b.id,b.budget_year,b.currency_code,a.month_number,a.allocation,p.local_today
  ), threshold_rows as (
    select e.*,t.level
    from exposure e cross join (values (75),(90),(100)) as t(level)
    where e.allocation>0 and e.committed >= e.allocation*t.level/100.0
  )
  insert into public.notifications(recipient_role_id,type,title,body,related_entity_type,related_entity_id,dedupe_key)
  select r.id,'procurement.budget.threshold',
    'Monthly procurement allocation at '||t.level||'%',
    t.budget_year::text||' '||t.currency_code||' allocation: '||
      to_char(t.committed,'FM999,999,999,990.00')||' '||t.currency_code||
      ' committed of '||to_char(t.allocation,'FM999,999,999,990.00')||' '||t.currency_code||'.',
    'procurement_budget',t.id,'budget:threshold:'||t.id::text||':'||t.budget_year::text||'-'||t.month_number::text||':'||t.level::text
  from threshold_rows t
  join public.roles r on exists(
    select 1 from public.role_permissions rp join public.permissions p on p.id=rp.permission_id
    where rp.role_id=r.id and p.key in ('procurement.budgets.read','procurement.orders.read')
    group by rp.role_id having count(distinct p.key)=2
  )
  on conflict (recipient_role_id,dedupe_key) where recipient_role_id is not null and dedupe_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_inserted := v_inserted + v_count;

  -- Delivery reminders are issued once when due within seven days, then once again if overdue.
  insert into public.notifications(recipient_role_id,type,title,body,related_entity_type,related_entity_id,dedupe_key)
  select r.id,
    case when po.expected_delivery_date<(now() at time zone 'Africa/Blantyre')::date then 'procurement.delivery.overdue' else 'procurement.delivery.due' end,
    case when po.expected_delivery_date<(now() at time zone 'Africa/Blantyre')::date then 'Supplier delivery overdue'
      when po.expected_delivery_date=(now() at time zone 'Africa/Blantyre')::date then 'Supplier delivery due today'
      else 'Supplier delivery due soon' end,
    po.order_number||' · '||po.supplier_name_snapshot||' · expected '||po.expected_delivery_date::text,
    'purchase_order',po.id,
    'delivery:'||po.id::text||':'||po.expected_delivery_date::text||':'||
      case when po.expected_delivery_date<(now() at time zone 'Africa/Blantyre')::date then 'overdue' else 'upcoming' end
  from public.purchase_orders po
  join public.roles r on exists(
    select 1 from public.role_permissions rp join public.permissions p on p.id=rp.permission_id
    where rp.role_id=r.id and p.key='procurement.orders.read'
  )
  where po.status in ('approved','partially_received')
    and po.expected_delivery_date is not null
    and po.expected_delivery_date<=(now() at time zone 'Africa/Blantyre')::date+7
  on conflict (recipient_role_id,dedupe_key) where recipient_role_id is not null and dedupe_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_inserted := v_inserted + v_count;

  -- Escalate deliveries at least seven days overdue to procurement managers.
  insert into public.notifications(recipient_role_id,type,title,body,related_entity_type,related_entity_id,dedupe_key)
  select r.id,'procurement.delivery.escalation','Supplier delivery requires escalation',
    po.order_number||' · '||po.supplier_name_snapshot||' · '||
      ((now() at time zone 'Africa/Blantyre')::date-po.expected_delivery_date)::text||' days overdue.',
    'purchase_order',po.id,'delivery:escalation:'||po.id::text||':'||po.expected_delivery_date::text
  from public.purchase_orders po
  join public.roles r on exists(
    select 1 from public.role_permissions rp join public.permissions p on p.id=rp.permission_id
    where rp.role_id=r.id and p.key in ('procurement.orders.manage','procurement.orders.approve')
  )
  where po.status in ('approved','partially_received')
    and po.expected_delivery_date<=(now() at time zone 'Africa/Blantyre')::date-7
  on conflict (recipient_role_id,dedupe_key) where recipient_role_id is not null and dedupe_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_inserted := v_inserted + v_count;

  -- Only active contracts enter the renewal window.
  insert into public.notifications(recipient_role_id,type,title,body,related_entity_type,related_entity_id,dedupe_key)
  select r.id,'procurement.contract.renewal_due',
    case when c.expiry_date<(now() at time zone 'Africa/Blantyre')::date then 'Supplier contract expired' else 'Supplier contract renewal window' end,
    coalesce(c.contract_number,c.title,'Supplier contract')||' · expiry date '||c.expiry_date::text,
    'supplier_contract',c.id,
    'contract:'||c.id::text||':'||c.expiry_date::text||':'||
      case when c.expiry_date<(now() at time zone 'Africa/Blantyre')::date then 'expired' else 'renewal' end
  from public.supplier_contracts c
  join public.roles r on exists(
    select 1 from public.role_permissions rp join public.permissions p on p.id=rp.permission_id
    where rp.role_id=r.id and p.key='suppliers.contracts.read'
  )
  where c.status='active'
    and c.expiry_date<=(now() at time zone 'Africa/Blantyre')::date+greatest(c.renewal_notice_days,0)
  on conflict (recipient_role_id,dedupe_key) where recipient_role_id is not null and dedupe_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_inserted := v_inserted + v_count;

  -- Verified evidence is notified once in its 30-day expiry window and again after expiry.
  insert into public.notifications(recipient_role_id,type,title,body,related_entity_type,related_entity_id,dedupe_key)
  select r.id,'procurement.compliance.expiry',
    case when c.expires_at<(now() at time zone 'Africa/Blantyre')::date then 'Supplier compliance evidence expired' else 'Supplier compliance evidence expiring' end,
    c.requirement_name||' · supplier '||c.supplier_id::text||' · expiry date '||c.expires_at::text,
    'supplier_compliance',c.id,
    'compliance:'||c.id::text||':'||c.expires_at::text||':'||
      case when c.expires_at<(now() at time zone 'Africa/Blantyre')::date then 'expired' else 'expiring' end
  from public.supplier_compliance_records c
  join public.roles r on exists(
    select 1 from public.role_permissions rp join public.permissions p on p.id=rp.permission_id
    where rp.role_id=r.id and p.key='suppliers.compliance.read'
  )
  where c.status='verified'
    and c.expires_at is not null
    and c.expires_at<=(now() at time zone 'Africa/Blantyre')::date+30
  on conflict (recipient_role_id,dedupe_key) where recipient_role_id is not null and dedupe_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_inserted := v_inserted + v_count;

  return v_inserted;
end;
$function$;

revoke all on function public.generate_procurement_alert_notifications() from public,anon,authenticated;
grant execute on function public.generate_procurement_alert_notifications() to postgres;

select cron.schedule(
  'classic-computers-procurement-alerts',
  '0 4 * * *',
  'select public.generate_procurement_alert_notifications();'
);

create or replace function public.notify_purchase_order_approvers()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if new.status='submitted' and (tg_op='INSERT' or old.status is distinct from new.status) then
    insert into public.notifications(recipient_role_id,type,title,body,related_entity_type,related_entity_id,dedupe_key)
    select r.id,'procurement.purchase_order.awaiting_approval','Purchase order awaiting approval',
      new.order_number||' · '||new.supplier_name_snapshot||' · '||new.currency_code,
      'purchase_order',new.id,'purchase-order:approval:'||new.id::text
    from public.roles r
    where exists(
      select 1 from public.role_permissions rp join public.permissions p on p.id=rp.permission_id
      where rp.role_id=r.id and p.key='procurement.orders.approve'
    )
    on conflict (recipient_role_id,dedupe_key) where recipient_role_id is not null and dedupe_key is not null do nothing;
  end if;
  return new;
end;
$function$;
revoke all on function public.notify_purchase_order_approvers() from public,anon,authenticated;
create trigger purchase_order_approval_notifications
after insert or update of status on public.purchase_orders
for each row execute function public.notify_purchase_order_approvers();

comment on column public.notifications.dedupe_key is 'Optional idempotency key for generated role-targeted notifications.';
