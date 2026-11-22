SELECT (
  (SELECT count(*) = 0 FROM public.repair_parts WHERE id = :'part_id'::uuid)
  AND
  (SELECT quantity_on_hand = 1 FROM public.inventory WHERE id = :'inventory_id'::uuid)
  AND
  (SELECT count(*) = 1 FROM public.inventory_movements
   WHERE reference_type = 'repair_part_return' AND reference_id = :'part_id'::uuid
     AND quantity_delta > 0)
  AND
  (SELECT count(*) = 1 FROM public.inventory_movements
   WHERE reference_type = 'repair_part' AND reference_id = :'part_id'::uuid
     AND quantity_delta < 0)
)::text;
