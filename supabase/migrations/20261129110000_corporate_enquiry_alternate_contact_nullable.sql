-- Corporate enquiries require one usable reply channel, not both contact details.
alter table public.corporate_enquiries
  alter column phone drop not null,
  alter column email drop not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'corporate_enquiries_preferred_contact_check'
      and conrelid = 'public.corporate_enquiries'::regclass
  ) then
    alter table public.corporate_enquiries
      add constraint corporate_enquiries_preferred_contact_check
      check (
        (
          preferred_contact_method = 'email'
          and email is not null
          and length(btrim(email)) > 0
        )
        or
        (
          preferred_contact_method = 'whatsapp'
          and phone is not null
          and length(btrim(phone)) > 0
        )
      );
  end if;
end;
$$;
