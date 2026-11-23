-- Inventory rows are provisioned by trusted catalogue triggers.
-- Authenticated staff must not insert non-zero opening balances directly;
-- initial stock is recorded through apply_inventory_movement().
revoke insert on table public.inventory from authenticated;

comment on table public.inventory is
  'Current stock rollup. Rows are provisioned by trusted database workflows; physical quantity changes must be recorded through the inventory movement ledger.';
