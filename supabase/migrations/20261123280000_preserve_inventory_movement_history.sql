-- Inventory movement history is an audit ledger. Prevent destructive edits
-- and prevent parent cleanup from cascading into historical movement loss.

create or replace function public.reject_inventory_movement_mutation()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  raise exception 'Inventory movement history is append-only'
    using errcode = '55000';
end;
$function$;

drop trigger if exists inventory_movements_append_only on public.inventory_movements;
create trigger inventory_movements_append_only
before update or delete on public.inventory_movements
for each row execute function public.reject_inventory_movement_mutation();

-- Do not cascade-delete a movement when its inventory record is removed.
-- Restrict actor deletion too, preserving attribution for historical entries.
alter table public.inventory_movements
  drop constraint if exists inventory_movements_inventory_id_fkey,
  drop constraint if exists inventory_movements_created_by_fkey;

alter table public.inventory_movements
  add constraint inventory_movements_inventory_id_fkey
    foreign key (inventory_id)
    references public.inventory(id)
    on delete restrict,
  add constraint inventory_movements_created_by_fkey
    foreign key (created_by)
    references auth.users(id)
    on delete restrict;

revoke all on function public.reject_inventory_movement_mutation()
  from public, anon, authenticated;

comment on function public.reject_inventory_movement_mutation() is
  'Rejects updates and deletes to inventory movement history. Corrections must be recorded as compensating movements.';
