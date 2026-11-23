-- A supplier receipt is distinct from opening stock, returns and manual corrections.
alter type public.movement_type_enum add value if not exists 'supplier_receipt';
