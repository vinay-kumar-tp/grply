create function private.lock_community_removal(p_community uuid)
returns void
language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(
    hashtextextended('community-removal:' || p_community::text, 3)
  );
$$;
revoke all on function private.lock_community_removal(uuid) from public, anon, authenticated;

create function private.guard_membership_insert_after_removal()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_community_removal(new.community_id);
  if exists (
    select 1
      from private.community_removals r
     where r.community_id = new.community_id
       and r.user_id = new.user_id
  ) then
    raise exception 'You can''t join this community. Please contact its admin.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_membership_insert_after_removal() from public, anon, authenticated;

create trigger memberships_guard_removed_member
  before insert on public.memberships
  for each row execute function private.guard_membership_insert_after_removal();

create function private.end_connections_to_removed_members_on_join()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_removed_user uuid;
begin
  for v_removed_user in
    select r.user_id
      from private.community_removals r
     where r.community_id = new.community_id
     order by r.user_id
  loop
    perform private.lock_pair(new.user_id, v_removed_user);

    update public.connection_requests c
       set status = 'withdrawn',
           responded_at = now()
     where c.status in ('pending', 'accepted')
       and (
         (c.from_user = new.user_id and c.to_user = v_removed_user)
         or (c.from_user = v_removed_user and c.to_user = new.user_id)
       );
  end loop;
  return new;
end;
$$;
revoke all on function private.end_connections_to_removed_members_on_join() from public, anon, authenticated;

create trigger memberships_end_connections_to_removed_members
  after insert on public.memberships
  for each row execute function private.end_connections_to_removed_members_on_join();

create or replace function public.remove_member(p_community uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_role public.membership_role;
  v_other uuid;
  v_ended integer;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.is_real_community_admin(p_community) then raise exception 'not_found'; end if;
  if p_user is null or p_user = auth.uid() then raise exception 'self'; end if;

  perform private.lock_community_removal(p_community);

  if not private.is_real_community_admin(p_community) then raise exception 'not_found'; end if;
  select role into v_role
    from public.memberships
   where community_id = p_community
     and user_id = p_user
   for update;
  if v_role is null then raise exception 'not_found'; end if;
  if v_role = 'admin' then raise exception 'is_admin'; end if;

  for v_other in
    select m.user_id
      from public.memberships m
     where m.community_id = p_community
       and m.user_id <> p_user
     order by m.user_id
  loop
    perform private.lock_pair(p_user, v_other);
  end loop;

  delete from public.memberships
   where community_id = p_community
     and user_id = p_user;
  insert into private.community_removals (community_id, user_id, removed_by)
  values (p_community, p_user, auth.uid())
  on conflict (community_id, user_id)
  do update set removed_by = excluded.removed_by, removed_at = now();

  insert into public.moderation_actions (community_id, actor_id, action, target_type, target_id)
  values (p_community, auth.uid(), 'remove_member', 'profile', p_user);

  update public.connection_requests c
     set status = 'withdrawn',
         responded_at = now()
   where c.status in ('pending', 'accepted')
     and (
       (c.from_user = p_user and c.to_user in (
         select m.user_id from public.memberships m where m.community_id = p_community
       ))
       or
       (c.to_user = p_user and c.from_user in (
         select m.user_id from public.memberships m where m.community_id = p_community
       ))
     );
  get diagnostics v_ended = row_count;

  if v_ended > 0 then
    insert into public.moderation_actions (community_id, actor_id, action, target_type, target_id)
    values (p_community, auth.uid(), 'end_connections', 'profile', p_user);
  end if;
end;
$$;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

create or replace function public.join_community(p_code text)
returns uuid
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

  perform private.lock_community_removal(v_community);
  if exists (
    select 1 from private.community_removals r
     where r.community_id = v_community
       and r.user_id = auth.uid()
  ) then
    raise exception 'You can''t join this community. Please contact its admin.' using errcode = 'GRP04';
  end if;

  insert into public.memberships (community_id, user_id)
  values (v_community, auth.uid())
  on conflict do nothing;

  return v_community;
end;
$$;
revoke all on function public.join_community(text) from public, anon;
grant execute on function public.join_community(text) to authenticated;
