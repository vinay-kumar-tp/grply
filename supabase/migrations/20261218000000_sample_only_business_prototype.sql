-- Keep the business prototype on fictional sample communities and campaigns.

create policy "business workspace sees sample community metadata" on public.communities
  for select to authenticated
  using (is_sample and not private.is_guest(auth.uid()));

create function private.owns_sample_business(p_business uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.business_profiles b
    where b.id = p_business
      and b.owner_id = auth.uid()
      and b.is_sample
  );
$$;
grant execute on function private.owns_sample_business(uuid) to authenticated;

create or replace function private.admin_sees_business(p_business uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.promotion_campaigns pc
    join public.business_profiles bp on bp.id = pc.business_id
    join public.campaign_community_approvals cca on cca.campaign_id = pc.id
    join public.communities c on c.id = cca.community_id
    where pc.business_id = p_business
      and pc.is_sample
      and bp.is_sample
      and c.is_sample
      and private.is_community_admin(cca.community_id)
  );
$$;

create or replace function private.admin_sees_campaign(p_campaign uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.campaign_community_approvals cca
    join public.promotion_campaigns pc on pc.id = cca.campaign_id
    join public.business_profiles bp on bp.id = pc.business_id
    join public.communities c on c.id = cca.community_id
    where cca.campaign_id = p_campaign
      and pc.is_sample
      and bp.is_sample
      and c.is_sample
      and private.is_community_admin(cca.community_id)
  );
$$;

drop policy "admins insert community promo config" on public.community_promotion_configs;
create policy "admins insert sample community promo config" on public.community_promotion_configs
  for insert to authenticated
  with check (
    private.is_community_admin(community_id)
    and exists (select 1 from public.communities c where c.id = community_id and c.is_sample)
  );

drop policy "admins update community promo config" on public.community_promotion_configs;
create policy "admins update sample community promo config" on public.community_promotion_configs
  for update to authenticated
  using (
    private.is_community_admin(community_id)
    and exists (select 1 from public.communities c where c.id = community_id and c.is_sample)
  )
  with check (
    private.is_community_admin(community_id)
    and exists (select 1 from public.communities c where c.id = community_id and c.is_sample)
  );

drop policy "signed-up users create own business" on public.business_profiles;
create policy "signed-up users create sample business" on public.business_profiles
  for insert to authenticated
  with check (owner_id = auth.uid() and is_sample and not private.is_guest(auth.uid()));

drop policy "owners update own business" on public.business_profiles;
create policy "owners update own sample business" on public.business_profiles
  for update to authenticated
  using (owner_id = auth.uid() and is_sample)
  with check (owner_id = auth.uid() and is_sample);

drop policy "owners create own campaign" on public.promotion_campaigns;
create policy "owners create sample campaign" on public.promotion_campaigns
  for insert to authenticated
  with check (
    private.owns_sample_business(business_id)
    and is_sample
    and not private.is_guest(auth.uid())
  );

drop policy "owners update own campaign" on public.promotion_campaigns;
create policy "owners update own sample campaign" on public.promotion_campaigns
  for update to authenticated
  using (private.owns_sample_business(business_id) and is_sample)
  with check (private.owns_sample_business(business_id) and is_sample);

drop policy "owners and community admins see approvals" on public.campaign_community_approvals;
create policy "owners and sample admins see approvals" on public.campaign_community_approvals
  for select to authenticated
  using (
    exists (
      select 1
      from public.promotion_campaigns pc
      where pc.id = campaign_id
        and private.owns_business(pc.business_id)
    )
    or (
      private.is_community_admin(community_id)
      and exists (
        select 1
        from public.promotion_campaigns pc
        join public.communities c on c.id = community_id
        where pc.id = campaign_id
          and pc.is_sample
          and c.is_sample
      )
    )
  );

drop policy "owners submit campaign to real community" on public.campaign_community_approvals;
create policy "owners submit sample campaign to sample community" on public.campaign_community_approvals
  for insert to authenticated
  with check (
    status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and exists (
      select 1
      from public.promotion_campaigns pc
      join public.communities c on c.id = community_id
      where pc.id = campaign_id
        and private.owns_sample_business(pc.business_id)
        and pc.is_sample
        and c.is_sample
    )
  );

create or replace function public.review_campaign_approval(
  p_approval uuid,
  p_decision text,
  p_reason text default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_row public.campaign_community_approvals;
  v_new_status text;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_category_level text;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if private.is_guest(v_me) then raise exception 'not_allowed' using errcode = 'P0001'; end if;

  select * into v_row from public.campaign_community_approvals where id = p_approval for update;
  if not found or not private.is_community_admin(v_row.community_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.promotion_campaigns pc
    join public.business_profiles bp on bp.id = pc.business_id
    join public.communities c on c.id = v_row.community_id
    where pc.id = v_row.campaign_id
      and pc.is_sample
      and bp.is_sample
      and c.is_sample
  ) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  select bc.review_level into v_category_level
  from public.promotion_campaigns pc
  join public.business_categories bc on bc.slug = pc.primary_category
  where pc.id = v_row.campaign_id;

  if v_category_level = 'prohibited' and p_decision = 'approve' then
    raise exception 'prohibited_category' using errcode = 'P0001';
  end if;

  v_new_status := case p_decision
    when 'approve' then 'approved'
    when 'reject' then 'rejected'
    when 'request_changes' then 'changes_requested'
    when 'pause' then 'paused'
    when 'revoke' then 'revoked'
    else null
  end;
  if v_new_status is null then
    raise exception 'bad_decision' using errcode = 'P0001';
  end if;

  if v_new_status in ('rejected', 'changes_requested', 'revoked') and v_reason is null then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;

  update public.campaign_community_approvals
  set status = v_new_status,
      decision_reason = v_reason,
      reviewed_by = v_me,
      reviewed_at = now()
  where id = p_approval;

  if v_new_status = 'approved' then
    update public.promotion_campaigns
    set status = 'active'
    where id = v_row.campaign_id and status in ('submitted', 'approved');
  end if;

  return v_new_status;
end;
$$;

create or replace function public.community_promotion_reviews(p_community uuid)
returns table (
  approval_id uuid,
  approval_status text,
  relevance_reason text,
  decision_reason text,
  reviewed_at timestamptz,
  campaign_id uuid,
  campaign_status text,
  internal_name text,
  headline text,
  description text,
  creative_url text,
  promoted_item text,
  primary_category text,
  category_label text,
  category_review_level text,
  category_policy_note text,
  subcategory text,
  audience_segments text[],
  interest_tags text[],
  geo_targeting text[],
  requires_geo_match boolean,
  service_area text,
  offer_text text,
  start_date date,
  end_date date,
  destination_type text,
  destination_url text,
  business_id uuid,
  business_name text,
  business_logo_url text,
  business_description text,
  business_location text,
  business_service_areas text[],
  business_products_services text,
  business_website_url text,
  business_is_sample boolean
)
language sql stable security definer set search_path = '' as $$
  select
    cca.id,
    cca.status,
    cca.relevance_reason,
    cca.decision_reason,
    cca.reviewed_at,
    pc.id,
    pc.status,
    pc.internal_name,
    pc.headline,
    pc.description,
    pc.creative_url,
    pc.promoted_item,
    pc.primary_category,
    bc.label,
    bc.review_level,
    bc.policy_note,
    pc.subcategory,
    pc.audience_segments,
    pc.interest_tags,
    pc.geo_targeting,
    pc.requires_geo_match,
    pc.service_area,
    pc.offer_text,
    pc.start_date,
    pc.end_date,
    pc.destination_type,
    pc.destination_url,
    bp.id,
    bp.name,
    bp.logo_url,
    bp.description,
    bp.location,
    bp.service_areas,
    bp.products_services,
    bp.website_url,
    bp.is_sample
  from public.campaign_community_approvals cca
  join public.promotion_campaigns pc on pc.id = cca.campaign_id
  join public.business_profiles bp on bp.id = pc.business_id
  join public.business_categories bc on bc.slug = pc.primary_category
  join public.communities c on c.id = cca.community_id
  where cca.community_id = p_community
    and private.is_community_admin(p_community)
    and c.is_sample
    and pc.is_sample
    and bp.is_sample
  order by (cca.status = 'pending') desc, cca.updated_at desc, cca.id;
$$;

create function public.eligible_sample_home_promotions(
  p_community uuid,
  p_today date default null
)
returns table (
  campaign_id uuid,
  business_id uuid,
  business_name text,
  business_logo_url text,
  headline text,
  description text,
  creative_url text,
  promoted_item text,
  category_slug text,
  category_label text,
  offer_text text,
  service_area text,
  destination_type text,
  destination_url text,
  match_reason text,
  is_sample boolean
)
language sql stable security definer set search_path = '' as $$
  select e.*
  from public.eligible_home_promotions(p_community, p_today) e
  where e.is_sample
    and exists (
      select 1 from public.communities c
      where c.id = p_community and c.is_sample
    );
$$;

revoke execute on function public.eligible_home_promotions(uuid, date) from public, anon, authenticated;
revoke execute on function public.eligible_sample_home_promotions(uuid, date) from public, anon;
grant execute on function public.eligible_sample_home_promotions(uuid, date) to authenticated;

create or replace function public.record_promotion_impression(
  p_campaign uuid,
  p_community uuid,
  p_today date default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_today date := coalesce(p_today, (now() at time zone 'Asia/Kolkata')::date);
  v_eligible boolean;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.is_member(p_community) then return false; end if;
  if not exists (
    select 1 from public.communities c
    where c.id = p_community and c.is_sample
  ) then return false; end if;
  if not exists (
    select 1
    from public.promotion_campaigns pc
    join public.business_profiles bp on bp.id = pc.business_id
    where pc.id = p_campaign and pc.is_sample and bp.is_sample
  ) then return false; end if;

  select exists (
    select 1 from public.eligible_home_promotions(p_community, v_today) e
    where e.campaign_id = p_campaign and e.is_sample
  ) into v_eligible;
  if not v_eligible then return false; end if;

  insert into public.promotion_impressions (campaign_id, community_id, viewer_id, impression_date, is_demo)
  values (p_campaign, p_community, v_me, v_today, true)
  on conflict (viewer_id, campaign_id, impression_date) do nothing;

  return true;
end;
$$;

create or replace function public.record_promotion_click(
  p_campaign uuid,
  p_community uuid
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_url text;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.is_member(p_community) then raise exception 'not_found' using errcode = 'P0001'; end if;

  select pc.destination_url
  into v_url
  from public.promotion_campaigns pc
  join public.business_profiles bp on bp.id = pc.business_id
  join public.campaign_community_approvals cca on cca.campaign_id = pc.id and cca.community_id = p_community
  join public.communities c on c.id = p_community
  where pc.id = p_campaign
    and pc.is_sample
    and bp.is_sample
    and c.is_sample
    and c.is_sample = private.is_guest(v_me)
    and cca.status = 'approved'
    and pc.status in ('approved', 'active')
    and bp.is_active = true
    and v_today between pc.start_date and pc.end_date;

  if v_url is null or v_url !~ '^(https?://|mailto:|tel:)' then
    raise exception 'invalid_destination' using errcode = 'P0001';
  end if;

  insert into public.promotion_clicks (campaign_id, community_id, viewer_id, is_demo)
  values (p_campaign, p_community, v_me, true);

  return v_url;
end;
$$;

create or replace function public.business_campaign_analytics(p_business uuid)
returns table (
  campaign_id uuid,
  internal_name text,
  headline text,
  campaign_status text,
  start_date date,
  end_date date,
  community_id uuid,
  community_name text,
  approval_status text,
  is_demo boolean,
  impressions bigint,
  clicks bigint
)
language sql stable security definer set search_path = '' as $$
  select
    pc.id,
    pc.internal_name,
    pc.headline,
    pc.status,
    pc.start_date,
    pc.end_date,
    c.id,
    c.name,
    cca.status,
    true,
    coalesce((
      select count(*) from public.promotion_impressions pi
      where pi.campaign_id = pc.id
        and pi.community_id = c.id
        and pi.is_demo
    ), 0)::bigint,
    coalesce((
      select count(*) from public.promotion_clicks pk
      where pk.campaign_id = pc.id
        and pk.community_id = c.id
        and pk.is_demo
    ), 0)::bigint
  from public.business_profiles bp
  join public.promotion_campaigns pc on pc.business_id = bp.id
  left join public.campaign_community_approvals cca on cca.campaign_id = pc.id
  left join public.communities c on c.id = cca.community_id
  where bp.id = p_business
    and bp.owner_id = auth.uid()
    and bp.is_sample
    and pc.is_sample
    and (c.id is null or c.is_sample)
  order by pc.created_at desc, c.name nulls last;
$$;
