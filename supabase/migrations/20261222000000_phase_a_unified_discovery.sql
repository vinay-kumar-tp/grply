-- Phase A: scope local search, keep provider offerings distinct from interests,
-- and allow only relevant sample promotions in unified search.

create or replace function public.search_people(
  p_groups text[],
  p_community uuid default null,
  p_limit integer default 50
)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  headline text,
  locality text,
  community_ids uuid[],
  is_sample boolean,
  name_terms text[],
  headline_terms text[],
  bio_terms text[],
  offering_terms text[],
  offering_id uuid,
  offering_kind public.offering_kind,
  offering_label text,
  offering_note text
)
language sql stable security invoker set search_path = '' as $$
  with groups as (
    select u.ord, string_to_array(left(lower(trim(u.g)), 80), '|') as alts
    from unnest(coalesce(p_groups, '{}'::text[])) with ordinality as u(g, ord)
    where char_length(trim(u.g)) >= 2
    order by u.ord
    limit 8
  ),
  my_communities as (
    select m.community_id from public.memberships m
    where m.user_id = auth.uid()
      and p_community is not null
      and m.community_id = p_community
  ),
  people as (
    select p.id, p.display_name, p.avatar_url, p.headline, p.locality, p.bio,
           array_agg(distinct m.community_id) as community_ids,
           bool_or(c.is_sample) as is_sample
    from public.memberships m
    join my_communities mc on mc.community_id = m.community_id
    join public.communities c on c.id = m.community_id
    join public.profiles p on p.id = m.user_id
    where m.user_id <> auth.uid() and p.discoverable
    group by p.id, p.display_name, p.avatar_url, p.headline, p.locality, p.bio
  ),
  person_hits as (
    select pe.*,
      array(select g.alts[1] from groups g
            where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, pe.display_name))
            order by g.ord) as n_terms,
      array(select g.alts[1] from groups g
            where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, pe.headline))
            order by g.ord) as h_terms,
      array(select g.alts[1] from groups g
            where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, pe.bio))
            order by g.ord) as b_terms
    from people pe
  ),
  offering_hits as (
    select distinct on (x.user_id) x.user_id, x.id, x.kind, x.label, x.note, x.terms
    from (
      select o.user_id, o.id, o.kind, o.label, o.note, o.created_at,
        array(select g.alts[1] from groups g
              where exists (
                select 1 from unnest(g.alts[1:4]) a
                where private.term_matches(a, concat_ws(' ', o.label, o.note))
              )
              order by g.ord) as terms
      from public.offerings o
      join people pe on pe.id = o.user_id
      where o.is_active
        and o.visibility <> 'hidden'
        and o.kind in ('service', 'skill', 'product')
    ) x
    where cardinality(x.terms) > 0
    order by x.user_id, cardinality(x.terms) desc, x.created_at, x.id
  )
  select
    h.id, h.display_name, h.avatar_url, h.headline, h.locality, h.community_ids, h.is_sample,
    h.n_terms, h.h_terms, h.b_terms, coalesce(oh.terms, '{}'::text[]),
    oh.id, oh.kind, oh.label, oh.note
  from person_hits h
  left join offering_hits oh on oh.user_id = h.id
  where cardinality(h.n_terms) > 0 or cardinality(h.h_terms) > 0 or cardinality(h.b_terms) > 0
     or oh.user_id is not null
  order by cardinality(h.n_terms) desc, cardinality(coalesce(oh.terms, '{}'::text[])) desc, h.display_name, h.id
  limit greatest(1, least(coalesce(p_limit, 50), 50));
$$;

create or replace function public.search_knowledge(
  p_groups text[],
  p_community uuid default null,
  p_exclude uuid default null,
  p_limit integer default 50
)
returns table (
  request_id uuid,
  author_id uuid,
  title text,
  body text,
  category_slug text,
  status public.request_status,
  created_at timestamptz,
  community_id uuid,
  community_name text,
  is_sample boolean,
  reply_count integer,
  title_terms text[],
  body_terms text[],
  reply_terms text[],
  reply_id uuid,
  reply_body text,
  reply_author text,
  reply_is_solution boolean
)
language sql stable security invoker set search_path = '' as $$
  with groups as (
    select u.ord, string_to_array(left(lower(trim(u.g)), 80), '|') as alts
    from unnest(coalesce(p_groups, '{}'::text[])) with ordinality as u(g, ord)
    where char_length(trim(u.g)) >= 2
    order by u.ord
    limit 8
  ),
  candidates as (
    select r.id, r.author_id, r.title, r.body, r.category_slug, r.status, r.created_at, r.community_id, r.solved_reply_id
    from public.requests r
    where p_community is not null
      and r.community_id = p_community
      and (p_exclude is null or r.id <> p_exclude)
      and not r.is_hidden
  ),
  field_hits as (
    select
      c.*,
      array(
        select g.alts[1] from groups g
        where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, c.title))
        order by g.ord
      ) as t_terms,
      array(
        select g.alts[1] from groups g
        where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, c.body))
        order by g.ord
      ) as b_terms
    from candidates c
  ),
  reply_hits as (
    select distinct on (x.request_id)
      x.request_id, x.id, x.body, x.author_name, x.is_solution, x.terms
    from (
      select
        a.request_id, a.id, a.body, p.display_name as author_name,
        (a.id = c.solved_reply_id) as is_solution, a.created_at,
        array(
          select g.alts[1] from groups g
          where exists (
            select 1 from unnest(g.alts[1:4]) t
            where private.term_matches(t, concat_ws(' ', a.body, a.ext_name, a.ext_trade))
          )
          order by g.ord
        ) as terms
      from public.replies a
      join candidates c on c.id = a.request_id
      left join public.profiles p on p.id = a.author_id
      where not a.is_hidden
    ) x
    where cardinality(x.terms) > 0
    order by x.request_id, cardinality(x.terms) desc, x.is_solution desc, x.created_at, x.id
  )
  select
    f.id, f.author_id, f.title, f.body, f.category_slug, f.status, f.created_at, f.community_id,
    co.name, co.is_sample,
    (select count(*)::integer from public.replies a where a.request_id = f.id and not a.is_hidden),
    f.t_terms, f.b_terms, coalesce(rh.terms, '{}'::text[]),
    rh.id, rh.body, rh.author_name, coalesce(rh.is_solution, false)
  from field_hits f
  join public.communities co on co.id = f.community_id
  left join reply_hits rh on rh.request_id = f.id
  where cardinality(f.t_terms) > 0 or cardinality(f.b_terms) > 0 or rh.request_id is not null
  order by cardinality(f.t_terms) desc, cardinality(f.b_terms) desc, f.created_at desc, f.id
  limit greatest(1, least(coalesce(p_limit, 50), 50));
$$;

-- A null community used to mean every community the viewer belonged to.
-- Unified local search now always supplies the selected community.
revoke execute on function public.search_people_external(text[], integer) from public, anon, authenticated;

create function private.require_discovery_approval_for_cross_connection()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.scope = 'cross_community' and auth.uid() is not null then
    raise exception 'cross_community_approval_required' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function private.require_discovery_approval_for_cross_connection() from public, anon, authenticated;
create trigger connection_requests_require_discovery_approval
  before insert or update of scope on public.connection_requests
  for each row execute function private.require_discovery_approval_for_cross_connection();

create or replace function public.eligible_home_promotions(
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
    where o.user_id = ctx.me and o.is_active and o.kind = 'interest'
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

create function public.eligible_sample_search_promotions(
  p_community uuid,
  p_groups text[]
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
      (now() at time zone 'Asia/Kolkata')::date as today,
      c.is_sample,
      lower(coalesce(c.locality, '')) as community_locality,
      lower(coalesce(c.city, '')) as community_city,
      lower(coalesce(p.locality, '')) as member_locality,
      coalesce((select mpp.promotions_enabled from public.member_promotion_preferences mpp where mpp.user_id = auth.uid()), true) as prefs_enabled,
      cfg.allowed_categories,
      coalesce(cfg.max_impressions_per_day, 2) as max_daily,
      coalesce(cfg.max_campaign_impressions_per_day, 1) as max_campaign_daily
    from public.communities c
    join public.profiles p on p.id = auth.uid()
    left join public.community_promotion_configs cfg on cfg.community_id = c.id
    where c.id = p_community
      and private.is_member(p_community)
      and c.is_sample
      and c.is_sample = private.is_guest(auth.uid())
  ),
  groups as (
    select u.ord, string_to_array(left(lower(trim(u.g)), 80), '|') as alts
    from unnest(coalesce(p_groups, '{}'::text[])) with ordinality as u(g, ord)
    where char_length(trim(u.g)) >= 2
    order by u.ord
    limit 8
  ),
  terms as (
    select g.ord as group_ord, a.ord as term_ord, a.term
    from groups g
    cross join lateral unnest(g.alts[1:4]) with ordinality as a(term, ord)
  ),
  daily_count as (
    select count(*)::integer as n
    from public.promotion_impressions pi, ctx
    where pi.viewer_id = ctx.me and pi.impression_date = ctx.today
  ),
  candidates as (
    select
      pc.*,
      bp.name as b_name,
      bp.logo_url as b_logo,
      bc.label as c_label,
      (
        select t.term
        from terms t
        where private.term_matches(
          t.term,
          concat_ws(
            ' ',
            array_to_string(pc.interest_tags, ' '),
            pc.promoted_item,
            pc.headline,
            pc.subcategory,
            bc.label,
            bp.products_services
          )
        )
        order by t.group_ord, t.term_ord
        limit 1
      ) as matched_term
    from ctx
    cross join daily_count dc
    join public.campaign_community_approvals cca
      on cca.community_id = p_community and cca.status = 'approved'
    join public.promotion_campaigns pc on pc.id = cca.campaign_id
    join public.business_profiles bp on bp.id = pc.business_id
    join public.business_categories bc on bc.slug = pc.primary_category
    where ctx.prefs_enabled
      and dc.n < ctx.max_daily
      and pc.status in ('approved', 'active')
      and ctx.today between pc.start_date and pc.end_date
      and bp.is_active
      and pc.is_sample and bp.is_sample and ctx.is_sample
      and bc.is_active and bc.review_level <> 'prohibited'
      and (ctx.allowed_categories is null or pc.primary_category = any(ctx.allowed_categories))
      and not exists (
        select 1 from public.member_campaign_dismissals d
        where d.user_id = ctx.me and d.campaign_id = pc.id
      )
      and (
        select count(*)::integer from public.promotion_impressions pi
        where pi.viewer_id = ctx.me and pi.campaign_id = pc.id and pi.impression_date = ctx.today
      ) < ctx.max_campaign_daily
      and (
        (not pc.requires_geo_match and cardinality(pc.geo_targeting) = 0)
        or exists (
          select 1 from unnest(pc.geo_targeting) as g
          where (ctx.member_locality <> '' and ctx.member_locality like '%' || lower(g) || '%')
             or (ctx.community_locality <> '' and ctx.community_locality like '%' || lower(g) || '%')
             or (ctx.community_city <> '' and ctx.community_city like '%' || lower(g) || '%')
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
    'Matches your search: ' || initcap(c.matched_term),
    true
  from candidates c
  where c.matched_term is not null
  order by c.created_at desc, c.id
  limit 1;
$$;

create function public.record_sample_search_promotion_impression(
  p_campaign uuid,
  p_community uuid,
  p_groups text[]
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_inserted integer;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  perform 1 from public.profiles p where p.id = v_me for update;

  if not exists (
    select 1
    from public.eligible_sample_search_promotions(p_community, p_groups) e
    where e.campaign_id = p_campaign
  ) then
    return false;
  end if;

  insert into public.promotion_impressions (campaign_id, community_id, viewer_id, impression_date, is_demo)
  values (p_campaign, p_community, v_me, v_today, true)
  on conflict (viewer_id, campaign_id, impression_date) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$$;

create function public.my_promotion_impressions_today(p_today date default null)
returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_today date := coalesce(p_today, (now() at time zone 'Asia/Kolkata')::date);
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;

  return (
    select count(*)::integer
    from public.promotion_impressions pi
    where pi.viewer_id = v_me and pi.impression_date = v_today
  );
end;
$$;

revoke execute on function public.eligible_sample_search_promotions(uuid, text[]) from public, anon;
grant execute on function public.eligible_sample_search_promotions(uuid, text[]) to authenticated;
revoke execute on function public.record_sample_search_promotion_impression(uuid, uuid, text[]) from public, anon;
grant execute on function public.record_sample_search_promotion_impression(uuid, uuid, text[]) to authenticated;
revoke execute on function public.my_promotion_impressions_today(date) from public, anon;
grant execute on function public.my_promotion_impressions_today(date) to authenticated;

create function private.reset_campaign_approvals_after_material_edit()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.business_id is distinct from new.business_id
     or old.headline is distinct from new.headline
     or old.description is distinct from new.description
     or old.creative_url is distinct from new.creative_url
     or old.promoted_item is distinct from new.promoted_item
     or old.primary_category is distinct from new.primary_category
     or old.subcategory is distinct from new.subcategory
     or old.audience_segments is distinct from new.audience_segments
     or old.interest_tags is distinct from new.interest_tags
     or old.geo_targeting is distinct from new.geo_targeting
     or old.requires_geo_match is distinct from new.requires_geo_match
     or old.service_area is distinct from new.service_area
     or old.offer_text is distinct from new.offer_text
     or old.start_date is distinct from new.start_date
     or old.end_date is distinct from new.end_date
     or old.destination_type is distinct from new.destination_type
     or old.destination_url is distinct from new.destination_url then
    update public.campaign_community_approvals
    set status = 'pending', decision_reason = null, reviewed_by = null, reviewed_at = null
    where campaign_id = new.id and status <> 'pending';
  end if;
  return new;
end;
$$;

revoke execute on function private.reset_campaign_approvals_after_material_edit() from public, anon, authenticated;
create trigger promotion_campaign_material_edit_resets_approvals
  after update on public.promotion_campaigns
  for each row execute function private.reset_campaign_approvals_after_material_edit();
