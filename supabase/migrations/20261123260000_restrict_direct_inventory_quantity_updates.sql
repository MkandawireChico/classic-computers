-- Keep physical and reserved quantities behind trusted database workflows.
-- Staff may still update operational metadata, but quantity changes must pass
-- through SECURITY DEFINER workflows such as apply_inventory_movement(),
-- checkout, reservation and cancellation functions.
revoke update on table public.inventory from authenticated;

grant update (low_stock_threshold, status)
  on table public.inventory to authenticated;

-- RLS remains the row-level gate for the metadata columns above. Column
-- privileges prevent authenticated API clients from bypassing the stock
-- movement ledger by directly changing quantity_on_hand or quantity_reserved.
