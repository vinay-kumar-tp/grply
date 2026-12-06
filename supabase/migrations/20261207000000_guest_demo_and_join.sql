-- Phase 1: one-tap guest demo, joining and profiles
-- ---------------------------------------------------------------------------
-- Guests are Supabase anonymous sign-ins. They power "Try the demo":
--   * Guests can only join sample communities; real accounts only real ones.
--     So the two realms never meet (viewer_in_sample() keeps search apart too).
--   * Guests never see other guests. Each judge or tester sees the labelled
--     sample neighbours plus themselves, and nothing another guest typed.
--   * Member counts shown in invite previews exclude guests.
-- ---------------------------------------------------------------------------

create function private.is_guest(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select u.is_anonymous from auth.users u where u.id = p_user), false);
$$;

-- Profiles: hide other guests.
drop policy "see own profile, community members and connections" on public.profiles;
create policy "see own profile, community members and connections" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or ((private.shares_community(id) or private.is_connected(id)) and not private.is_guest(id))
  );

-- Memberships: hide other guests from member lists.
drop policy "members see fellow members" on public.memberships;
create policy "members see fellow members" on public.memberships
  for select to authenticated
  using (
    user_id = auth.uid()
    or (private.is_member(community_id) and not private.is_guest(user_id))
  );

-- Offerings: hide other guests' offerings.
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
  );

-- Connections: nobody can send a request to a guest.
drop policy "ask to connect with someone you can discover" on public.connection_requests;
create policy "ask to connect with someone you can discover" on public.connection_requests
  for insert to authenticated
  with check (
    from_user = auth.uid()
    and status = 'pending'
    and responded_at is null
    and not private.is_guest(to_user)
    and (private.shares_community(to_user) or private.can_discover_externally(to_user))
    and (context_community_id is null
         or (private.is_member(context_community_id) and private.is_member_of(context_community_id, to_user)))
  );

-- Invite preview now covers sample communities too (the demo invite), says
-- which kind it is, and counts real members only.
drop function public.preview_community(text);
create function public.preview_community(p_code text)
returns table (
  name text,
  description text,
  locality text,
  city text,
  kind text,
  is_sample boolean,
  member_count bigint
)
language sql stable security definer set search_path = '' as $$
  select c.name, c.description, c.locality, c.city, c.kind, c.is_sample,
         (select count(*) from public.memberships m
           where m.community_id = c.id and not private.is_guest(m.user_id))
  from public.communities c
  where c.invite_code = upper(trim(p_code));
$$;

-- Joining enforces the realms. Error codes are read by the app:
--   GRP01 invalid code · GRP02 real account on a demo invite · GRP03 guest on a real invite
create or replace function public.join_community(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_community uuid;
  v_sample boolean;
  v_guest boolean := private.is_guest(auth.uid());
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a community' using errcode = '28000';
  end if;

  select c.id, c.is_sample into v_community, v_sample
  from public.communities c
  where c.invite_code = upper(trim(p_code));

  if v_community is null then
    raise exception 'That invite code is not valid' using errcode = 'GRP01';
  end if;
  if v_sample and not v_guest then
    raise exception 'This is a demo community. Open it as a guest to try GRPLY.' using errcode = 'GRP02';
  end if;
  if v_guest and not v_sample then
    raise exception 'Guests can only explore demo communities. Sign in to join a real one.' using errcode = 'GRP03';
  end if;

  insert into public.memberships (community_id, user_id)
  values (v_community, auth.uid())
  on conflict do nothing;

  return v_community;
end;
$$;

-- External search: never return guests.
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

-- Privileges for the new and re-created functions.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
