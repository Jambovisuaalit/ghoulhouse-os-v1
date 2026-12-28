-- Additive, internal-only planning workspace. No changes to customer portal publication tables.
begin;
create table public.content_strategies (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete restrict,
 company_id uuid not null,
 created_by uuid not null default auth.uid(),
 updated_by uuid not null default auth.uid(),
 objective text not null default '' check(length(objective)<=1000),
 audience text not null default '' check(length(audience)<=1000),
 tone text not null default '' check(length(tone)<=1000),
 pillars text not null default '' check(length(pillars)<=2000),
 monthly_quota integer check(monthly_quota between 1 and 200),
 quota_notes text not null default '' check(length(quota_notes)<=1000),
 source_url text not null default '' check(length(source_url)<=1000 and (source_url='' or source_url ~ '^https://[^[:space:]]+$')),
 brand_url text not null default '' check(length(brand_url)<=1000 and (brand_url='' or brand_url ~ '^https://[^[:space:]]+$')),
 material_url text not null default '' check(length(material_url)<=1000 and (material_url='' or material_url ~ '^https://[^[:space:]]+$')),
 notes text not null default '' check(length(notes)<=2000),
 revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 unique(organization_id,company_id),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id) on delete restrict,
 foreign key(organization_id,created_by) references public.memberships(organization_id,profile_id) on delete restrict,
 foreign key(organization_id,updated_by) references public.memberships(organization_id,profile_id) on delete restrict,
 check(monthly_quota is null or length(btrim(quota_notes))>0)
);
create table public.content_posts (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete restrict,
 company_id uuid not null,
 created_by uuid not null default auth.uid(),
 updated_by uuid not null default auth.uid(),
 source_key text check(source_key is null or length(btrim(source_key)) between 1 and 200),
 title text not null check(length(btrim(title)) between 1 and 200),
 pillar text not null default '' check(length(pillar)<=200),
 channel text not null check(channel in ('instagram_facebook','instagram','facebook','linkedin','tiktok','other')),
 format text not null check(format in ('image','carousel','reel','story','other')),
 is_adaptation boolean not null default false,
 scheduled_on date,
 scheduled_time text not null default '18:00' check(scheduled_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 caption text not null default '' check(length(caption)<=3500),
 cta text not null default '' check(length(cta)<=500),
 requirements text not null default '' check(length(requirements)<=2000),
 source_url text not null default '' check(length(source_url)<=1000 and(source_url='' or source_url ~ '^https://[^[:space:]]+$')),
 canva_url text not null default '' check(length(canva_url)<=1000 and(canva_url='' or canva_url ~ '^https://[^[:space:]]+$')),
 stage text not null default 'draft' check(stage in ('draft','review','waiting','approved','published','cancelled')),
 review_ref text not null default '' check(length(review_ref)<=500),
 approval_ref text not null default '' check(length(approval_ref)<=500),
 rights_status text not null default 'pending' check(rights_status in ('pending','confirmed')),
 rights_ref text not null default '' check(length(rights_ref)<=500),
 published_on date,
 publication_url text not null default '' check(length(publication_url)<=1000 and(publication_url='' or publication_url ~ '^https://[^[:space:]]+$')),
 reach integer check(reach>=0),
 engagement integer check(engagement>=0),
 clicks integer check(clicks>=0),
 leads integer check(leads>=0),
 metrics_source text not null default '' check(length(metrics_source)<=500),
 revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id) on delete restrict,
 foreign key(organization_id,created_by) references public.memberships(organization_id,profile_id) on delete restrict,
 foreign key(organization_id,updated_by) references public.memberships(organization_id,profile_id) on delete restrict,
 unique(organization_id,source_key),
 check(stage <> 'waiting' or length(btrim(review_ref))>0),
 check(rights_status <> 'confirmed' or length(btrim(rights_ref))>0),
 check(stage not in ('approved','published') or (length(btrim(approval_ref))>0 and rights_status='confirmed' and length(btrim(rights_ref))>0)),
 check((stage='published' and published_on is not null and length(btrim(publication_url))>0) or (stage<>'published' and published_on is null and publication_url='')),
 check((reach is null and engagement is null and clicks is null and leads is null) or (stage='published' and length(btrim(metrics_source))>0))
);
create index content_posts_calendar_idx on public.content_posts(organization_id,company_id,scheduled_on,scheduled_time);
create index content_posts_review_idx on public.content_posts(organization_id,stage,scheduled_on);
alter table public.content_strategies enable row level security;
alter table public.content_posts enable row level security;
-- No customer, seller, anon, service-role or public publishing grants; ordinary managers only.
revoke all on public.content_strategies,public.content_posts from public,anon,authenticated,service_role;
grant select on public.content_strategies,public.content_posts to authenticated;
grant insert(id,organization_id,company_id,created_by,updated_by,objective,audience,tone,pillars,monthly_quota,quota_notes,source_url,brand_url,material_url,notes) on public.content_strategies to authenticated;
grant insert(id,organization_id,company_id,created_by,updated_by,source_key,title,pillar,channel,format,is_adaptation,scheduled_on,scheduled_time,caption,cta,requirements,source_url,canva_url,stage,review_ref,approval_ref,rights_status,rights_ref,published_on,publication_url,reach,engagement,clicks,leads,metrics_source) on public.content_posts to authenticated;
grant update(objective,audience,tone,pillars,monthly_quota,quota_notes,source_url,brand_url,material_url,notes,revision,updated_by,updated_at) on public.content_strategies to authenticated;
grant update(title,pillar,channel,format,is_adaptation,scheduled_on,scheduled_time,caption,cta,requirements,source_url,canva_url,stage,review_ref,approval_ref,rights_status,rights_ref,published_on,publication_url,reach,engagement,clicks,leads,metrics_source,revision,updated_by,updated_at) on public.content_posts to authenticated;
create policy content_strategies_read on public.content_strategies for select to authenticated using(gh_private.active_member(organization_id) and gh_private.has_permission(organization_id,'management.read'));
create policy content_strategies_insert on public.content_strategies for insert to authenticated with check(gh_private.active_member(organization_id) and gh_private.has_permission(organization_id,'management.read') and gh_private.has_permission(organization_id,'management.write') and created_by=(select auth.uid()) and updated_by=(select auth.uid()));
create policy content_strategies_update on public.content_strategies for update to authenticated using(gh_private.active_member(organization_id) and gh_private.has_permission(organization_id,'management.read') and gh_private.has_permission(organization_id,'management.write')) with check(gh_private.active_member(organization_id) and gh_private.has_permission(organization_id,'management.read') and gh_private.has_permission(organization_id,'management.write') and updated_by=(select auth.uid()));
create policy content_posts_read on public.content_posts for select to authenticated using(gh_private.active_member(organization_id) and gh_private.has_permission(organization_id,'management.read'));
create policy content_posts_insert on public.content_posts for insert to authenticated with check(gh_private.active_member(organization_id) and gh_private.has_permission(organization_id,'management.read') and gh_private.has_permission(organization_id,'management.write') and created_by=(select auth.uid()) and updated_by=(select auth.uid()));
create policy content_posts_update on public.content_posts for update to authenticated using(gh_private.active_member(organization_id) and gh_private.has_permission(organization_id,'management.read') and gh_private.has_permission(organization_id,'management.write')) with check(gh_private.active_member(organization_id) and gh_private.has_permission(organization_id,'management.read') and gh_private.has_permission(organization_id,'management.write') and updated_by=(select auth.uid()));
-- A recorded publication is evidence, not an editable draft. A new copy/version is required for content changes.
create function gh_private.gh_content_post_revision_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
declare content_changed boolean;
begin
 content_changed := (new.title,new.pillar,new.channel,new.format,new.is_adaptation,new.scheduled_on,new.scheduled_time,new.caption,new.cta,new.requirements,new.source_url,new.canva_url)
   is distinct from (old.title,old.pillar,old.channel,old.format,old.is_adaptation,old.scheduled_on,old.scheduled_time,old.caption,old.cta,old.requirements,old.source_url,old.canva_url);
 if old.stage='published' and (content_changed or (new.stage,new.review_ref,new.approval_ref,new.rights_status,new.rights_ref,new.published_on,new.publication_url) is distinct from (old.stage,old.review_ref,old.approval_ref,old.rights_status,old.rights_ref,old.published_on,old.publication_url)) then
   raise exception 'Recorded publication evidence is immutable; create a new draft' using errcode='23514';
 end if;
 if old.stage in ('approved','waiting') and content_changed and new.stage not in ('draft','review') then
   raise exception 'Changed content requires renewed approval' using errcode='23514';
 end if;
 new.revision:=old.revision+1; new.updated_at:=clock_timestamp();
 return new;
end $$;
revoke all on function gh_private.gh_content_post_revision_guard() from public,anon,authenticated,service_role;
create trigger content_post_revision_guard before update on public.content_posts for each row execute function gh_private.gh_content_post_revision_guard();
commit;
