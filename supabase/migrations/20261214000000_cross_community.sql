-- Phase 4A: permission-based discovery across communities
-- ---------------------------------------------------------------------------
-- Two independent permissions, both required, both off by default:
--   * the community: communities.discovery_policy = 'opted_in' (admins only),
--   * the member, in that community: memberships.discoverable_externally.
-- Plus the 3A switch: profiles.discoverable ("show me in people search").
--
-- 1. search_people_external() replaces search_external_people(): one row per
--    person, the same fuzzy/synonym matching as people search, and
--    reciprocity: only members of a community that itself takes part can
--    search other communities. Results show only what members agreed to:
--    first name and initial, photo, offerings marked "other communities", and
--    the community name only if its admin allows it. Never headline, bio,
--    interests, contact, or anything from a community that hasn't opted in.
--    Blocked people never appear. Sample and real communities never meet.
-- 2. Connection requests across communities: allowed only when both people
--    have said yes in a community that takes part (same realm), the person
--    asked is visible in people search and shows at least one offering to
--    other communities, and every existing rule passes (blocks, cooldowns,
--    limits). Recorded as scope = 'cross_community'; same-community requests
--    are scope = 'community' and their rules are unchanged.
-- 3. Seeing each other across communities never goes beyond what the
--    external-discovery consent promises: first name and initial, photo, and
--    offerings marked for other communities. Not while a request is pending,
--    and not after it's accepted: the profile row (surname, headline, bio,
--    locality) stays private on both sides. The card comes from
--    connection_people(), only while a request is live (or recently ended)
--    and never across a block; the offerings from the offerings policy, only
--    while pending or connected. The full profile for connections stays as
--    before for connections made inside a community (scope = 'community').
-- ---------------------------------------------------------------------------

-- Auditable scope on every request ------------------------------------------------

alter table public.connection_requests
  add column scope text not null default 'community' check (scope in ('community', 'cross_community'));

-- Helpers -------------------------------------------------------------------------------

-- Communities where this person said yes and the community did too.
create function private.external_realms(p_user uuid) returns setof boolean
language sql stable security definer set search_path = '' as $$
  select distinct c.is_sample
  from public.memberships m
  join public.communities c on c.id = m.community_id
  where m.user_id = p_user and m.discoverable_externally and c.discovery_policy = 'opted_in';
$$;

-- Both people said yes in a participating community of the same realm, the
-- person asked can be found in people search and shows something to other
-- communities, and neither is a guest being reached.
create function private.can_connect_across(p_from uuid, p_to uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
      select 1 from private.external_realms(p_from) as a(sample)
      join private.external_realms(p_to) as b(sample) on a.sample = b.sample
    )
    and coalesce((select p.discoverable from public.profiles p where p.id = p_from), false)
    and coalesce((select p.discoverable from public.profiles p where p.id = p_to), false)
    and not private.is_guest(p_to)
    and exists (
      select 1 from public.offerings o
      where o.user_id = p_to and o.is_active and o.visibility = 'external'
    );
$$;

-- An accepted connection made inside a community (not across communities).
-- Only these open the other person's full profile, as before Phase 4A.
create function private.is_connected_in_community(p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.connection_requests c
    where c.status = 'accepted' and c.scope = 'community'
      and ((c.from_user = auth.uid() and c.to_user = p_other)
        or (c.to_user = auth.uid() and c.from_user = p_other))
  );
$$;

-- p_user has a pending request to the viewer.
create function private.requested_by(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.connection_requests c
    where c.from_user = p_user and c.to_user = auth.uid() and c.status = 'pending'
  );
$$;

-- Search ---------------------------------------------------------------------------------

drop function public.search_external_people(text);

create function public.search_people_external(p_groups text[], p_limit integer default 30)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  community_name text,
  name_terms text[],
  offering_terms text[],
  offering_id uuid,
  offering_kind public.offering_kind,
  offering_label text,
  other_offerings text[]
)
language sql stable security definer set search_path = '' as $$
  with groups as (
    select u.ord, string_to_array(left(lower(trim(u.g)), 80), '|') as alts
    from unnest(coalesce(p_groups, '{}'::text[])) with ordinality as u(g, ord)
    where char_length(trim(u.g)) >= 2
    order by u.ord
    limit 8
  ),
  me as (select auth.uid() as id, private.viewer_in_sample() as sample),
  -- Reciprocity: the searcher belongs to a community that takes part.
  searcher_allowed as (
    select 1
    from me
    join public.memberships m on m.user_id = me.id
    join public.communities c on c.id = m.community_id
    where c.discovery_policy = 'opted_in' and c.is_sample = me.sample
    limit 1
  ),
  people as (
    select p.id, p.display_name, p.avatar_url
    from public.profiles p, me
    where me.id is not null
      and exists (select 1 from searcher_allowed)
      and p.id <> me.id
      and p.discoverable
      and not private.is_guest(p.id)
      and not private.shares_community(p.id)
      and not private.is_blocked_between(me.id, p.id)
      and me.sample in (select private.external_realms(p.id))
  ),
  shown as (
    -- Offerings they chose to show other communities.
    select o.id, o.user_id, o.kind, o.label, o.created_at
    from public.offerings o
    join people pe on pe.id = o.user_id
    where o.is_active and o.visibility = 'external'
  ),
  offering_hits as (
    select distinct on (x.user_id) x.user_id, x.id, x.kind, x.label, x.terms
    from (
      select s.*,
        array(select g.alts[1] from groups g
              where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, s.label))
              order by g.ord) as terms
      from shown s
    ) x
    where cardinality(x.terms) > 0
    order by x.user_id, cardinality(x.terms) desc, x.created_at, x.id
  ),
  person_hits as (
    select pe.*,
      -- First name only: the part of the name shown to other communities.
      array(select g.alts[1] from groups g
            where exists (select 1 from unnest(g.alts[1:4]) a
                          where private.term_matches(a, split_part(pe.display_name, ' ', 1)))
            order by g.ord) as n_terms
    from people pe
    where exists (select 1 from shown s where s.user_id = pe.id)
  )
  select
    h.id,
    split_part(h.display_name, ' ', 1)
      || case when split_part(h.display_name, ' ', 2) <> ''
              then ' ' || left(split_part(h.display_name, ' ', 2), 1) || '.' else '' end,
    h.avatar_url,
    (select c.name
       from public.memberships m
       join public.communities c on c.id = m.community_id, me
      where m.user_id = h.id and m.discoverable_externally
        and c.discovery_policy = 'opted_in' and c.allow_name_external and c.is_sample = me.sample
      order by c.name
      limit 1),
    h.n_terms,
    coalesce(oh.terms, '{}'::text[]),
    coalesce(oh.id, (select s.id from shown s where s.user_id = h.id order by s.created_at, s.id limit 1)),
    coalesce(oh.kind, (select s.kind from shown s where s.user_id = h.id order by s.created_at, s.id limit 1)),
    coalesce(oh.label, (select s.label from shown s where s.user_id = h.id order by s.created_at, s.id limit 1)),
    array(select s.label from shown s
          where s.user_id = h.id and s.id is distinct from oh.id
          order by s.created_at, s.id limit 3)
  from person_hits h
  left join offering_hits oh on oh.user_id = h.id
  where cardinality(h.n_terms) > 0 or oh.user_id is not null
  order by cardinality(h.n_terms) desc, cardinality(coalesce(oh.terms, '{}')) desc, h.display_name, h.id
  limit greatest(1, least(coalesce(p_limit, 30), 30));
$$;

-- Sending, now also across communities --------------------------------------------------

create or replace function public.send_connection_request(
  p_to uuid,
  p_note text default null,
  p_community uuid default null,
  p_offering uuid default null,
  p_request uuid default null,
  p_reply uuid default null
)
returns table (request_id uuid, outcome text)
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_open public.connection_requests;
  v_community uuid;
  v_offering uuid;
  v_ctx record;
  v_id uuid;
  v_cross boolean;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_to is null or p_to = v_me then raise exception 'self'; end if;
  if char_length(v_note) > 280 then raise exception 'note_too_long'; end if;
  if private.has_contact_info(v_note) then raise exception 'note_contact'; end if;

  perform private.lock_pair(v_me, p_to);

  -- Same community, or (Phase 4A) across communities when both communities
  -- and both people have said yes. The same message for every refusal, so
  -- nothing about the other person (or a block) is revealed.
  v_cross := not private.shares_community(p_to);
  if private.is_guest(p_to)
     or (v_cross and not private.can_connect_across(v_me, p_to))
     or not coalesce((select p.discoverable from public.profiles p where p.id = p_to), false)
     or private.is_blocked_between(v_me, p_to) then
    raise exception 'not_available';
  end if;

  select * into v_open from public.connection_requests c
  where least(c.from_user, c.to_user) = least(v_me, p_to)
    and greatest(c.from_user, c.to_user) = greatest(v_me, p_to)
    and c.status in ('pending', 'accepted')
  for update;
  if found then
    return query select v_open.id,
      case
        when v_open.status = 'accepted' then 'already_connected'
        when v_open.from_user = v_me then 'already_requested'
        else 'they_requested'
      end;
    return;
  end if;

  -- They said no recently, they removed you recently, or you've asked them
  -- too often. The person who removed someone is never held back by it.
  if exists (
       select 1 from public.connection_requests c
       where c.from_user = v_me and c.to_user = p_to and c.status = 'declined'
         and c.responded_at > now() - interval '30 days')
     or exists (
       select 1 from public.connection_requests c
       where c.status = 'removed' and c.removed_by = p_to
         and v_me in (c.from_user, c.to_user) and p_to in (c.from_user, c.to_user)
         and c.removed_at > now() - interval '30 days')
     or (select count(*) from public.connection_requests c
         where c.from_user = v_me and c.to_user = p_to
           and c.created_at > now() - interval '30 days') >= 3 then
    raise exception 'try_later';
  end if;

  if (select count(*) from public.connection_requests c
      where c.from_user = v_me and not c.is_simulated
        and c.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'daily_limit';
  end if;

  -- Request/reply context: both or neither, and it has to be true.
  if p_request is not null or p_reply is not null then
    select rq.community_id, rq.author_id as asker, rq.is_hidden as request_hidden,
           rp.author_id as replier, rp.kind, rp.recommended_user_id, rp.is_hidden as reply_hidden
    into v_ctx
    from public.replies rp
    join public.requests rq on rq.id = rp.request_id
    where rp.id = p_reply and rq.id = p_request;

    if not found
       -- Only the person who asked may connect from replies on their request
       -- (ownership from the request row, never from the client).
       or v_ctx.asker is distinct from v_me
       -- The sender must be able to see the request and the reply, as the
       -- request page would show them.
       or not private.is_member(v_ctx.community_id)
       or (v_ctx.request_hidden and v_ctx.asker is distinct from v_me)
       or (v_ctx.asker is not null and v_ctx.asker <> v_me and private.is_guest(v_ctx.asker))
       or v_ctx.reply_hidden
       -- The person asked must be the reply's author or the member it recommends.
       -- (coalesce: a deleted author is NULL, which must count as "no", never "unknown").
       or not coalesce(v_ctx.replier = p_to or (v_ctx.kind = 'recommend' and v_ctx.recommended_user_id = p_to), false)
       or not private.is_member_of(v_ctx.community_id, p_to) then
      raise exception 'bad_context';
    end if;
    v_community := v_ctx.community_id;
  else
    select m.community_id into v_community
    from public.memberships m
    join public.memberships theirs on theirs.community_id = m.community_id and theirs.user_id = p_to
    where m.user_id = v_me
    order by (m.community_id = p_community) desc nulls last, m.joined_at
    limit 1;
  end if;

  -- Across communities, only an offering they chose to show other communities.
  select o.id into v_offering
  from public.offerings o
  where o.id = p_offering and o.user_id = p_to and o.is_active
    and (case when v_cross then o.visibility = 'external' else o.visibility <> 'hidden' end);

  insert into public.connection_requests
    (from_user, to_user, context_community_id, context_offering_id, context_request_id, context_reply_id, note, scope)
  values (v_me, p_to, v_community, v_offering, p_request, p_reply, v_note,
          case when v_cross then 'cross_community' else 'community' end)
  returning id into v_id;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_community, 'connection.requested', v_id);

  return query select v_id, 'sent'::text;
end;
$$;

-- Minimal card of the people in your own requests ------------------------------------------
-- Across communities neither side sees the other's profile; this gives just
-- what the search card showed (first name and initial, photo). Only while a
-- request between you is pending or accepted, or ended (declined, withdrawn,
-- removed) in the last 30 days so it can be shown as ended; never across a
-- block, never for guests, never for people you have no request with.
create function public.connection_people(p_users uuid[])
returns table (user_id uuid, display_name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.id,
    split_part(p.display_name, ' ', 1)
      || case when split_part(p.display_name, ' ', 2) <> ''
              then ' ' || left(split_part(p.display_name, ' ', 2), 1) || '.' else '' end,
    p.avatar_url
  from public.profiles p
  where auth.uid() is not null
    and p.id = any (p_users[1:100])
    and p.id <> auth.uid()
    and not private.is_guest(p.id)
    and not private.is_blocked_between(auth.uid(), p.id)
    and exists (
      select 1 from public.connection_requests c
      where ((c.from_user = auth.uid() and c.to_user = p.id) or (c.to_user = auth.uid() and c.from_user = p.id))
        and (c.status in ('pending', 'accepted')
             or coalesce(c.removed_at, c.responded_at, c.created_at) > now() - interval '30 days')
    );
$$;

-- Visibility ---------------------------------------------------------------------------------

-- Profiles: fellow members, and connections made inside a community. A
-- connection or pending request across communities never opens the profile
-- row (see 3 above); those people get connection_people() instead.
drop policy "see own profile, community members and connections" on public.profiles;
create policy "see own profile, community members and connections" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or ((private.shares_community(id) or private.is_connected_in_community(id))
        and not private.is_guest(id))
  );

-- Offerings: also those marked for other communities (exactly what external
-- discovery shows), for your connections and for someone asking you to
-- connect. Ends with the connection or request (removal, block, decline).
drop policy "see own offerings and visible ones of community members" on public.offerings;
create policy "see own offerings and visible ones of community members" on public.offerings
  for select to authenticated
  using (
    user_id = auth.uid()
    or (
      visibility <> 'hidden' and is_active
      and private.shares_community(user_id)
      and not private.is_guest(user_id)
    )
    or (
      visibility = 'external' and is_active
      and (private.is_connected(user_id) or private.requested_by(user_id))
      and not private.is_guest(user_id)
    )
  );

-- Privileges --------------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
