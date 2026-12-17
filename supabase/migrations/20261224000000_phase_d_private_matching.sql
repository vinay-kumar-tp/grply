create function private.discovery_query_terms(p_text text)
returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(term order by first_position), '{}'::text[])
  from (
    select term, min(position) as first_position
    from regexp_split_to_table(lower(left(coalesce(p_text, ''), 160)), '[^[:alnum:]]+')
      with ordinality as split(term, position)
    where char_length(term) >= 2
      and term not in (
        'a', 'about', 'an', 'and', 'any', 'anyone', 'are', 'around', 'can', 'could',
        'business', 'businesses', 'creative', 'do', 'expert', 'experts', 'for',
        'from', 'general', 'get', 'good', 'help', 'in', 'industry', 'is', 'it', 'local',
        'me', 'near', 'nearby', 'need', 'needed', 'of', 'on', 'or', 'please',
        'professional', 'professionals', 'provider', 'providers', 'reliable', 'same',
        'service', 'services', 'someone', 'specialist', 'specialists', 'support',
        'the', 'to', 'want', 'with', 'within'
      )
    group by term
    order by min(position)
    limit 8
  ) as meaningful_terms;
$$;

create function private.discovery_term_matches(p_term text, p_vector tsvector)
returns boolean
language sql immutable set search_path = '' as $$
  select exists (
    select 1
    from unnest(
      case lower(trim(p_term))
        when 'plumber' then array['plumber', 'plumbing']
        when 'plumbing' then array['plumber', 'plumbing']
        when 'accountant' then array['accountant', 'accounting', 'accountancy', 'bookkeeper', 'bookkeeping', 'chartered accountant']
        when 'accounting' then array['accountant', 'accounting', 'accountancy', 'bookkeeper', 'bookkeeping', 'chartered accountant']
        when 'accountancy' then array['accountant', 'accounting', 'accountancy', 'bookkeeper', 'bookkeeping', 'chartered accountant']
        when 'chartered' then array['chartered accountant', 'accountant', 'accounting', 'accountancy']
        when 'ca' then array['chartered accountant', 'accountant', 'accounting', 'accountancy']
        when 'bookkeeper' then array['accountant', 'accounting', 'accountancy', 'bookkeeper', 'bookkeeping']
        when 'bookkeeping' then array['accountant', 'accounting', 'accountancy', 'bookkeeper', 'bookkeeping']
        when 'editor' then array['editor', 'editing', 'video editor', 'video editing']
        when 'editing' then array['editor', 'editing', 'video editor', 'video editing']
        when 'photographer' then array['photographer', 'photography']
        when 'photography' then array['photographer', 'photography']
        when 'developer' then array['developer', 'development', 'web developer', 'website developer']
        when 'development' then array['developer', 'development', 'web developer', 'website developer']
        when 'website' then array['website', 'web development', 'website developer']
        when 'web' then array['web', 'website', 'web development', 'website developer']
        when 'marketing' then array['marketing', 'digital marketing', 'online advertising']
        when 'logistics' then array['logistics', 'transport', 'delivery']
        when 'transport' then array['logistics', 'transport', 'delivery']
        when 'delivery' then array['logistics', 'transport', 'delivery']
        when 'packaging' then array['packaging', 'food packaging']
        when 'wholesale' then array['wholesale', 'wholesaler', 'wholesaling']
        when 'wholesaler' then array['wholesale', 'wholesaler', 'wholesaling']
        when 'supplier' then array['supplier', 'supplies', 'wholesale']
        when 'supplies' then array['supplier', 'supplies', 'wholesale']
        else array[lower(trim(p_term))]
      end
    ) as alternative
    where p_vector @@ phraseto_tsquery('english', alternative)
  );
$$;

create function private.is_synthetic_sample_user(p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select u.raw_app_meta_data ->> 'sample' = 'true'
       and u.raw_user_meta_data ->> 'sample' = 'true'
      from auth.users u
     where u.id = p_user
  ), false);
$$;

create function private.discovery_match_candidates(p_request uuid)
returns table (
  candidate_user_id uuid,
  offering_id uuid,
  match_reason text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_request public.community_discovery_requests%rowtype;
  v_terms text[];
  v_location_required boolean;
begin
  if auth.uid() is null then
    raise exception 'discovery_not_available' using errcode = '42501';
  end if;

  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request;
  if not found or not private.can_use_community_discovery_grant(
    v_request.id,
    v_request.requester_id,
    v_request.source_community_id,
    v_request.destination_community_id,
    v_request.requirement,
    v_request.category_slug
  ) then
    raise exception 'discovery_not_available' using errcode = '42501';
  end if;

  v_terms := private.discovery_query_terms(v_request.requirement);
  if cardinality(v_terms) = 0
     or (
       cardinality(v_terms) = 1
       and v_terms[1] not in (
         'accountancy', 'accountant', 'accounting', 'advocate', 'ca', 'chartered',
         'doctor', 'developer', 'delivery', 'electrician', 'electrical', 'editor',
         'editing', 'logistics', 'packaging', 'photographer', 'photography',
         'plumber', 'plumbing', 'teacher', 'transport', 'tutor', 'web', 'website',
         'wholesaler', 'wholesale'
       )
     ) then
    return;
  end if;
  v_location_required := v_request.requirement ~*
    '(^|[^[:alnum:]])(local|nearby|near me|within|same locality|service area)([^[:alnum:]]|$)';

  return query
    with offering_matches as (
      select
        m.user_id,
        o.id as matched_offering_id,
        o.label as matched_offering_label,
        o.created_at as offering_created_at,
        array_agg(h.term order by h.position)
          filter (where h.provider_hit or h.location_hit) as matched_terms,
        count(*) filter (where h.provider_hit) as provider_hit_count,
        count(*) filter (where h.provider_hit or h.location_hit) as matched_term_count
      from public.community_discovery_requests r
      join public.communities source on source.id = r.source_community_id
      join public.communities destination on destination.id = r.destination_community_id
      join public.profiles requester_profile on requester_profile.id = r.requester_id
      join public.memberships m on m.community_id = r.destination_community_id
      join public.profiles p on p.id = m.user_id
      join public.offerings o on o.user_id = m.user_id
      cross join lateral (
        select
          term,
          position,
          private.discovery_term_matches(term, o.search_vector) as provider_hit,
          to_tsvector('english', coalesce(nullif(o.service_area, ''), p.locality))
            @@ phraseto_tsquery('english', term) as location_hit
        from unnest(v_terms) with ordinality as query_terms(term, position)
      ) h
      where r.id = v_request.id
        and m.user_id <> r.requester_id
        and not private.is_member_of(r.source_community_id, m.user_id)
        and m.discoverable_externally
        and p.discoverable
        and not private.is_guest(m.user_id)
        and destination.discovery_policy = 'opted_in'
        and source.is_sample = destination.is_sample
        and destination.is_sample = private.viewer_in_sample()
        and (not destination.is_sample or private.is_synthetic_sample_user(m.user_id))
        and o.kind in ('service', 'skill', 'product')
        and o.category_slug = r.category_slug
        and o.is_active
        and o.visibility = 'external'
        and not private.is_blocked_between(r.requester_id, m.user_id)
        and not private.removal_barrier(r.requester_id, m.user_id)
        and (
          not v_location_required
          or (
            source.city = destination.city
            and coalesce(nullif(o.service_area, ''), nullif(p.locality, '')) is not null
            and (
              coalesce(requester_profile.locality, source.locality) is null
              or lower(coalesce(requester_profile.locality, source.locality)) = lower(source.city)
              or lower(coalesce(nullif(o.service_area, ''), p.locality))
                   like '%' || lower(coalesce(requester_profile.locality, source.locality)) || '%'
              or lower(coalesce(requester_profile.locality, source.locality))
                   like '%' || lower(coalesce(nullif(o.service_area, ''), p.locality)) || '%'
            )
          )
        )
      group by m.user_id, o.id, o.label, o.created_at
      having count(*) filter (where h.provider_hit) > 0
         and count(*) filter (where h.provider_hit or h.location_hit)
             >= case
               when cardinality(v_terms) = 1 then 1
               else greatest(2, ceil(cardinality(v_terms) * 0.6)::integer)
             end
    ),
    best_offering as (
      select distinct on (om.user_id)
        om.user_id,
        om.matched_offering_id,
        om.matched_offering_label,
        om.matched_terms
      from offering_matches om
      order by om.user_id, om.matched_term_count desc, om.provider_hit_count desc,
        om.offering_created_at, om.matched_offering_id
    )
    select
      bo.user_id,
      bo.matched_offering_id,
      format(
        'Offering "%s" matches the approved need on: %s.',
        bo.matched_offering_label,
        array_to_string(bo.matched_terms, ', ')
      )
    from best_offering bo;
end;
$$;

create function private.discovery_network_familiarity(p_request uuid)
returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_request public.community_discovery_requests%rowtype;
  v_relationships integer;
begin
  if auth.uid() is null then
    raise exception 'discovery_not_available' using errcode = '42501';
  end if;

  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request;
  if not found or not private.can_use_community_discovery_grant(
    v_request.id,
    v_request.requester_id,
    v_request.source_community_id,
    v_request.destination_community_id,
    v_request.requirement,
    v_request.category_slug
  ) then
    raise exception 'discovery_not_available' using errcode = '42501';
  end if;

  select count(distinct m.user_id)::integer into v_relationships
    from public.connection_requests c
    join public.memberships m
      on m.community_id = v_request.destination_community_id
     and m.user_id = case
       when c.from_user = v_request.requester_id then c.to_user
       else c.from_user
     end
    join public.profiles p on p.id = m.user_id
    join public.communities destination on destination.id = m.community_id
   where c.status = 'accepted'
     and v_request.requester_id in (c.from_user, c.to_user)
     and m.user_id <> v_request.requester_id
     and m.discoverable_externally
     and p.discoverable
     and not private.is_guest(m.user_id)
     and destination.discovery_policy = 'opted_in'
     and destination.is_sample = private.viewer_in_sample()
     and (not destination.is_sample or private.is_synthetic_sample_user(m.user_id))
     and not private.is_blocked_between(v_request.requester_id, m.user_id)
     and not private.removal_barrier(v_request.requester_id, m.user_id);

  if v_relationships >= 6 then
    return 'strong';
  elsif v_relationships >= 3 then
    return 'some';
  end if;
  return null;
end;
$$;

create function public.discovery_match_available(p_request uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_request public.community_discovery_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'discovery_not_available' using errcode = '42501';
  end if;

  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request
   for share;
  if not found or not private.can_use_community_discovery_grant(
    v_request.id,
    v_request.requester_id,
    v_request.source_community_id,
    v_request.destination_community_id,
    v_request.requirement,
    v_request.category_slug
  ) then
    raise exception 'discovery_not_available' using errcode = '42501';
  end if;

  return exists (
    select 1 from private.discovery_match_candidates(p_request)
  );
end;
$$;

create function public.community_network_familiarity(p_request uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_request public.community_discovery_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'discovery_not_available' using errcode = '42501';
  end if;

  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request
   for share;
  if not found or not private.can_use_community_discovery_grant(
    v_request.id,
    v_request.requester_id,
    v_request.source_community_id,
    v_request.destination_community_id,
    v_request.requirement,
    v_request.category_slug
  ) then
    raise exception 'discovery_not_available' using errcode = '42501';
  end if;

  return private.discovery_network_familiarity(p_request);
end;
$$;

revoke all on function private.discovery_query_terms(text) from public, anon, authenticated;
revoke all on function private.discovery_term_matches(text, tsvector) from public, anon, authenticated;
revoke all on function private.is_synthetic_sample_user(uuid) from public, anon, authenticated;
revoke all on function private.discovery_match_candidates(uuid) from public, anon, authenticated;
revoke all on function private.discovery_network_familiarity(uuid) from public, anon, authenticated;
revoke all on function public.discovery_match_available(uuid) from public, anon;
revoke all on function public.community_network_familiarity(uuid) from public, anon;
grant execute on function public.discovery_match_available(uuid) to authenticated;
grant execute on function public.community_network_familiarity(uuid) to authenticated;
