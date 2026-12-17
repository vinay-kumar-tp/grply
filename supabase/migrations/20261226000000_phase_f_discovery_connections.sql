alter table public.connection_requests
  add column context_discovery_request_id uuid
  references public.community_discovery_requests (id) on delete restrict;

create function private.discovery_connection_offering(
  p_request uuid,
  p_requester uuid,
  p_candidate uuid,
  p_offering uuid
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_request public.community_discovery_requests%rowtype;
  v_entitlement private.discovery_credit_entitlements%rowtype;
  v_offering uuid;
begin
  if auth.uid() is null or auth.uid() is distinct from p_requester then
    return null;
  end if;

  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request
     and r.requester_id = p_requester
   for share;
  if not found or not private.can_use_community_discovery_grant(
    v_request.id,
    v_request.requester_id,
    v_request.source_community_id,
    v_request.destination_community_id,
    v_request.requirement,
    v_request.category_slug
  ) then
    return null;
  end if;

  if not (
    (select c.is_sample from public.communities c where c.id = v_request.destination_community_id)
    and private.is_synthetic_sample_user(p_requester)
    and private.is_synthetic_sample_user(p_candidate)
  ) then
    return null;
  end if;

  select * into v_entitlement
    from private.discovery_credit_entitlements e
   where e.request_id = v_request.id
     and e.requester_id = p_requester
     and e.destination_community_id = v_request.destination_community_id
     and e.expires_at > now()
   for share;
  if not found then
    return null;
  end if;

  select m.offering_id into v_offering
    from private.discovery_match_candidates(v_request.id) m
   where m.candidate_user_id = p_candidate
     and m.offering_id = p_offering
   limit 1;
  return v_offering;
end;
$$;
revoke all on function private.discovery_connection_offering(uuid, uuid, uuid, uuid) from public, anon, authenticated;

create or replace function private.require_discovery_approval_for_cross_connection()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    if new.scope = 'cross_community' then
      if new.context_discovery_request_id is null
         or private.discovery_connection_offering(
           new.context_discovery_request_id,
           new.from_user,
           new.to_user,
           new.context_offering_id
         ) is null then
        raise exception 'cross_community_approval_required' using errcode = 'P0001';
      end if;
    elsif new.context_discovery_request_id is not null then
      raise exception 'cross_community_approval_required' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger connection_requests_require_discovery_approval on public.connection_requests;
create trigger connection_requests_require_discovery_approval
  before insert or update of scope, context_discovery_request_id, context_offering_id, from_user, to_user
  on public.connection_requests
  for each row execute function private.require_discovery_approval_for_cross_connection();

drop function public.send_connection_request(uuid, text, uuid, uuid, uuid, uuid);
create function public.send_connection_request(
  p_to uuid,
  p_note text default null,
  p_community uuid default null,
  p_offering uuid default null,
  p_request uuid default null,
  p_reply uuid default null,
  p_discovery_request uuid default null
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
  if p_discovery_request is not null and (p_request is not null or p_reply is not null) then
    raise exception 'bad_context';
  end if;

  perform private.lock_pair(v_me, p_to);

  v_cross := p_discovery_request is not null or not private.shares_community(p_to);
  if private.is_guest(p_to)
     or (
       v_cross and p_discovery_request is null
       and not private.can_connect_across(v_me, p_to)
     )
     or not coalesce((select p.discoverable from public.profiles p where p.id = p_to), false)
     or private.is_blocked_between(v_me, p_to)
     or private.removal_barrier(v_me, p_to) then
    raise exception 'not_available';
  end if;

  if p_discovery_request is not null then
    v_offering := private.discovery_connection_offering(
      p_discovery_request, v_me, p_to, p_offering
    );
    if v_offering is null then raise exception 'not_available'; end if;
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

  if p_request is not null or p_reply is not null then
    select rq.community_id, rq.author_id as asker, rq.is_hidden as request_hidden,
           rp.author_id as replier, rp.kind, rp.recommended_user_id, rp.is_hidden as reply_hidden
    into v_ctx
    from public.replies rp
    join public.requests rq on rq.id = rp.request_id
    where rp.id = p_reply and rq.id = p_request;

    if not found
       or v_ctx.asker is distinct from v_me
       or not private.is_member(v_ctx.community_id)
       or (v_ctx.request_hidden and v_ctx.asker is distinct from v_me)
       or (v_ctx.asker is not null and v_ctx.asker <> v_me and private.is_guest(v_ctx.asker))
       or v_ctx.reply_hidden
       or not coalesce(v_ctx.replier = p_to or (v_ctx.kind = 'recommend' and v_ctx.recommended_user_id = p_to), false)
       or not private.is_member_of(v_ctx.community_id, p_to) then
      raise exception 'bad_context';
    end if;
    v_community := v_ctx.community_id;
  elsif p_discovery_request is null then
    select m.community_id into v_community
      from public.memberships m
      join public.memberships theirs on theirs.community_id = m.community_id and theirs.user_id = p_to
     where m.user_id = v_me
     order by (m.community_id = p_community) desc nulls last, m.joined_at
     limit 1;
  end if;

  if p_discovery_request is null then
    select o.id into v_offering
      from public.offerings o
     where o.id = p_offering and o.user_id = p_to and o.is_active
       and (case when v_cross then o.visibility = 'external' else o.visibility <> 'hidden' end);
  end if;

  insert into public.connection_requests
    (from_user, to_user, context_community_id, context_offering_id, context_request_id,
     context_reply_id, context_discovery_request_id, note, scope)
  values (v_me, p_to, v_community, v_offering, p_request,
          p_reply, p_discovery_request, v_note,
          case when v_cross then 'cross_community' else 'community' end)
  returning id into v_id;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_community, 'connection.requested', v_id);

  return query select v_id, 'sent'::text;
end;
$$;
revoke all on function public.send_connection_request(uuid, text, uuid, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.send_connection_request(uuid, text, uuid, uuid, uuid, uuid, uuid) to authenticated;

drop function public.get_unlocked_discovery_profiles(uuid);
create function public.get_unlocked_discovery_profiles(p_request uuid)
returns table (
  candidate_id uuid,
  offering_id uuid,
  display_name text,
  avatar_url text,
  headline text,
  locality text,
  offering_kind public.offering_kind,
  offering_label text,
  match_reason text,
  network_familiarity text
)
language plpgsql security definer set search_path = '' as $$
declare
  v_request public.community_discovery_requests%rowtype;
  v_entitlement private.discovery_credit_entitlements%rowtype;
  v_familiarity text;
begin
  if auth.uid() is null then
    raise exception 'discovery_unlock_not_available' using errcode = '42501';
  end if;

  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request
     and r.requester_id = auth.uid()
   for share;
  if not found or not private.can_use_community_discovery_grant(
    v_request.id,
    v_request.requester_id,
    v_request.source_community_id,
    v_request.destination_community_id,
    v_request.requirement,
    v_request.category_slug
  ) then
    raise exception 'discovery_unlock_not_available' using errcode = '42501';
  end if;

  if not (
    (select c.is_sample from public.communities c where c.id = v_request.destination_community_id)
    and private.is_synthetic_sample_user(auth.uid())
  ) then
    raise exception 'discovery_unlock_not_available' using errcode = '42501';
  end if;

  select * into v_entitlement
    from private.discovery_credit_entitlements e
   where e.request_id = v_request.id
     and e.requester_id = auth.uid()
     and e.destination_community_id = v_request.destination_community_id
     and e.expires_at > now()
   for share;
  if not found then
    raise exception 'discovery_unlock_required' using errcode = '42501';
  end if;

  v_familiarity := private.discovery_network_familiarity(v_request.id);

  return query
    select
      matches.candidate_user_id,
      matches.offering_id,
      p.display_name,
      p.avatar_url,
      p.headline,
      coalesce(nullif(o.service_area, ''), p.locality),
      o.kind,
      o.label,
      matches.match_reason,
      v_familiarity
    from private.discovery_match_candidates(v_request.id) matches
    join public.profiles p on p.id = matches.candidate_user_id
    join public.offerings o
      on o.id = matches.offering_id
     and o.user_id = matches.candidate_user_id
    order by p.display_name, o.label;
end;
$$;
revoke all on function public.get_unlocked_discovery_profiles(uuid) from public, anon;
grant execute on function public.get_unlocked_discovery_profiles(uuid) to authenticated;
