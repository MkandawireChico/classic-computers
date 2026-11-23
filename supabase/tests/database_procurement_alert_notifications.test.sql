begin;
select plan(5);

select has_column('public','notifications','dedupe_key','Notifications support idempotent generated alerts');
select has_index('public','notifications','notifications_role_dedupe_key_uidx','Role-targeted alert deduplication is indexed');
select has_function('public','generate_procurement_alert_notifications',array[]::text[],'Scheduled procurement alert generator exists');
select has_table('cron','job','Supabase Cron stores the scheduled alert job');
select is((select count(*)::integer from cron.job where jobname='classic-computers-procurement-alerts'),1,'Daily procurement alert job is registered');

select * from finish();
rollback;
