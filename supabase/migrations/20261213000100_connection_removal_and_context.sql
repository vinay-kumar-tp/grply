-- Phase 3C: removing a connection, and connecting from a reply
-- ---------------------------------------------------------------------------
-- 1. Remove: either person in an accepted connection can end it without
--    blocking. The row becomes 'removed' with who and when (kept for the
--    record, never deleted). is_connected() only counts 'accepted', so contact
--    access through connection_contacts() ends with the same statement.
--    Direction matters: if A removes B, B can't ask A again for 30 days; A can
--    ask B any time (subject to the usual rules). It is not a decline and not
--    a block, and it never touches member_blocks.
-- 2. Context: the person who asked a request can connect from its replies,
--    keeping the request and reply as context. The database checks the sender
--    wrote the request, the reply belongs to it, the sender may see both,
--    and the person asked is the reply's author or the GRPLY member it
--    recommends. Anything else is refused (bad_context), so context can't be
--    made up.
-- ---------------------------------------------------------------------------

alter table public.connection_requests
  add column removed_by uuid references public.profiles (id) on delete set null,
  add column removed_at timestamptz,
  add column context_request_id uuid references public.requests (id) on delete set null,
  add column context_reply_id uuid references public.replies (id) on delete set null,
  add constraint connection_requests_removed_has_time check ((status = 'removed') = (removed_at is not null));

-- The directional cooldown looks these up.
create index connection_requests_removed_idx on public.connection_requests (removed_by, removed_at)
  where status = 'removed';

-- Sending, now with request/reply context and the removal cooldown ----------------
-- Same outcomes and refusal codes as before, plus bad_context.

drop function public.send_connection_request(uuid, text, uuid, uuid);

create function public.send_connection_request(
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
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_to is null or p_to = v_me then raise exception 'self'; end if;
  if char_length(v_note) > 280 then raise exception 'note_too_long'; end if;
  if private.has_contact_info(v_note) then raise exception 'note_contact'; end if;

  perform private.lock_pair(v_me, p_to);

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

  select o.id into v_offering
  from public.offerings o
  where o.id = p_offering and o.user_id = p_to and o.is_active and o.visibility <> 'hidden';

  insert into public.connection_requests
    (from_user, to_user, context_community_id, context_offering_id, context_request_id, context_reply_id, note)
  values (v_me, p_to, v_community, v_offering, p_request, p_reply, v_note)
  returning id into v_id;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_community, 'connection.requested', v_id);

  return query select v_id, 'sent'::text;
end;
$$;

-- Removing ------------------------------------------------------------------------------

-- Either person in an accepted connection. Raises not_connected otherwise.
create function public.remove_connection(p_user uuid)
returns public.connection_status
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_row public.connection_requests;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_user is null or p_user = v_me then raise exception 'self'; end if;

  perform private.lock_pair(v_me, p_user);

  select * into v_row from public.connection_requests c
  where c.status = 'accepted'
    and ((c.from_user = v_me and c.to_user = p_user) or (c.from_user = p_user and c.to_user = v_me))
  for update;
  if not found then raise exception 'not_connected'; end if;

  update public.connection_requests
  set status = 'removed', removed_by = v_me, removed_at = now()
  where id = v_row.id;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_row.context_community_id, 'connection.removed', v_row.id);

  return 'removed';
end;
$$;

-- Privileges ------------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
