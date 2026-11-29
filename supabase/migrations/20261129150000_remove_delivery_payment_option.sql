-- Remove the retired delivery payment option from public site configuration.
-- Existing orders remain unchanged for historical reporting.
update public.site_settings
set value = coalesce(value, '{}'::jsonb) - 'cash_on_delivery',
    updated_at = now()
where key = 'payment_methods'
  and jsonb_typeof(value) = 'object';
