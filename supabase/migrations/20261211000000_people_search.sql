-- Phase 3A: people discovery within your own communities
-- ---------------------------------------------------------------------------
-- * profiles.discoverable: a member's own switch, "Show me when neighbours
--   search for people" (on by default). Off = left out of people search and
--   the member directory. Their posts still show their name as before.
-- * search_people(): finds fellow members by name, what they do (headline),
--   and their visible skills, services, products and interests.
--   Runs with the CALLER's permissions (security invoker): row-level
--   security limits it to communities the caller belongs to, hides other
--   guests, keeps sample and real apart, and drops hidden offerings. It
--   never reads profile_contacts, so no phone number or email can appear.
--   Cross-community discovery is NOT part of this (Phase 5).
-- ---------------------------------------------------------------------------

alter table public.profiles add column discoverable boolean not null default true;
grant update (discoverable) on public.profiles to authenticated;

create function public.search_people(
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
      and (p_community is null or m.community_id = p_community)
  ),
  people as (
    -- Fellow members the caller may see (RLS on memberships and profiles),
    -- in the caller's own communities only, who allow being found.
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
    -- The best matching visible offering per person (RLS hides hidden and
    -- inactive ones): most groups matched, then services/skills/products
    -- before interests, then the oldest.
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
      where o.is_active and o.visibility <> 'hidden'
    ) x
    where cardinality(x.terms) > 0
    order by x.user_id, cardinality(x.terms) desc, (x.kind = 'interest'), x.created_at, x.id
  )
  select
    h.id, h.display_name, h.avatar_url, h.headline, h.locality, h.community_ids, h.is_sample,
    h.n_terms, h.h_terms, h.b_terms, coalesce(oh.terms, '{}'::text[]),
    oh.id, oh.kind, oh.label, oh.note
  from person_hits h
  left join offering_hits oh on oh.user_id = h.id
  where cardinality(h.n_terms) > 0 or cardinality(h.h_terms) > 0 or cardinality(h.b_terms) > 0
     or oh.user_id is not null
  order by cardinality(h.n_terms) desc, cardinality(coalesce(oh.terms, '{}')) desc, h.display_name, h.id
  limit greatest(1, least(coalesce(p_limit, 50), 50));
$$;

-- Cross-community discovery (Phase 0, still off unless both the member and
-- their community allow it) also respects "show me in people search": hiding
-- from people search hides you everywhere, never only inside your community.
create or replace function public.search_external_people(p_query text)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  offering_id uuid,
  offering_kind public.offering_kind,
  offering_label text,
  community_name text
)
language sql stable security definer set search_path = '' as $$
  select
    p.id,
    split_part(p.display_name, ' ', 1)
      || case when split_part(p.display_name, ' ', 2) <> ''
              then ' ' || left(split_part(p.display_name, ' ', 2), 1) || '.' else '' end,
    p.avatar_url,
    o.id,
    o.kind,
    o.label,
    (select c.name
       from public.memberships m
       join public.communities c on c.id = m.community_id
      where m.user_id = p.id
        and m.discoverable_externally
        and c.discovery_policy = 'opted_in'
        and c.allow_name_external
        and c.is_sample = private.viewer_in_sample()
      order by c.name
      limit 1)
  from public.offerings o
  join public.profiles p on p.id = o.user_id
  where auth.uid() is not null
    and char_length(trim(p_query)) >= 2
    and o.visibility = 'external'
    and o.is_active
    and p.id <> auth.uid()
    and p.discoverable
    and not private.is_guest(p.id)
    and not private.shares_community(p.id)
    and private.can_discover_externally(p.id)
    and (
      o.search_vector @@ websearch_to_tsquery('english', p_query)
      or extensions.similarity(o.label, p_query) > 0.3
    )
  order by extensions.similarity(o.label, p_query) desc, o.created_at desc
  limit 20;
$$;

-- Privileges ----------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
