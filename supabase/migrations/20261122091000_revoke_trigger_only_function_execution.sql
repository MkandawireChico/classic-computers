-- These SECURITY DEFINER functions are invoked by table triggers only.
-- Trigger execution does not require API roles to have direct EXECUTE grants.
-- Remove direct RPC exposure while preserving the triggers themselves.
-- Reviewed against live pg_proc/pg_trigger catalog on 2026-11-22.

revoke all on function public.audit_discount_change() from public, anon, authenticated;
revoke all on function public.audit_inventory_adjustment() from public, anon, authenticated;
revoke all on function public.audit_order_status_change() from public, anon, authenticated;
revoke all on function public.audit_products() from public, anon, authenticated;
revoke all on function public.audit_rental_status_change() from public, anon, authenticated;
revoke all on function public.audit_repair_ticket_change() from public, anon, authenticated;
revoke all on function public.audit_review_moderation() from public, anon, authenticated;
revoke all on function public.audit_site_settings_change() from public, anon, authenticated;
revoke all on function public.audit_student_verification_change() from public, anon, authenticated;
revoke all on function public.audit_user_roles_change() from public, anon, authenticated;
revoke all on function public.enqueue_admin_email_outbox() from public, anon, authenticated;
revoke all on function public.enqueue_admin_review_email() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_referral_signup() from public, anon, authenticated;
revoke all on function public.notify_customer_order_status() from public, anon, authenticated;
revoke all on function public.notify_referral_status_change() from public, anon, authenticated;
revoke all on function public.notify_rental_status_change() from public, anon, authenticated;
revoke all on function public.notify_repair_status_change() from public, anon, authenticated;
revoke all on function public.notify_student_verification_decision() from public, anon, authenticated;
revoke all on function public.prevent_duplicate_review() from public, anon, authenticated;
revoke all on function public.set_ticket_number() from public, anon, authenticated;
revoke all on function public.sync_customer_student_status() from public, anon, authenticated;
revoke all on function public.verify_review_purchase() from public, anon, authenticated;
