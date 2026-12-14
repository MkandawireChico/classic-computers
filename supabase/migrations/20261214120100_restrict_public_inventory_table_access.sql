-- Public storefronts receive only the deliberately narrow availability view.
-- Raw inventory quantities and internal thresholds are not public API data.
revoke all privileges on table public.inventory from anon;

-- Authenticated inventory staff retain RLS-governed reads. Remove unrelated
-- table-level privileges not needed for the application RPC workflows.
revoke delete, references, trigger, truncate on table public.inventory from authenticated;

grant select on table public.inventory to authenticated;

comment on view public.storefront_inventory_status is
  'Intentionally narrow public availability view. Exposes product_id, variant_id and status only; raw inventory quantities and thresholds remain private.';
