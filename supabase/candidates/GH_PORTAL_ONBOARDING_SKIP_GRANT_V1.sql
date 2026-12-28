-- Candidate, not applied to production. Existing customer-scoped RLS is unchanged.
-- Portal progress writes include skipped_at even when NULL. Grant only that column.
GRANT INSERT(skipped_at), UPDATE(skipped_at) ON public.customer_portal_onboarding TO authenticated;
