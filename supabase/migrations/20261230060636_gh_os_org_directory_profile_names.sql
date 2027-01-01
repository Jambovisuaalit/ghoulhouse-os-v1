-- Member-directory visibility for active profiles in the same organization.
-- Existing organization.members_read authorization is required; the Sales role
-- alone gains no access, and self-only UPDATE remains unchanged.
create policy profiles_read_active_org_directory on public.profiles
as permissive for select to authenticated
using (
  coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  and exists (
    select 1 from public.memberships as target
    where target.profile_id = profiles.id
      and target.status = 'active'
      and gh_private.has_permission(target.organization_id, 'organization.members_read')
  )
);
