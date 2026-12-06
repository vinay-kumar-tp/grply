-- Phase 2C: replies, helpful votes, solving, and labelled demo responses
-- ---------------------------------------------------------------------------
-- * No replying to your own request.
-- * An "offer" reply may link one of the replier's own offerings.
-- * The reply that solved a request can't be deleted (the asker chose it).
-- * helped_neighbours(): distinct neighbours whose request was solved by a
--   person's reply. Only real (non-simulated) replies count. It runs with the
--   viewer's own permissions, so it only counts what they're allowed to see.
-- * Demo responses for solo judges (guests in sample communities only):
--     demo_sample_reply(request): one labelled reply from the best-matching
--       sample neighbour on the guest's own request.
--     demo_sample_helpful(reply): the sample asker marks the guest's reply
--       helpful.
--   Both rows are marked is_simulated, never counted as real activity, and
--   invisible to every other guest.
-- ---------------------------------------------------------------------------

alter table public.replies
  add column offering_id uuid references public.offerings (id) on delete set null;

revoke insert on public.replies from authenticated;
grant insert (request_id, author_id, kind, body, recommended_user_id, ext_name, ext_trade, ext_area, offering_id)
  on public.replies to authenticated;

-- Replying ------------------------------------------------------------------

drop policy "members reply to requests they can see" on public.replies;
create policy "members reply to others' requests they can see" on public.replies
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and not is_hidden
    and not is_simulated
    and exists (
      select 1 from public.requests r
      where r.id = request_id
        and private.is_member(r.community_id)
        -- No self-replies: the asker solves or edits instead.
        and r.author_id is distinct from auth.uid()
        and (recommended_user_id is null or private.is_member_of(r.community_id, recommended_user_id))
    )
    -- An offer can only point at the replier's own offering.
    and (offering_id is null or exists (
      select 1 from public.offerings o where o.id = offering_id and o.user_id = auth.uid()
    ))
  );

-- Recommending yourself isn't a recommendation.
alter table public.replies
  add constraint replies_not_self_recommended check (recommended_user_id is distinct from author_id);

drop policy "authors delete their replies" on public.replies;
create policy "authors delete their replies unless chosen as the solution" on public.replies
  for delete to authenticated
  using (
    author_id = auth.uid()
    and not exists (select 1 from public.requests r where r.solved_reply_id = replies.id)
  );

-- A simulated demo reply isn't a neighbour's contribution, so it doesn't stop
-- the asker deleting their request (it is removed along with it).
create or replace function private.request_has_replies(p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.replies r where r.request_id = p_request and not r.is_simulated);
$$;

-- Contribution signal ---------------------------------------------------------

create function public.helped_neighbours(p_user uuid) returns integer
language sql stable security invoker set search_path = '' as $$
  select count(distinct r.author_id)::integer
  from public.requests r
  join public.replies a on a.id = r.solved_reply_id and a.request_id = r.id
  where r.status = 'solved'
    and a.author_id = p_user
    and not a.is_simulated
    and r.author_id is not null
    and r.author_id <> p_user;
$$;

-- Demo responses --------------------------------------------------------------

create function public.demo_sample_reply(p_request uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_request public.requests;
  v_sample boolean;
  v_person uuid;
  v_offering public.offerings;
  v_body text;
  v_reply uuid;
begin
  if not private.is_guest(auth.uid()) then
    raise exception 'Demo responses are only for guests' using errcode = '42501';
  end if;

  select * into v_request from public.requests where id = p_request;
  select c.is_sample into v_sample from public.communities c where c.id = v_request.community_id;
  if v_request.id is null or v_request.author_id <> auth.uid() or not coalesce(v_sample, false) then
    raise exception 'Only on your own request in a sample community' using errcode = '42501';
  end if;

  -- One simulated reply per request is enough to show the flow.
  if exists (select 1 from public.replies where request_id = p_request and is_simulated) then
    return null;
  end if;

  -- The sample neighbour whose offering best fits the request's topic.
  select o.* into v_offering
  from public.offerings o
  join public.memberships m on m.user_id = o.user_id and m.community_id = v_request.community_id
  where o.kind <> 'interest' and o.is_active and o.visibility <> 'hidden'
    and o.category_slug = v_request.category_slug
    and not private.is_guest(o.user_id)
  order by extensions.word_similarity(o.label, v_request.title || ' ' || coalesce(v_request.body, '')) desc,
           (o.kind = 'service') desc, o.created_at
  limit 1;

  if v_offering.id is not null then
    v_person := v_offering.user_id;
    v_body := 'I offer ' || lower(left(v_offering.label, 1)) || substr(v_offering.label, 2)
      || coalesce(' (' || v_offering.note || ')', '')
      || '. If that fits what you need, I''d be glad to help.';
  else
    -- Nobody offers this topic: the community admin points them onward.
    select m.user_id into v_person
    from public.memberships m
    where m.community_id = v_request.community_id and m.role = 'admin' and not private.is_guest(m.user_id)
    limit 1;
    v_body := 'Nobody here lists this yet. I''ll mention it at the next committee meeting, and anyone who knows someone can recommend them here.';
  end if;

  if v_person is null then
    return null;
  end if;

  insert into public.replies (request_id, author_id, kind, body, offering_id, is_simulated)
  values (
    p_request, v_person,
    (case when v_offering.id is null then 'answer' else 'offer' end)::public.reply_kind,
    v_body, v_offering.id, true
  )
  returning id into v_reply;

  insert into public.events (user_id, community_id, name, entity_id)
  values (auth.uid(), v_request.community_id, 'demo.sample_reply', v_reply);

  return v_reply;
end;
$$;

create function public.demo_sample_helpful(p_reply uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_asker uuid;
  v_community uuid;
  v_sample boolean;
begin
  if not private.is_guest(auth.uid()) then
    raise exception 'Demo responses are only for guests' using errcode = '42501';
  end if;

  select r.author_id, r.community_id, c.is_sample into v_asker, v_community, v_sample
  from public.replies a
  join public.requests r on r.id = a.request_id
  join public.communities c on c.id = r.community_id
  where a.id = p_reply and a.author_id = auth.uid();

  -- Only the guest's own reply, on a sample neighbour's request.
  if v_asker is null or not coalesce(v_sample, false) or private.is_guest(v_asker) then
    return false;
  end if;

  insert into public.helpful_votes (reply_id, user_id, is_simulated)
  values (p_reply, v_asker, true)
  on conflict do nothing;

  insert into public.events (user_id, community_id, name, entity_id)
  values (auth.uid(), v_community, 'demo.sample_helpful', p_reply);

  return true;
end;
$$;

-- Privileges ----------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
