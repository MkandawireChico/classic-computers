-- Customer profile details are stored in public.profiles.
-- The customers row contains system-managed fields such as referral_code
-- and student_status. Customers must not be able to update those fields
-- directly through the public API. Student status is maintained by the
-- student-verification workflow, and staff edits remain permission-gated.

drop policy if exists "customer can update own record" on public.customers;
