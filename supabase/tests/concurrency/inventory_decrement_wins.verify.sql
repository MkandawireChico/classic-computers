SELECT (
  (SELECT quantity_on_hand = 0 FROM public.inventory WHERE id = :'inventory_id'::uuid)
  AND
  (SELECT count(*) = 1 FROM public.inventory_movements
   WHERE inventory_id = :'inventory_id'::uuid
     AND reference_type IN ('race_inventory_a','race_inventory_b')
     AND quantity_delta = -1)
)::text;
