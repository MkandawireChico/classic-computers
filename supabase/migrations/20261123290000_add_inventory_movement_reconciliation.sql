-- Aggregate the complete append-only movement ledger for stock
-- reconciliation. security_invoker keeps the caller's underlying RLS rules.
create or replace view public.inventory_movement_totals
with (security_invoker = true)
as
select
  inventory_id,
  coalesce(sum(quantity_delta), 0)::bigint as net_quantity_delta,
  count(*)::bigint as movement_count,
  max(created_at) as last_movement_at
from public.inventory_movements
group by inventory_id;

grant select on public.inventory_movement_totals to authenticated;

comment on view public.inventory_movement_totals is
  'Complete aggregate of append-only stock movements. Compare net_quantity_delta with inventory.quantity_on_hand to identify missing opening balances or unledgered changes.';
