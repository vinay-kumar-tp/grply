-- Community creation, member roster and admin-approved joining.
--
-- * Anyone with a real account can start a community and becomes its admin.
-- * Communities created here require admin approval to join.
-- * An admin can upload a roster (name + mobile). It is private to that
--   community's admins and is only used to tell the admin whether a join
--   request's mobile number is on their list. A match never auto-approves.
-- * The mobile number on a join request is typed by the requester and is NOT
--   verified by an OTP, so it is evidence for the admin, not proof.

alter table public.communities
  add column join_approval boolean not null default false;

-- Roster -------------------------------------------------------------------

create function private.normalize_in_phone(p_phone text)
returns text
language sql immutable set search_path = '' as $$
  select case
    when d ~ '^[6-9][0-9]{9}$' then '+91' || d
    when d ~ '^91[6-9][0-9]{9}$' then '+' || d
    when d ~ '^0[6-9][0-9]{9}$' then '+91' || substr(d, 2)
  end
  from (select regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g') as d) s;
$$;

create table private.community_roster (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 80),
  phone text not null check (phone ~ '^\+91[6-9][0-9]{9}$'),
  created_at timestamptz not null default now(),
  unique (community_id, phone)
);
alter table private.community_roster enable row level security;
revoke all on private.community_roster from public, anon, authenticated;

create table private.community_roster_imports (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  imported_by uuid references public.profiles (id) on delete set null,
  row_count int not null,
  created_at timestamptz not null default now()
);
alter table private.community_roster_imports enable row level security;
revoke all on private.community_roster_imports from public, anon, authenticated;

-- Join requests --------------------------------------------------------------

create table public.community_join_requests (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  phone text not null check (phone ~ '^\+91[6-9][0-9]{9}$'),
  note text check (char_length(note) <= 140),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  roster_entry_id uuid references private.community_roster (id) on delete set null,
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index community_join_requests_one_pending
  on public.community_join_requests (community_id, user_id) where status = 'pending';
create index community_join_requests_community_idx
  on public.community_join_requests (community_id, status, created_at);
create index community_join_requests_user_idx
  on public.community_join_requests (user_id, created_at desc);

-- All access goes through the functions below.
alter table public.community_join_requests enable row level security;
revoke all on public.community_join_requests from public, anon, authenticated;

-- Create a community ---------------------------------------------------------

create function public.create_community(
  p_name text,
  p_description text,
  p_kind text,
  p_locality text,
  p_city text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_name text := trim(coalesce(p_name, ''));
  v_base text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to create a community' using errcode = '28000';
  end if;
  if private.is_guest(auth.uid()) then
    raise exception 'Guests can''t create communities. Sign in first.' using errcode = 'GRP03';
  end if;
  if char_length(v_name) < 3 or char_length(v_name) > 80 then
    raise exception 'Community names need 3 to 80 characters' using errcode = '22023';
  end if;
  if p_kind not in ('residential', 'interest', 'marketplace', 'professional') then
    raise exception 'Choose what kind of community this is' using errcode = '22023';
  end if;
  if (select count(*) from public.communities c
       where c.created_by = auth.uid() and not c.is_sample) >= 3 then
    raise exception 'You can create up to 3 communities' using errcode = 'GRP09';
  end if;

  v_base := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  v_base := trim(both '-' from left(coalesce(nullif(v_base, ''), 'community'), 40));

  insert into public.communities
    (slug, name, description, kind, locality, city, join_approval, created_by)
  values (
    v_base || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6),
    v_name,
    nullif(left(trim(coalesce(p_description, '')), 300), ''),
    p_kind,
    nullif(left(trim(coalesce(p_locality, '')), 60), ''),
    coalesce(nullif(trim(coalesce(p_city, '')), ''), 'Bengaluru'),
    true,
    auth.uid()
  )
  returning id into v_id;

  insert into public.memberships (community_id, user_id, role)
  values (v_id, auth.uid(), 'admin');

  return v_id;
end;
$$;
revoke all on function public.create_community(text, text, text, text, text) from public, anon;
grant execute on function public.create_community(text, text, text, text, text) to authenticated;

-- Joining ---------------------------------------------------------------------

-- Tells the invite page whether this invite needs an admin's approval.
create function public.invite_join_mode(p_code text)
returns text
language sql stable security definer set search_path = '' as $$
  select case when c.join_approval then 'approval' else 'open' end
    from public.communities c
   where c.invite_code = upper(trim(p_code)) and not c.is_sample
     and auth.uid() is not null;
$$;
revoke all on function public.invite_join_mode(text) from public, anon;
grant execute on function public.invite_join_mode(text) to authenticated;

-- Direct joining stays for open communities; approval communities refuse it.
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

  if exists (
    select 1 from public.memberships m
     where m.community_id = v_community and m.user_id = auth.uid()
  ) then
    return v_community;
  end if;

  perform private.lock_community_removal(v_community);
  if exists (
    select 1 from private.community_removals r
     where r.community_id = v_community
       and r.user_id = auth.uid()
  ) then
    raise exception 'You can''t join this community. Please contact its admin.' using errcode = 'GRP04';
  end if;

  if v_approval then
    raise exception 'This community needs its admin to approve new members.' using errcode = 'GRP05';
  end if;

  insert into public.memberships (community_id, user_id)
  values (v_community, auth.uid())
  on conflict do nothing;

  return v_community;
end;
$$;
revoke all on function public.join_community(text) from public, anon;
grant execute on function public.join_community(text) to authenticated;

create function public.request_to_join(p_code text, p_phone text, p_note text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_community uuid;
  v_sample boolean;
  v_approval boolean;
  v_phone text := private.normalize_in_phone(p_phone);
  v_note text := nullif(left(trim(coalesce(p_note, '')), 140), '');
  v_roster uuid;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a community' using errcode = '28000';
  end if;
  if private.is_guest(auth.uid()) then
    raise exception 'Guests can only explore demo communities. Sign in to join a real one.' using errcode = 'GRP03';
  end if;

  select c.id, c.is_sample, c.join_approval into v_community, v_sample, v_approval
    from public.communities c
   where c.invite_code = upper(trim(p_code));

  if v_community is null then
    raise exception 'That invite code is not valid' using errcode = 'GRP01';
  end if;
  if v_sample then
    raise exception 'This is a demo community. Open it as a guest to try GRPLY.' using errcode = 'GRP02';
  end if;
  if not v_approval then
    raise exception 'This community doesn''t need approval. Join it directly.' using errcode = 'GRP10';
  end if;
  if v_phone is null then
    raise exception 'Enter a valid 10-digit mobile number' using errcode = 'GRP06';
  end if;
  if exists (
    select 1 from public.memberships m
     where m.community_id = v_community and m.user_id = auth.uid()
  ) then
    raise exception 'You are already a member of this community' using errcode = 'GRP07';
  end if;

  perform private.lock_community_removal(v_community);
  if exists (
    select 1 from private.community_removals r
     where r.community_id = v_community and r.user_id = auth.uid()
  ) then
    raise exception 'You can''t join this community. Please contact its admin.' using errcode = 'GRP04';
  end if;

  select r.id into v_roster
    from private.community_roster r
   where r.community_id = v_community and r.phone = v_phone;

  select j.id into v_id
    from public.community_join_requests j
   where j.community_id = v_community and j.user_id = auth.uid() and j.status = 'pending';
  if v_id is not null then
    update public.community_join_requests
       set phone = v_phone, note = v_note, roster_entry_id = v_roster
     where id = v_id;
    return v_id;
  end if;

  if exists (
    select 1 from public.community_join_requests j
     where j.community_id = v_community and j.user_id = auth.uid()
       and j.status = 'rejected' and j.decided_at > now() - interval '24 hours'
  ) then
    raise exception 'Your last request was declined. Please try again tomorrow.' using errcode = 'GRP08';
  end if;
  if (select count(*) from public.community_join_requests j
       where j.user_id = auth.uid() and j.created_at > now() - interval '24 hours') >= 5 then
    raise exception 'You''ve sent a lot of requests today. Please try again tomorrow.' using errcode = 'GRP08';
  end if;

  insert into public.community_join_requests (community_id, user_id, phone, note, roster_entry_id)
  values (v_community, auth.uid(), v_phone, v_note, v_roster)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.request_to_join(text, text, text) from public, anon;
grant execute on function public.request_to_join(text, text, text) to authenticated;

create function public.cancel_join_request(p_request uuid)
returns void
language sql volatile security definer set search_path = '' as $$
  update public.community_join_requests
     set status = 'cancelled', decided_at = now()
   where id = p_request and user_id = auth.uid() and status = 'pending';
$$;
revoke all on function public.cancel_join_request(uuid) from public, anon;
grant execute on function public.cancel_join_request(uuid) to authenticated;

-- The requester's own requests: pending ones and recent decisions.
create function public.my_join_requests()
returns table (
  request_id uuid,
  community_id uuid,
  community_name text,
  invite_code text,
  status text,
  created_at timestamptz,
  decided_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select j.id, j.community_id, c.name, c.invite_code, j.status, j.created_at, j.decided_at
    from public.community_join_requests j
    join public.communities c on c.id = j.community_id
   where j.user_id = auth.uid()
     and (j.status = 'pending'
          or (j.status in ('approved', 'rejected') and j.decided_at > now() - interval '14 days'))
   order by j.created_at desc
   limit 20;
$$;
revoke all on function public.my_join_requests() from public, anon;
grant execute on function public.my_join_requests() to authenticated;

-- Admin: review ---------------------------------------------------------------

create function public.count_pending_join_requests(p_community uuid)
returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int
    from public.community_join_requests j
   where j.community_id = p_community and j.status = 'pending'
     and private.is_community_admin(p_community);
$$;
revoke all on function public.count_pending_join_requests(uuid) from public, anon;
grant execute on function public.count_pending_join_requests(uuid) to authenticated;

-- The number is shown only as a hint; the admin's own roster is the check.
create function public.list_join_requests(p_community uuid)
returns table (
  request_id uuid,
  status text,
  display_name text,
  avatar_url text,
  headline text,
  locality text,
  phone_hint text,
  note text,
  roster_match boolean,
  roster_name text,
  roster_already_claimed boolean,
  via_discovery boolean,
  via_community_name text,
  created_at timestamptz,
  decided_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select j.id,
         j.status,
         p.display_name,
         p.avatar_url,
         p.headline,
         p.locality,
         '+91 ••••• ' || right(j.phone, 4),
         j.note,
         j.roster_entry_id is not null,
         r.full_name,
         exists (
           select 1
             from public.community_join_requests o
             join public.memberships m on m.community_id = o.community_id and m.user_id = o.user_id
            where o.roster_entry_id = j.roster_entry_id
              and o.status = 'approved'
              and o.user_id <> j.user_id
         ),
         d.source_community_id is not null,
         case when s.allow_name_external then s.name end,
         j.created_at,
         j.decided_at
    from public.community_join_requests j
    join public.profiles p on p.id = j.user_id
    left join private.community_roster r on r.id = j.roster_entry_id
    left join lateral (
      select x.source_community_id
        from public.community_discovery_requests x
       where x.requester_id = j.user_id
         and x.destination_community_id = j.community_id
         and x.status in ('invitation_offered', 'approved_for_matching')
       order by x.created_at desc
       limit 1
    ) d on true
    left join public.communities s on s.id = d.source_community_id
   where j.community_id = p_community
     and j.status in ('pending', 'approved', 'rejected')
     and private.is_community_admin(p_community)
   order by (j.status = 'pending') desc,
            case when j.status = 'pending' then j.created_at end asc,
            j.decided_at desc nulls last
   limit 60;
$$;
revoke all on function public.list_join_requests(uuid) from public, anon;
grant execute on function public.list_join_requests(uuid) to authenticated;

create function public.review_join_request(p_request uuid, p_decision text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_req public.community_join_requests;
begin
  if p_decision not in ('approve', 'reject') then
    raise exception 'Choose approve or reject' using errcode = '22023';
  end if;

  select * into v_req from public.community_join_requests where id = p_request for update;
  if not found or not private.is_community_admin(v_req.community_id) then
    raise exception 'Only a community admin can review join requests' using errcode = '42501';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'This request was already handled' using errcode = 'GRP11';
  end if;

  if p_decision = 'approve' then
    perform private.lock_community_removal(v_req.community_id);
    if exists (
      select 1 from private.community_removals r
       where r.community_id = v_req.community_id and r.user_id = v_req.user_id
    ) then
      raise exception 'This person was removed from the community and can''t be re-admitted here.' using errcode = 'GRP04';
    end if;
    insert into public.memberships (community_id, user_id)
    values (v_req.community_id, v_req.user_id)
    on conflict do nothing;
  end if;

  update public.community_join_requests
     set status = case p_decision when 'approve' then 'approved' else 'rejected' end,
         decided_by = auth.uid(),
         decided_at = now()
   where id = p_request;

  return case p_decision when 'approve' then 'approved' else 'rejected' end;
end;
$$;
revoke all on function public.review_join_request(uuid, text) from public, anon;
grant execute on function public.review_join_request(uuid, text) to authenticated;

-- Admin: roster ---------------------------------------------------------------

create function public.import_community_roster(p_community uuid, p_rows jsonb, p_attest boolean)
returns table (inserted_count int, updated_count int, invalid_count int, duplicate_count int)
language plpgsql security definer set search_path = '' as $$
declare
  v_total int;
  v_valid int;
  v_distinct int;
  v_ins int;
  v_upd int;
begin
  if auth.uid() is null or not private.is_community_admin(p_community) then
    raise exception 'Only a community admin can manage the member list' using errcode = '42501';
  end if;
  if exists (select 1 from public.communities c where c.id = p_community and c.is_sample) then
    raise exception 'Sample communities have no member list' using errcode = 'GRP12';
  end if;
  if p_attest is not true then
    raise exception 'Confirm you have permission to use this list' using errcode = 'GRP13';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Upload a list of names and mobile numbers' using errcode = '22023';
  end if;

  v_total := jsonb_array_length(p_rows);
  if v_total < 1 or v_total > 2000 then
    raise exception 'Upload between 1 and 2000 rows at a time' using errcode = 'GRP14';
  end if;
  if (select count(*) from private.community_roster r where r.community_id = p_community) >= 10000 then
    raise exception 'This member list is full (10,000 people)' using errcode = 'GRP14';
  end if;

  with parsed as (
    select left(trim(coalesce(x.name, '')), 80) as full_name,
           private.normalize_in_phone(x.phone) as phone
      from jsonb_to_recordset(p_rows) as x(name text, phone text)
  ), valid as (
    select full_name, phone from parsed where phone is not null and full_name <> ''
  ), dedup as (
    select distinct on (phone) full_name, phone from valid order by phone, full_name
  ), up as (
    insert into private.community_roster (community_id, full_name, phone)
    select p_community, full_name, phone from dedup
    on conflict (community_id, phone) do update set full_name = excluded.full_name
    returning (xmax = 0) as is_insert
  )
  select (select count(*) from valid),
         (select count(*) from dedup),
         count(*) filter (where up.is_insert),
         count(*) filter (where not up.is_insert)
    into v_valid, v_distinct, v_ins, v_upd
    from up;

  insert into private.community_roster_imports (community_id, imported_by, row_count)
  values (p_community, auth.uid(), v_total);

  -- Requests already waiting may now match the freshly uploaded list.
  update public.community_join_requests j
     set roster_entry_id = r.id
    from private.community_roster r
   where j.community_id = p_community and j.status = 'pending'
     and r.community_id = p_community and r.phone = j.phone
     and j.roster_entry_id is distinct from r.id;

  return query select v_ins, v_upd, v_total - v_valid, v_valid - v_distinct;
end;
$$;
revoke all on function public.import_community_roster(uuid, jsonb, boolean) from public, anon;
grant execute on function public.import_community_roster(uuid, jsonb, boolean) to authenticated;

create function public.community_roster_summary(p_community uuid)
returns table (entry_count int, last_import_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select (select count(*)::int from private.community_roster r where r.community_id = p_community),
         (select max(i.created_at) from private.community_roster_imports i where i.community_id = p_community)
   where private.is_community_admin(p_community);
$$;
revoke all on function public.community_roster_summary(uuid) from public, anon;
grant execute on function public.community_roster_summary(uuid) to authenticated;

create function public.list_community_roster(p_community uuid, p_search text default null)
returns table (entry_id uuid, full_name text, phone text, is_member boolean)
language sql stable security definer set search_path = '' as $$
  select r.id,
         r.full_name,
         r.phone,
         exists (
           select 1
             from public.community_join_requests j
             join public.memberships m on m.community_id = j.community_id and m.user_id = j.user_id
            where j.roster_entry_id = r.id and j.status = 'approved'
         )
    from private.community_roster r
   where r.community_id = p_community
     and private.is_community_admin(p_community)
     and (nullif(trim(coalesce(p_search, '')), '') is null
          or r.full_name ilike '%' || trim(p_search) || '%'
          or r.phone like '%' || regexp_replace(p_search, '[^0-9]', '', 'g') || '%')
   order by r.full_name
   limit 200;
$$;
revoke all on function public.list_community_roster(uuid, text) from public, anon;
grant execute on function public.list_community_roster(uuid, text) to authenticated;

create function public.remove_roster_entry(p_entry uuid)
returns void
language sql volatile security definer set search_path = '' as $$
  delete from private.community_roster r
   where r.id = p_entry and private.is_community_admin(r.community_id);
$$;
revoke all on function public.remove_roster_entry(uuid) from public, anon;
grant execute on function public.remove_roster_entry(uuid) to authenticated;

create function public.clear_community_roster(p_community uuid)
returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count int;
begin
  if not private.is_community_admin(p_community) then
    raise exception 'Only a community admin can manage the member list' using errcode = '42501';
  end if;
  delete from private.community_roster where community_id = p_community;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.clear_community_roster(uuid) from public, anon;
grant execute on function public.clear_community_roster(uuid) to authenticated;
