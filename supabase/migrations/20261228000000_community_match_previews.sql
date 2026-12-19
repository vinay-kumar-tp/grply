-- Separate consent is required before a real member contributes to pre-approval previews.
alter table public.memberships
  add column preview_in_community_search boolean not null default false;
grant update (preview_in_community_search) on public.memberships to authenticated;

create table private.community_preview_queries (
  requester_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index community_preview_queries_requester_idx
  on private.community_preview_queries(requester_id, created_at);
revoke all on private.community_preview_queries from public, anon, authenticated;

create function public.search_discovery_communities(p_source uuid, p_query text)
returns table (
  community_id uuid, name text, description text, locality text, kind text,
  category text, relevance text
)
language plpgsql security definer set search_path = '' as $$
declare
  v_source public.communities%rowtype;
  v_terms text[];
  v_locality text;
begin
  if auth.uid() is null or not private.is_member(p_source) then
    raise exception 'source_not_member' using errcode = '42501';
  end if;
  select * into v_source from public.communities c where c.id = p_source;
  if not found or v_source.is_sample <> private.viewer_in_sample()
     or v_source.discovery_policy <> 'opted_in' then
    raise exception 'source_not_available' using errcode = '42501';
  end if;
  v_terms := private.discovery_query_terms(p_query);
  if cardinality(v_terms) = 0 then return; end if;
  select coalesce(p.locality, v_source.locality) into v_locality
    from public.profiles p where p.id = auth.uid();

  perform 1 from public.profiles where id = auth.uid() for update;
  delete from private.community_preview_queries
   where requester_id = auth.uid() and created_at < now() - interval '1 day';
  if (select count(*) from private.community_preview_queries
       where requester_id = auth.uid() and created_at > now() - interval '1 minute') >= 15
     or (select count(*) from private.community_preview_queries
       where requester_id = auth.uid() and created_at > now() - interval '1 day') >= 150 then
    raise exception 'preview_limit_reached' using errcode = '54000';
  end if;
  insert into private.community_preview_queries(requester_id) values (auth.uid());

  return query
  with eligible as (
    select c.id, m.user_id,
      count(*) filter (where h.matches)::int as hits,
      count(*) filter (where o.search_vector @@ phraseto_tsquery('english', t.term))::int as exact_hits
    from public.communities c
    join public.memberships m on m.community_id = c.id
    join public.profiles p on p.id = m.user_id
    join public.offerings o on o.user_id = m.user_id
    cross join unnest(v_terms) as t(term)
    cross join lateral (
      select private.discovery_term_matches(t.term, o.search_vector)
        or (t.term in ('electrician', 'electrical', 'wiring')
          and o.search_vector @@ to_tsquery('english', 'electrician | electrical | wiring'))
        or (t.term in ('tutor', 'tuition', 'teacher', 'coaching')
          and o.search_vector @@ to_tsquery('english', 'tutor | tuition | teacher | coaching'))
        or (t.term in ('math', 'maths', 'mathematics')
          and o.search_vector @@ to_tsquery('english', 'math | maths | mathematics')) as matches
    ) h
    where c.id <> p_source and c.discovery_policy = 'opted_in'
      and c.is_sample = v_source.is_sample and not private.is_member(c.id)
      and m.user_id <> auth.uid() and not private.is_member_of(p_source, m.user_id)
      and m.discoverable_externally and p.discoverable and not private.is_guest(m.user_id)
      and (m.preview_in_community_search or (c.is_sample and private.is_synthetic_sample_user(m.user_id)))
      and (not c.is_sample or private.is_synthetic_sample_user(m.user_id))
      and o.kind in ('service', 'skill', 'product') and o.is_active and o.visibility = 'external'
      and not private.is_blocked_between(auth.uid(), m.user_id)
      and not private.removal_barrier(auth.uid(), m.user_id)
      and (
        p_query !~* '(^|[^[:alnum:]])(local|nearby|near me|within|same locality|service area)([^[:alnum:]]|$)'
        or (
          c.city = v_source.city
          and coalesce(nullif(o.service_area, ''), nullif(p.locality, '')) is not null
          and (
            v_locality is null
            or lower(v_locality) = lower(v_source.city)
            or lower(coalesce(nullif(o.service_area, ''), p.locality)) like '%' || lower(v_locality) || '%'
            or lower(v_locality) like '%' || lower(coalesce(nullif(o.service_area, ''), p.locality)) || '%'
          )
        )
      )
    group by c.id, m.user_id, o.id
    having count(*) filter (where h.matches)
      >= case when cardinality(v_terms) = 1 then 1 else greatest(2, ceil(cardinality(v_terms) * 0.6)::int) end
  ), grouped as (
    select e.id, count(distinct e.user_id) as members, max(e.hits) as best_hits,
      max(e.exact_hits) as best_exact_hits,
      count(distinct e.user_id) filter (where e.hits = cardinality(v_terms)) as strong_members
    from eligible e group by e.id
  )
  select c.id, c.name, c.description, c.locality, c.kind, sc.category,
    case when g.strong_members >= case when v_source.is_sample then 1 else 3 end
      then 'strong' else 'partial' end
  from grouped g
  join public.communities c on c.id = g.id
  left join private.sample_community_catalog sc on sc.community_id = c.id
  where g.members >= case when v_source.is_sample then 1 else 3 end
  order by (g.strong_members >= case when v_source.is_sample then 1 else 3 end) desc,
    (select count(*) from unnest(v_terms) term
      where private.discovery_term_matches(term, to_tsvector('english', c.name || ' ' || coalesce(sc.category, '')))) desc,
    case when v_source.is_sample then g.best_hits else 0 end desc,
    case when v_source.is_sample then g.best_exact_hits else 0 end desc, c.name
  limit 40;
end;
$$;
revoke all on function public.search_discovery_communities(uuid, text) from public, anon;
grant execute on function public.search_discovery_communities(uuid, text) to authenticated;
