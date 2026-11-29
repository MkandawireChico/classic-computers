alter table public.corporate_enquiries
  add column if not exists equipment_items jsonb not null default '[]'::jsonb;

alter table public.corporate_enquiries
  add constraint corporate_enquiries_equipment_items_is_array
  check (jsonb_typeof(equipment_items) = 'array');
