-- Supplier compliance functions are attached to table triggers only.
-- Direct client RPC execution is unnecessary and must remain revoked.
revoke all on function public.enforce_supplier_compliance_eligibility() from public, anon, authenticated;
revoke all on function public.initialize_supplier_compliance() from public, anon, authenticated;
