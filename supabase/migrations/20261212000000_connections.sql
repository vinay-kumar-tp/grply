-- Phase 3B: connection requests, consented contact sharing and blocking
-- ---------------------------------------------------------------------------
-- Builds on the Phase 0 connection_requests table (one live request per pair,
-- whichever direction) instead of adding a second system.
--
-- 1. Every change to a request goes through a function below, which checks
--    who is asking and what state the request is in, and locks the pair so
--    two simultaneous requests can't both succeed. Direct writes are revoked.
-- 2. Contact details: only the owner reads profile_contacts directly. An
--    accepted connection sees a contact only through connection_contacts(),
--    and only if the owner switched on share_with_connections. Every call
--    re-checks the connection and any block, so changes apply immediately.
-- 3. Blocking: member_blocks, readable only by the blocker. A block cancels
--    pending requests and ends a connection in both directions, and stops new
--    requests either way. The blocked person is never told they're blocked.
-- 4. Abuse limits: no repeat request for 30 days after a decline, at most 3
--    requests to the same person per 30 days, at most 20 new requests a day.
--    Notes can't contain phone numbers or email addresses.
-- 5. Demo: guests can simulate a sample neighbour accepting, or receive a
--    simulated request. Those rows are is_simulated and their events is_demo.
-- ---------------------------------------------------------------------------

-- Requests: context and demo marking -----------------------------------------

alter table public.connection_requests
  add column context_offering_id uuid references public.offerings (id) on delete set null,
  add column is_simulated boolean not null default false,
  add constraint connection_requests_note_no_contact check (not private.has_contact_info(note)),
  add constraint connection_requests_note_not_blank check (note is null or char_length(btrim(note)) > 0);

create index connection_requests_from_idx on public.connection_requests (from_user, created_at desc);

-- Writes only through the functions below.
drop policy "ask to connect with someone you can discover" on public.connection_requests;
drop policy "recipient answers, sender withdraws" on public.connection_requests;
revoke insert, update, delete on public.connection_requests from authenticated, anon;

-- Contacts: owner-only table access; connections go through a function ----------

alter table public.profile_contacts
  add column share_with_connections boolean not null default false;
grant update (share_with_connections) on public.profile_contacts to authenticated;

drop policy "see own contact or a connection's" on public.profile_contacts;
create policy "see own contact" on public.profile_contacts
  for select to authenticated using (user_id = auth.uid());

-- Blocks -------------------------------------------------------------------------

create table public.member_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index member_blocks_blocked_idx on public.member_blocks (blocked_id);

alter table public.member_blocks enable row level security;
revoke all on public.member_blocks from anon, authenticated;
grant select on public.member_blocks to authenticated;
create policy "see who you blocked" on public.member_blocks
  for select to authenticated using (blocker_id = auth.uid());

create function private.is_blocked_between(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.member_blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

-- Serialises everything that touches one pair of people.
create function private.lock_pair(p_a uuid, p_b uuid) returns void
language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(
    hashtextextended(least(p_a, p_b)::text || ':' || greatest(p_a, p_b)::text, 3)
  );
$$;

-- Sending ---------------------------------------------------------------------------
-- Returns the request and what happened:
--   sent               a new pending request
--   already_requested  you already have a pending request to them
--   they_requested     they already asked you (answer that one instead)
--   already_connected  you're connected
-- Raises (errcode P0001) with a short code for everything that is refused:
--   not_signed_in, self, note_too_long, note_contact, not_available,
--   try_later, daily_limit.
create function public.send_connection_request(
  p_to uuid,
  p_note text default null,
  p_community uuid default null,
  p_offering uuid default null
)
returns table (request_id uuid, outcome text)
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_open public.connection_requests;
  v_community uuid;
  v_offering uuid;
  v_id uuid;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_to is null or p_to = v_me then raise exception 'self'; end if;
  if char_length(v_note) > 280 then raise exception 'note_too_long'; end if;
  if private.has_contact_info(v_note) then raise exception 'note_contact'; end if;

  perform private.lock_pair(v_me, p_to);

  -- Only a fellow member who can be found in people search, never a guest,
  -- never across a block. One message for all of these, so a block is never
  -- revealed.
  if private.is_guest(p_to)
     or not private.shares_community(p_to)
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

  -- They said no recently, or you've asked them too often.
  if exists (
       select 1 from public.connection_requests c
       where c.from_user = v_me and c.to_user = p_to and c.status = 'declined'
         and c.responded_at > now() - interval '30 days')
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

  -- Context only if it's true: a community you share, an offering of theirs
  -- you can see.
  select m.community_id into v_community
  from public.memberships m
  join public.memberships theirs on theirs.community_id = m.community_id and theirs.user_id = p_to
  where m.user_id = v_me
  order by (m.community_id = p_community) desc nulls last, m.joined_at
  limit 1;

  select o.id into v_offering
  from public.offerings o
  where o.id = p_offering and o.user_id = p_to and o.is_active and o.visibility <> 'hidden';

  insert into public.connection_requests (from_user, to_user, context_community_id, context_offering_id, note)
  values (v_me, p_to, v_community, v_offering, v_note)
  returning id into v_id;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_community, 'connection.requested', v_id);

  return query select v_id, 'sent'::text;
end;
$$;

-- Answering, withdrawing --------------------------------------------------------------

-- Only the recipient, only while pending. Raises not_found or not_pending.
create function public.respond_connection_request(p_request uuid, p_accept boolean)
returns public.connection_status
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_row public.connection_requests;
  v_status public.connection_status := case when p_accept then 'accepted' else 'declined' end;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_accept is null then raise exception 'not_found'; end if;

  select * into v_row from public.connection_requests where id = p_request and to_user = v_me;
  if not found then raise exception 'not_found'; end if;
  perform private.lock_pair(v_row.from_user, v_row.to_user);
  select * into v_row from public.connection_requests where id = p_request for update;
  if v_row.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_accept and private.is_blocked_between(v_row.from_user, v_me) then raise exception 'not_pending'; end if;

  update public.connection_requests
  set status = v_status, responded_at = now()
  where id = p_request;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_row.context_community_id,
          case when p_accept then 'connection.accepted' else 'connection.declined' end, p_request);

  return v_status;
end;
$$;

-- Only the sender, only while pending.
create function public.withdraw_connection_request(p_request uuid)
returns public.connection_status
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_row public.connection_requests;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;

  select * into v_row from public.connection_requests where id = p_request and from_user = v_me;
  if not found then raise exception 'not_found'; end if;
  perform private.lock_pair(v_row.from_user, v_row.to_user);
  select * into v_row from public.connection_requests where id = p_request for update;
  if v_row.status <> 'pending' then raise exception 'not_pending'; end if;

  update public.connection_requests
  set status = 'withdrawn', responded_at = now()
  where id = p_request;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_row.context_community_id, 'connection.withdrawn', p_request);

  return 'withdrawn';
end;
$$;

-- Blocking --------------------------------------------------------------------------------

-- Anyone you can currently see (a fellow member, a connection, or someone who
-- sent you a request). Idempotent.
create function public.block_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_user is null or p_user = v_me then raise exception 'self'; end if;
  if not (
    private.shares_community(p_user)
    or exists (select 1 from public.connection_requests c
               where (c.from_user = p_user and c.to_user = v_me) or (c.from_user = v_me and c.to_user = p_user))
  ) then
    raise exception 'not_found';
  end if;

  perform private.lock_pair(v_me, p_user);

  insert into public.member_blocks (blocker_id, blocked_id) values (v_me, p_user)
  on conflict do nothing;

  -- Their pending request to me: declined. Mine to them, or a connection
  -- either way: withdrawn (ended). To them it looks like any other no.
  update public.connection_requests
  set status = case when to_user = v_me and status = 'pending' then 'declined'::public.connection_status
                    else 'withdrawn'::public.connection_status end,
      responded_at = now()
  where status in ('pending', 'accepted')
    and ((from_user = v_me and to_user = p_user) or (from_user = p_user and to_user = v_me));

  insert into public.events (user_id, name) values (v_me, 'member.blocked');
end;
$$;

create function public.unblock_member(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.member_blocks where blocker_id = auth.uid() and blocked_id = p_user;
$$;

-- Contact reveal ----------------------------------------------------------------------------

-- The contact each of the given people chose to share with connections, for
-- those you're connected to right now and neither of you has blocked.
create function public.connection_contacts(p_users uuid[])
returns table (user_id uuid, method public.contact_method, value text)
language sql stable security definer set search_path = '' as $$
  select pc.user_id, pc.method, pc.value
  from public.profile_contacts pc
  where auth.uid() is not null
    and pc.user_id = any (p_users[1:100])
    and pc.user_id <> auth.uid()
    and pc.share_with_connections
    and private.is_connected(pc.user_id)
    and not private.is_blocked_between(auth.uid(), pc.user_id);
$$;

-- Demo ------------------------------------------------------------------------------------------

-- A sample neighbour "accepts" or "declines" a guest's pending request.
create function public.demo_sample_connection_response(p_request uuid, p_accept boolean)
returns public.connection_status
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_row public.connection_requests;
  v_status public.connection_status := case when p_accept then 'accepted' else 'declined' end;
begin
  if not private.is_guest(v_me) then
    raise exception 'Demo responses are only for guests' using errcode = '42501';
  end if;
  select * into v_row from public.connection_requests where id = p_request and from_user = v_me for update;
  if not found or v_row.status <> 'pending' or p_accept is null
     or not exists (select 1 from public.memberships m join public.communities c on c.id = m.community_id
                    where m.user_id = v_row.to_user and c.is_sample) then
    raise exception 'not_pending';
  end if;

  update public.connection_requests
  set status = v_status, responded_at = now(), is_simulated = true
  where id = p_request;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_row.context_community_id, 'demo.connection_response', p_request);
  return v_status;
end;
$$;

-- A sample neighbour asks to connect with the guest, so the inbox can be tried.
-- One at a time; returns null when nobody is left to ask.
create function public.demo_sample_connection_request() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_person uuid;
  v_name text;
  v_community uuid;
  v_community_name text;
  v_offering public.offerings;
  v_id uuid;
begin
  if not private.is_guest(v_me) then
    raise exception 'Demo requests are only for guests' using errcode = '42501';
  end if;
  if exists (select 1 from public.connection_requests where to_user = v_me and status = 'pending' and is_simulated) then
    return null;
  end if;

  select m.user_id, p.display_name, c.id, c.name into v_person, v_name, v_community, v_community_name
  from public.memberships mine
  join public.communities c on c.id = mine.community_id and c.is_sample
  join public.memberships m on m.community_id = c.id and m.user_id <> v_me
  join public.profiles p on p.id = m.user_id
  where mine.user_id = v_me
    and not private.is_guest(m.user_id)
    and not exists (select 1 from public.connection_requests r
                    where (r.from_user = m.user_id and r.to_user = v_me) or (r.from_user = v_me and r.to_user = m.user_id))
  order by (m.role = 'admin') desc, m.joined_at, m.user_id
  limit 1;
  if v_person is null then return null; end if;

  select o.* into v_offering from public.offerings o
  where o.user_id = v_person and o.kind <> 'interest' and o.is_active and o.visibility <> 'hidden'
  order by o.created_at limit 1;

  insert into public.connection_requests (from_user, to_user, context_community_id, context_offering_id, note, is_simulated)
  values (
    v_person, v_me, v_community, v_offering.id,
    'Hi, welcome to ' || v_community_name || '! I''m ' || split_part(v_name, ' ', 1) || '.'
      || coalesce(' If you ever need help with ' || lower(left(v_offering.label, 1)) || substr(v_offering.label, 2) || ', I''m around.', '')
      || ' Happy to connect.',
    true
  )
  returning id into v_id;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_community, 'demo.connection_request', v_id);
  return v_id;
end;
$$;

-- Privileges ------------------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
