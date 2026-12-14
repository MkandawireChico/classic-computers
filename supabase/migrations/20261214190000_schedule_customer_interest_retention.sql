-- Keep customer-interest analytics within the documented 180-day retention window.
-- pg_cron is already enabled in the staging project.
select cron.schedule(
  'classic-computers-customer-interest-retention',
  '0 3 * * *',
  'select public.purge_customer_interest_events();'
)
where not exists (
  select 1 from cron.job
  where jobname = 'classic-computers-customer-interest-retention'
);
