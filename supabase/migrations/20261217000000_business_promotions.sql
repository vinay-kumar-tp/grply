-- Phase 6A: Community Business Promotions (B2B2C, community-admin-approved)
-- ---------------------------------------------------------------------------
-- 1. Configurable categories (with standard / regulated / prohibited review
--    levels) and audience segments.
-- 2. Business profiles owned by signed-up users (sample businesses for demo).
-- 3. Promotion campaigns with independent per-community approval records.
-- 4. Member promotion preferences (explicit opt-out) and per-campaign hides.
-- 5. Deterministic, explainable matching (explicit profile interests,
--    community-level audience segments, and optional geography; NEVER private
--    requests, replies, WhatsApp chats, connections, or sensitive data).
-- 6. Daily frequency caps + deduplicated impressions + click tracking +
--    aggregate-only business analytics (no member identity ever exposed).
-- ---------------------------------------------------------------------------

-- Categories & Audience Segments --------------------------------------------

create table public.business_categories (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  label text not null check (char_length(label) between 2 and 60),
  review_level text not null default 'standard'
    check (review_level in ('standard', 'regulated', 'prohibited')),
  policy_note text check (char_length(policy_note) <= 300),
  sort_order smallint not null default 50,
  is_active boolean not null default true
);

insert into public.business_categories (slug, label, review_level, policy_note, sort_order) values
  ('education',             'Education',              'standard',   null, 1),
  ('food-beverages',        'Food and beverages',     'standard',   null, 2),
  ('fashion-retail',        'Fashion and retail',     'standard',   null, 3),
  ('home-services',         'Home services',          'standard',   null, 4),
  ('healthcare',            'Healthcare',             'regulated',  'Healthcare, clinics, and medicines require additional community admin review. Admin approval is not medical or regulatory certification.', 5),
  ('technology',            'Technology',             'standard',   null, 6),
  ('real-estate',           'Real estate',            'standard',   null, 7),
  ('fitness-sports',        'Fitness and sports',     'standard',   null, 8),
  ('financial-services',    'Financial services',     'regulated',  'Financial, insurance, and investment services require additional community admin review. Admin approval is not financial or regulatory certification.', 9),
  ('professional-services', 'Professional services',  'standard',   null, 10),
  ('travel-hospitality',    'Travel and hospitality', 'standard',   null, 11),
  ('automotive',            'Automotive',             'standard',   null, 12),
  ('other',                 'Other',                  'standard',   null, 99),
  ('restricted-prohibited', 'Restricted or prohibited promotions', 'prohibited', 'Illegal, fraudulent, misleading, or prohibited promotions are not permitted on GRPLY.', 100)
on conflict (slug) do nothing;

create table public.audience_segments (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  label text not null check (char_length(label) between 2 and 60),
  description text check (char_length(description) <= 200),
  sort_order smallint not null default 50,
  is_active boolean not null default true
);

insert into public.audience_segments (slug, label, description, sort_order) values
  ('residents',              'Residents',              'People living in residential communities and neighbourhoods', 1),
  ('parents',                'Parents',                'Families looking for kids, school, and home support', 2),
  ('students',               'Students',               'College and school learners', 3),
  ('professionals',          'Professionals',          'Working professionals and specialists', 4),
  ('entrepreneurs',          'Entrepreneurs',          'Founders, freelancers, and small business owners', 5),
  ('technology-enthusiasts', 'Technology enthusiasts', 'People interested in software, gadgets, and tech', 6),
  ('fitness-enthusiasts',    'Fitness enthusiasts',    'People interested in yoga, sports, and wellness', 7)
on conflict (slug) do nothing;

-- Community-level promotion configuration -----------------------------------

create table public.community_promotion_configs (
  community_id uuid primary key references public.communities (id) on delete cascade,
  default_audience_segments text[] not null default array['residents']::text[],
  allowed_categories text[],
  max_impressions_per_day smallint not null default 2 check (max_impressions_per_day between 0 and 10),
  max_campaign_impressions_per_day smallint not null default 1 check (max_campaign_impressions_per_day between 0 and 5),
  min_organic_gap smallint not null default 5 check (min_organic_gap between 1 and 20),
  updated_at timestamptz not null default now()
);

create trigger community_promotion_configs_updated_at
  before update on public.community_promotion_configs
  for each row execute function private.set_updated_at();

-- Business profiles ---------------------------------------------------------

create table public.business_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  logo_url text check (logo_url is null or (char_length(logo_url) <= 500 and logo_url ~ '^https?://')),
  description text not null check (char_length(btrim(description)) between 10 and 600),
  primary_category text not null references public.business_categories (slug),
  subcategory text check (subcategory is null or char_length(btrim(subcategory)) <= 60),
  products_services text not null check (char_length(btrim(products_services)) between 2 and 300),
  location text not null check (char_length(btrim(location)) between 2 and 100),
  service_areas text[] not null default '{}'::text[],
  website_url text check (website_url is null or (char_length(website_url) <= 500 and website_url ~ '^https?://')),
  enquiry_method public.contact_method,
  enquiry_value text check (enquiry_value is null or char_length(btrim(enquiry_value)) between 3 and 120),
  is_active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index business_profiles_owner_idx on public.business_profiles (owner_id);

create trigger business_profiles_updated_at
  before update on public.business_profiles
  for each row execute function private.set_updated_at();

-- Promotion campaigns -------------------------------------------------------

create table public.promotion_campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business_profiles (id) on delete cascade,
  internal_name text not null check (char_length(btrim(internal_name)) between 2 and 80),
  headline text not null check (char_length(btrim(headline)) between 4 and 100),
  description text not null check (char_length(btrim(description)) between 10 and 500),
  creative_url text check (creative_url is null or (char_length(creative_url) <= 500 and creative_url ~ '^https?://')),
  promoted_item text not null check (char_length(btrim(promoted_item)) between 2 and 120),
  primary_category text not null references public.business_categories (slug),
  subcategory text check (subcategory is null or char_length(btrim(subcategory)) <= 60),
  audience_segments text[] not null default '{}'::text[],
  interest_tags text[] not null default '{}'::text[],
  geo_targeting text[] not null default '{}'::text[],
  requires_geo_match boolean not null default false,
  service_area text check (service_area is null or char_length(btrim(service_area)) <= 80),
  offer_text text check (offer_text is null or char_length(btrim(offer_text)) <= 100),
  start_date date not null,
  end_date date not null,
  destination_type text not null check (destination_type in ('website', 'product_page', 'enquiry')),
  destination_url text not null check (
    char_length(destination_url) between 4 and 500
    and destination_url ~ '^(https?://|mailto:|tel:)'
  ),
  status text not null default 'draft' check (
    status in ('draft', 'submitted', 'approved', 'rejected', 'active', 'paused', 'completed', 'revoked')
  ),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index promotion_campaigns_business_idx on public.promotion_campaigns (business_id);
create index promotion_campaigns_status_dates_idx on public.promotion_campaigns (status, start_date, end_date);

create trigger promotion_campaigns_updated_at
  before update on public.promotion_campaigns
  for each row execute function private.set_updated_at();

-- Reject prohibited categories at the database layer.
create function private.enforce_campaign_category() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_level text;
begin
  select review_level into v_level from public.business_categories where slug = new.primary_category;
  if v_level = 'prohibited' then
    raise exception 'prohibited_category' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger promotion_campaigns_category_check
  before insert or update of primary_category on public.promotion_campaigns
  for each row execute function private.enforce_campaign_category();

-- Independent per-community approval records --------------------------------

create table public.campaign_community_approvals (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.promotion_campaigns (id) on delete cascade,
  community_id uuid not null references public.communities (id) on delete cascade,
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'rejected', 'changes_requested', 'paused', 'revoked')
  ),
  relevance_reason text check (relevance_reason is null or char_length(btrim(relevance_reason)) <= 300),
  decision_reason text check (decision_reason is null or char_length(btrim(decision_reason)) <= 300),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, community_id)
);

create index cca_community_status_idx on public.campaign_community_approvals (community_id, status);
create index cca_campaign_idx on public.campaign_community_approvals (campaign_id);

create trigger cca_updated_at
  before update on public.campaign_community_approvals
  for each row execute function private.set_updated_at();

-- Member promotion preferences & dismissals ---------------------------------

create table public.member_promotion_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  promotions_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger member_promotion_preferences_updated_at
  before update on public.member_promotion_preferences
  for each row execute function private.set_updated_at();

create table public.member_campaign_dismissals (
  user_id uuid not null references public.profiles (id) on delete cascade,
  campaign_id uuid not null references public.promotion_campaigns (id) on delete cascade,
  reason text not null check (reason in ('hidden', 'not_interested')),
  created_at timestamptz not null default now(),
  primary key (user_id, campaign_id)
);

-- Impressions & Clicks (write via RPCs; aggregate-only read for businesses) --

create table public.promotion_impressions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.promotion_campaigns (id) on delete cascade,
  community_id uuid not null references public.communities (id) on delete cascade,
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  impression_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (viewer_id, campaign_id, impression_date)
);

create index promo_impressions_viewer_date_idx on public.promotion_impressions (viewer_id, impression_date);
create index promo_impressions_campaign_comm_idx on public.promotion_impressions (campaign_id, community_id, is_demo);

create table public.promotion_clicks (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.promotion_campaigns (id) on delete cascade,
  community_id uuid not null references public.communities (id) on delete cascade,
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index promo_clicks_campaign_comm_idx on public.promotion_clicks (campaign_id, community_id, is_demo);

-- RLS & Grants --------------------------------------------------------------

alter table public.business_categories enable row level security;
alter table public.audience_segments enable row level security;
alter table public.community_promotion_configs enable row level security;
alter table public.business_profiles enable row level security;
alter table public.promotion_campaigns enable row level security;
alter table public.campaign_community_approvals enable row level security;
alter table public.member_promotion_preferences enable row level security;
alter table public.member_campaign_dismissals enable row level security;
alter table public.promotion_impressions enable row level security;
alter table public.promotion_clicks enable row level security;

revoke all on
  public.business_categories,
  public.audience_segments,
  public.community_promotion_configs,
  public.business_profiles,
  public.promotion_campaigns,
  public.campaign_community_approvals,
  public.member_promotion_preferences,
  public.member_campaign_dismissals,
  public.promotion_impressions,
  public.promotion_clicks
from anon, authenticated;

-- Helper: does the caller own this business?
create function private.owns_business(p_business uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.business_profiles b
    where b.id = p_business and b.owner_id = auth.uid()
  );
$$;

-- Helper: is this business visible to an admin of a community via a campaign?
create function private.admin_sees_business(p_business uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.promotion_campaigns pc
    join public.campaign_community_approvals cca on cca.campaign_id = pc.id
    where pc.business_id = p_business
      and private.is_community_admin(cca.community_id)
  );
$$;

-- Helper: is this campaign visible to an admin via an approval record?
create function private.admin_sees_campaign(p_campaign uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.campaign_community_approvals cca
    where cca.campaign_id = p_campaign
      and private.is_community_admin(cca.community_id)
  );
$$;

-- Reference tables: readable by signed-in users
grant select on public.business_categories to authenticated;
create policy "business categories readable" on public.business_categories
  for select to authenticated using (true);

grant select on public.audience_segments to authenticated;
create policy "audience segments readable" on public.audience_segments
  for select to authenticated using (true);

-- Community promotion configs
grant select, insert on public.community_promotion_configs to authenticated;
grant update (default_audience_segments, allowed_categories, max_impressions_per_day, max_campaign_impressions_per_day, min_organic_gap)
  on public.community_promotion_configs to authenticated;
create policy "members see community promo config" on public.community_promotion_configs
  for select to authenticated using (private.is_member(community_id));
create policy "admins insert community promo config" on public.community_promotion_configs
  for insert to authenticated with check (private.is_community_admin(community_id));
create policy "admins update community promo config" on public.community_promotion_configs
  for update to authenticated
  using (private.is_community_admin(community_id))
  with check (private.is_community_admin(community_id));

-- Business profiles: owners manage their own non-sample profiles; community
-- admins can view businesses targeting their community.
grant select, insert on public.business_profiles to authenticated;
grant update (name, logo_url, description, primary_category, subcategory, products_services, location, service_areas, website_url, enquiry_method, enquiry_value, is_active)
  on public.business_profiles to authenticated;
create policy "owners and reviewing admins see business" on public.business_profiles
  for select to authenticated
  using (owner_id = auth.uid() or private.admin_sees_business(id));
create policy "signed-up users create own business" on public.business_profiles
  for insert to authenticated
  with check (owner_id = auth.uid() and not is_sample and not private.is_guest(auth.uid()));
create policy "owners update own business" on public.business_profiles
  for update to authenticated
  using (owner_id = auth.uid() and not is_sample)
  with check (owner_id = auth.uid() and not is_sample);

-- Promotion campaigns: owners manage their own; reviewing admins can read.
grant select, insert on public.promotion_campaigns to authenticated;
grant update (internal_name, headline, description, creative_url, promoted_item, primary_category, subcategory, audience_segments, interest_tags, geo_targeting, requires_geo_match, service_area, offer_text, start_date, end_date, destination_type, destination_url, status)
  on public.promotion_campaigns to authenticated;
create policy "owners and reviewing admins see campaign" on public.promotion_campaigns
  for select to authenticated
  using (private.owns_business(business_id) or private.admin_sees_campaign(id));
create policy "owners create own campaign" on public.promotion_campaigns
  for insert to authenticated
  with check (private.owns_business(business_id) and not is_sample and not private.is_guest(auth.uid()));
create policy "owners update own campaign" on public.promotion_campaigns
  for update to authenticated
  using (private.owns_business(business_id) and not is_sample)
  with check (private.owns_business(business_id) and not is_sample);

-- Community approvals: business owners can submit (insert pending) for real
-- communities; admins review through review_campaign_approval() RPC.
grant select, insert on public.campaign_community_approvals to authenticated;
create policy "owners and community admins see approvals" on public.campaign_community_approvals
  for select to authenticated
  using (
    private.is_community_admin(community_id)
    or exists (
      select 1 from public.promotion_campaigns pc
      where pc.id = campaign_id and private.owns_business(pc.business_id)
    )
  );
create policy "owners submit campaign to real community" on public.campaign_community_approvals
  for insert to authenticated
  with check (
    status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and exists (
      select 1 from public.promotion_campaigns pc
      join public.communities c on c.id = community_id
      where pc.id = campaign_id
        and private.owns_business(pc.business_id)
        and not pc.is_sample
        and not c.is_sample
    )
  );

-- Member promotion preferences: own row only.
grant select, insert on public.member_promotion_preferences to authenticated;
grant update (promotions_enabled) on public.member_promotion_preferences to authenticated;
create policy "own promo preferences select" on public.member_promotion_preferences
  for select to authenticated using (user_id = auth.uid());
create policy "own promo preferences insert" on public.member_promotion_preferences
  for insert to authenticated with check (user_id = auth.uid());
create policy "own promo preferences update" on public.member_promotion_preferences
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Member campaign dismissals: own row only.
grant select, insert, delete on public.member_campaign_dismissals to authenticated;
create policy "own dismissals select" on public.member_campaign_dismissals
  for select to authenticated using (user_id = auth.uid());
create policy "own dismissals insert" on public.member_campaign_dismissals
  for insert to authenticated with check (user_id = auth.uid());
create policy "own dismissals delete" on public.member_campaign_dismissals
  for delete to authenticated using (user_id = auth.uid());

-- RPC: Admin review action --------------------------------------------------

create function public.review_campaign_approval(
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

  -- If the campaign was awaiting review ('submitted') and a community approves it,
  -- mark the campaign 'active' so it can serve in approved communities within dates.
  if v_new_status = 'approved' then
    update public.promotion_campaigns
    set status = 'active'
    where id = v_row.campaign_id and status in ('submitted', 'approved');
  end if;

  return v_new_status;
end;
$$;

-- RPC: Admin list of promotions for their community -------------------------

create function public.community_promotion_reviews(p_community uuid)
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
  where cca.community_id = p_community
    and private.is_community_admin(p_community)
  order by (cca.status = 'pending') desc, cca.updated_at desc, cca.id;
$$;

-- RPC: Deterministic, privacy-preserving Home feed matching -----------------

create function public.eligible_home_promotions(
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
  with ctx as (
    select
      auth.uid() as me,
      coalesce(p_today, (now() at time zone 'Asia/Kolkata')::date) as today,
      c.is_sample as comm_sample,
      lower(coalesce(c.locality, '')) as comm_locality,
      lower(coalesce(c.city, '')) as comm_city,
      lower(coalesce(p.locality, '')) as my_locality,
      coalesce((select mpp.promotions_enabled from public.member_promotion_preferences mpp where mpp.user_id = auth.uid()), true) as prefs_enabled,
      coalesce(cfg.default_audience_segments, array['residents']::text[]) as comm_segments,
      cfg.allowed_categories as allowed_categories,
      coalesce(cfg.max_impressions_per_day, 2) as max_daily,
      coalesce(cfg.max_campaign_impressions_per_day, 1) as max_campaign_daily
    from public.communities c
    join public.profiles p on p.id = auth.uid()
    left join public.community_promotion_configs cfg on cfg.community_id = c.id
    where c.id = p_community
      and private.is_member(p_community)
      and c.is_sample = private.is_guest(auth.uid())
  ),
  daily_count as (
    select count(*)::integer as n
    from public.promotion_impressions pi, ctx
    where pi.viewer_id = ctx.me and pi.impression_date = ctx.today
  ),
  my_signals as (
    select
      array_remove(array_agg(distinct lower(btrim(o.label))), null) as labels,
      array_remove(array_agg(distinct o.category_slug), null) as cat_slugs
    from public.offerings o, ctx
    where o.user_id = ctx.me and o.is_active
  ),
  candidates as (
    select
      pc.*,
      bp.name as b_name,
      bp.logo_url as b_logo,
      bp.is_sample as b_sample,
      bc.label as c_label,
      (
        select tag from unnest(pc.interest_tags) as tag
        where exists (
          select 1 from unnest(coalesce(ms.labels, '{}'::text[])) as lbl
          where lbl like '%' || lower(tag) || '%' or lower(tag) like '%' || lbl || '%'
        )
        limit 1
      ) as matched_interest,
      (
        select seg from unnest(pc.audience_segments) as seg
        where seg = any(ctx.comm_segments)
        limit 1
      ) as matched_segment
    from ctx
    cross join daily_count dc
    cross join my_signals ms
    join public.campaign_community_approvals cca on cca.community_id = p_community and cca.status = 'approved'
    join public.promotion_campaigns pc on pc.id = cca.campaign_id
    join public.business_profiles bp on bp.id = pc.business_id
    join public.business_categories bc on bc.slug = pc.primary_category
    where ctx.prefs_enabled = true
      and dc.n < ctx.max_daily
      and pc.status in ('approved', 'active')
      and ctx.today between pc.start_date and pc.end_date
      and bp.is_active = true
      and pc.is_sample = ctx.comm_sample
      and bp.is_sample = ctx.comm_sample
      and bc.review_level <> 'prohibited'
      and bc.is_active = true
      and (ctx.allowed_categories is null or pc.primary_category = any(ctx.allowed_categories))
      and not exists (
        select 1 from public.member_campaign_dismissals d
        where d.user_id = ctx.me and d.campaign_id = pc.id
      )
      and (
        select count(*)::integer from public.promotion_impressions pi
        where pi.viewer_id = ctx.me and pi.campaign_id = pc.id and pi.impression_date = ctx.today
      ) < ctx.max_campaign_daily
      -- Geographic eligibility when required
      and (
        (not pc.requires_geo_match and cardinality(pc.geo_targeting) = 0)
        or exists (
          select 1 from unnest(pc.geo_targeting) as g
          where (ctx.my_locality <> '' and ctx.my_locality like '%' || lower(g) || '%')
             or (ctx.comm_locality <> '' and ctx.comm_locality like '%' || lower(g) || '%')
             or (ctx.comm_city <> '' and ctx.comm_city like '%' || lower(g) || '%')
        )
      )
  )
  select
    c.id,
    c.business_id,
    c.b_name,
    c.b_logo,
    c.headline,
    c.description,
    c.creative_url,
    c.promoted_item,
    c.primary_category,
    c.c_label,
    c.offer_text,
    c.service_area,
    c.destination_type,
    c.destination_url,
    case
      when c.matched_interest is not null then 'Matches your profile interest: ' || initcap(c.matched_interest)
      else 'Relevant to ' || coalesce((select s.label from public.audience_segments s where s.slug = c.matched_segment), initcap(c.matched_segment)) || ' in this community'
    end as match_reason,
    c.b_sample
  from candidates c
  where c.matched_interest is not null or c.matched_segment is not null
  order by (c.matched_interest is not null) desc, c.created_at desc, c.id
  limit 2;
$$;

-- RPC: Record deduplicated impression (max 1 per campaign/member/day) -----

create function public.record_promotion_impression(
  p_campaign uuid,
  p_community uuid,
  p_today date default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_today date := coalesce(p_today, (now() at time zone 'Asia/Kolkata')::date);
  v_demo boolean;
  v_eligible boolean;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.is_member(p_community) then return false; end if;

  select exists (
    select 1 from public.eligible_home_promotions(p_community, v_today) e
    where e.campaign_id = p_campaign
  ) into v_eligible;
  if not v_eligible then return false; end if;

  select (c.is_sample or private.is_guest(v_me)) into v_demo
  from public.communities c where c.id = p_community;

  insert into public.promotion_impressions (campaign_id, community_id, viewer_id, impression_date, is_demo)
  values (p_campaign, p_community, v_me, v_today, coalesce(v_demo, false))
  on conflict (viewer_id, campaign_id, impression_date) do nothing;

  return true;
end;
$$;

-- RPC: Record click and return validated destination URL -------------------

create function public.record_promotion_click(
  p_campaign uuid,
  p_community uuid
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_url text;
  v_demo boolean;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.is_member(p_community) then raise exception 'not_found' using errcode = 'P0001'; end if;

  select pc.destination_url, (c.is_sample or private.is_guest(v_me))
  into v_url, v_demo
  from public.promotion_campaigns pc
  join public.business_profiles bp on bp.id = pc.business_id
  join public.campaign_community_approvals cca on cca.campaign_id = pc.id and cca.community_id = p_community
  join public.communities c on c.id = p_community
  where pc.id = p_campaign
    and cca.status = 'approved'
    and pc.status in ('approved', 'active')
    and bp.is_active = true
    and v_today between pc.start_date and pc.end_date
    and pc.is_sample = c.is_sample
    and c.is_sample = private.is_guest(v_me);

  if v_url is null or v_url !~ '^(https?://|mailto:|tel:)' then
    raise exception 'invalid_destination' using errcode = 'P0001';
  end if;

  insert into public.promotion_clicks (campaign_id, community_id, viewer_id, is_demo)
  values (p_campaign, p_community, v_me, coalesce(v_demo, false));

  return v_url;
end;
$$;

-- RPC: Aggregate-only business analytics (no member identity ever exposed) --

create function public.business_campaign_analytics(p_business uuid)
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
    (pc.is_sample or c.is_sample) as is_demo,
    coalesce((
      select count(*) from public.promotion_impressions pi
      where pi.campaign_id = pc.id and pi.community_id = c.id and pi.is_demo = (pc.is_sample or c.is_sample)
    ), 0)::bigint as impressions,
    coalesce((
      select count(*) from public.promotion_clicks pk
      where pk.campaign_id = pc.id and pk.community_id = c.id and pk.is_demo = (pc.is_sample or c.is_sample)
    ), 0)::bigint as clicks
  from public.business_profiles bp
  join public.promotion_campaigns pc on pc.business_id = bp.id
  left join public.campaign_community_approvals cca on cca.campaign_id = pc.id
  left join public.communities c on c.id = cca.community_id
  where bp.id = p_business
    and bp.owner_id = auth.uid()
  order by pc.created_at desc, c.name nulls last;
$$;

-- Function privileges -------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
revoke execute on function private.reinstate_member(uuid, uuid) from authenticated;
