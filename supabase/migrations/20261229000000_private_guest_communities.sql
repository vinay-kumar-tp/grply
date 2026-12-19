-- Private guest-created communities are disabled until explicitly enabled in
-- the isolated demo database. They cannot be joined or discovered by others.
alter table public.communities
  add column demo_owner_id uuid references auth.users(id) on delete cascade,
  add constraint private_demo_is_sample check (demo_owner_id is null or is_sample);

create table private.demo_settings (
  id boolean primary key default true check (id),
  guest_community_creation boolean not null default false
);
insert into private.demo_settings (id) values (true);
alter table private.demo_settings enable row level security;
revoke all on private.demo_settings from public, anon, authenticated;

create function private.keep_guest_community_private() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.demo_owner_id is not null and
    (not new.is_sample or new.discovery_policy <> 'off' or new.allow_name_external or not new.join_approval) then
    raise exception 'Private demo communities cannot be shared' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger keep_guest_community_private before insert or update on public.communities
  for each row execute function private.keep_guest_community_private();

create function private.prevent_private_demo_discovery() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.communities c
    where c.id in (new.source_community_id, new.destination_community_id) and c.demo_owner_id is not null
  ) then
    raise exception 'Private demo communities cannot participate in discovery' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger prevent_private_demo_discovery before insert or update on public.community_discovery_requests
  for each row execute function private.prevent_private_demo_discovery();

drop policy "business workspace sees sample community metadata" on public.communities;
create policy "business workspace sees sample community metadata" on public.communities
  for select to authenticated
  using (is_sample and demo_owner_id is null and not private.is_guest(auth.uid()));

create or replace function public.preview_community(p_code text)
returns table (name text, description text, locality text, city text, kind text, is_sample boolean, member_count bigint)
language sql stable security definer set search_path = '' as $$
  select c.name, c.description, c.locality, c.city, c.kind, c.is_sample,
         (select count(*) from public.memberships m
           where m.community_id = c.id and not private.is_guest(m.user_id))
  from public.communities c
  where c.invite_code = upper(trim(p_code))
    and (c.demo_owner_id is null or c.demo_owner_id = auth.uid());
$$;

create or replace function public.preview_request(p_request uuid)
returns table (community_name text, category_slug text, is_sample boolean)
language sql stable security definer set search_path = '' as $$
  select c.name, r.category_slug, c.is_sample
  from public.requests r
  join public.communities c on c.id = r.community_id
  where r.id = p_request and not r.is_hidden
    and (c.demo_owner_id is null or c.demo_owner_id = auth.uid());
$$;

create or replace function public.join_community(p_code text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_community uuid;
  v_sample boolean;
  v_approval boolean;
  v_guest boolean := private.is_guest(auth.uid());
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a community' using errcode = '28000';
  end if;

  select c.id, c.is_sample, c.join_approval into v_community, v_sample, v_approval
    from public.communities c
   where c.invite_code = upper(trim(p_code))
     and (c.demo_owner_id is null or c.demo_owner_id = auth.uid());

  if v_community is null then
    raise exception 'That invite code is not valid' using errcode = 'GRP01';
  end if;
  if v_sample and not v_guest then
    raise exception 'This is a demo community. Open it as a guest to try GRPLY.' using errcode = 'GRP02';
  end if;
  if v_guest and not v_sample then
    raise exception 'Guests can only explore demo communities. Sign in to join a real one.' using errcode = 'GRP03';
  end if;
  if exists (select 1 from public.memberships m where m.community_id = v_community and m.user_id = auth.uid()) then
    return v_community;
  end if;

  perform private.lock_community_removal(v_community);
  if exists (select 1 from private.community_removals r where r.community_id = v_community and r.user_id = auth.uid()) then
    raise exception 'You can''t join this community. Please contact its admin.' using errcode = 'GRP04';
  end if;
  if v_approval then
    raise exception 'This community needs its admin to approve new members.' using errcode = 'GRP05';
  end if;
  insert into public.memberships (community_id, user_id)
  values (v_community, auth.uid()) on conflict do nothing;
  return v_community;
end;
$$;

create function public.create_guest_demo_community(
  p_name text, p_description text, p_kind text, p_locality text, p_city text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_base text;
begin
  if auth.uid() is null or not private.is_guest(auth.uid())
     or not coalesce((select s.guest_community_creation from private.demo_settings s where s.id), false) then
    raise exception 'Guest community creation is unavailable' using errcode = '42501';
  end if;
  if char_length(v_name) not between 3 and 60
     or p_kind not in ('residential', 'interest', 'marketplace', 'professional')
     or char_length(btrim(coalesce(p_locality, ''))) not between 1 and 60
     or char_length(btrim(coalesce(p_city, ''))) not between 1 and 60
     or char_length(coalesce(p_description, '')) > 300 then
    raise exception 'Invalid community details' using errcode = '22023';
  end if;

  perform 1 from public.profiles where id = auth.uid() for update;
  if (select count(*) from public.communities where demo_owner_id = auth.uid()) >= 3 then
    raise exception 'You can create up to 3 demo communities' using errcode = 'GRP09';
  end if;
  v_base := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  v_base := trim(both '-' from left(coalesce(nullif(v_base, ''), 'community'), 40));
  insert into public.communities
    (slug, name, description, kind, locality, city, is_sample, join_approval, created_by, demo_owner_id)
  values (
    v_base || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6),
    v_name, nullif(btrim(coalesce(p_description, '')), ''), p_kind,
    btrim(p_locality), btrim(p_city), true, true, auth.uid(), auth.uid()
  ) returning id into v_id;
  insert into public.memberships (community_id, user_id, role) values (v_id, auth.uid(), 'admin');
  return v_id;
end;
$$;
revoke all on function public.create_guest_demo_community(text, text, text, text, text) from public, anon;
grant execute on function public.create_guest_demo_community(text, text, text, text, text) to authenticated;

create function public.delete_guest_demo_communities() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if auth.uid() is null or not private.is_guest(auth.uid()) then
    raise exception 'Only guests can remove their demo communities' using errcode = '42501';
  end if;
  delete from public.communities where demo_owner_id = auth.uid();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.delete_guest_demo_communities() from public, anon;
grant execute on function public.delete_guest_demo_communities() to authenticated;
