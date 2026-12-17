create type public.discovery_request_status as enum (
  'pending',
  'approved_for_matching',
  'invitation_offered',
  'clarification_requested',
  'rejected',
  'expired',
  'revoked'
);

create table public.community_discovery_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  source_community_id uuid not null references public.communities (id) on delete cascade,
  destination_community_id uuid not null references public.communities (id) on delete cascade,
  requirement text not null check (char_length(requirement) between 3 and 160),
  category_slug text not null references public.categories (slug),
  purpose text not null check (
    char_length(purpose) between 10 and 500
    and not private.has_contact_info(purpose)
  ),
  collaboration_details text check (
    char_length(collaboration_details) <= 300
    and not private.has_contact_info(collaboration_details)
  ),
  status public.discovery_request_status not null default 'pending',
  response_note text check (
    char_length(response_note) <= 500
    and not private.has_contact_info(response_note)
  ),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  grant_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (source_community_id <> destination_community_id),
  check (status <> 'approved_for_matching' or grant_expires_at is not null)
);

create index community_discovery_requests_requester_idx
  on public.community_discovery_requests (requester_id, created_at desc);
create index community_discovery_requests_destination_idx
  on public.community_discovery_requests (destination_community_id, created_at desc);
create unique index community_discovery_requests_one_open_per_community
  on public.community_discovery_requests (requester_id, destination_community_id)
  where status in ('pending', 'clarification_requested');

create trigger community_discovery_requests_updated_at
  before update on public.community_discovery_requests
  for each row execute function private.set_updated_at();

alter table public.community_discovery_requests enable row level security;
revoke all on public.community_discovery_requests from anon, authenticated;
grant select on public.community_discovery_requests to authenticated;

create policy "requesters and destination admins see discovery requests"
  on public.community_discovery_requests
  for select to authenticated
  using (
    requester_id = (select auth.uid())
    or (
      private.is_community_admin(destination_community_id)
      and not private.is_blocked_between((select auth.uid()), requester_id)
    )
  );

create function private.expire_community_discovery_requests() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.community_discovery_requests
     set status = 'expired'
   where status = 'approved_for_matching'
     and grant_expires_at <= now();
end;
$$;
revoke all on function private.expire_community_discovery_requests() from public, anon, authenticated;

create function public.list_discovery_destination_communities(p_source uuid)
returns table (
  community_id uuid,
  name text,
  description text,
  locality text,
  kind text,
  category text
)
language plpgsql security definer set search_path = '' as $$
declare
  v_source_sample boolean;
begin
  if auth.uid() is null or not private.is_member(p_source) then
    raise exception 'source_not_member' using errcode = '42501';
  end if;

  select c.is_sample into v_source_sample
    from public.communities c
   where c.id = p_source;
  if not found or v_source_sample <> private.viewer_in_sample() then
    raise exception 'source_not_available' using errcode = '42501';
  end if;

  return query
    select c.id, c.name, c.description, c.locality, c.kind, sc.category
      from public.communities c
      left join private.sample_community_catalog sc on sc.community_id = c.id
     where c.id <> p_source
       and c.discovery_policy = 'opted_in'
       and c.is_sample = v_source_sample
       and not private.is_member(c.id)
     order by sc.category nulls last, c.name
     limit 100;
end;
$$;
revoke all on function public.list_discovery_destination_communities(uuid) from public, anon;
grant execute on function public.list_discovery_destination_communities(uuid) to authenticated;

create function public.submit_community_discovery_request(
  p_source uuid,
  p_destination uuid,
  p_requirement text,
  p_category_slug text,
  p_purpose text,
  p_collaboration_details text default null
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_source_sample boolean;
  v_destination_sample boolean;
  v_requirement text := regexp_replace(btrim(coalesce(p_requirement, '')), '\s+', ' ', 'g');
  v_purpose text := regexp_replace(btrim(coalesce(p_purpose, '')), '\s+', ' ', 'g');
  v_collaboration text := nullif(regexp_replace(btrim(coalesce(p_collaboration_details, '')), '\s+', ' ', 'g'), '');
  v_request uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_source = p_destination then
    raise exception 'destination_must_be_different' using errcode = '22023';
  end if;
  if char_length(v_requirement) not between 3 and 160
     or char_length(v_purpose) not between 10 and 500
     or char_length(coalesce(v_collaboration, '')) > 300 then
    raise exception 'invalid_request_details' using errcode = '22023';
  end if;
  if private.has_contact_info(concat_ws(' ', v_requirement, v_purpose, v_collaboration)) then
    raise exception 'request_contact_details' using errcode = '22023';
  end if;
  if not exists (select 1 from public.categories c where c.slug = p_category_slug) then
    raise exception 'invalid_category' using errcode = '22023';
  end if;

  perform 1 from public.profiles p where p.id = v_user for update;
  if not found or not private.is_member(p_source) then
    raise exception 'source_not_member' using errcode = '42501';
  end if;

  select c.is_sample into v_source_sample
    from public.communities c
   where c.id = p_source;
  if not found or v_source_sample <> private.viewer_in_sample() then
    raise exception 'source_not_available' using errcode = '42501';
  end if;

  select c.is_sample into v_destination_sample
    from public.communities c
   where c.id = p_destination
     and c.discovery_policy = 'opted_in';
  if not found then
    raise exception 'destination_not_available' using errcode = '22023';
  end if;
  if v_destination_sample <> v_source_sample or private.is_member(p_destination) then
    raise exception 'destination_not_available' using errcode = '42501';
  end if;

  if exists (
    select 1
      from public.community_discovery_requests r
     where r.requester_id = v_user
       and r.destination_community_id = p_destination
       and r.status in ('pending', 'clarification_requested')
  ) then
    raise exception 'duplicate_pending_request' using errcode = '23505';
  end if;
  if exists (
    select 1
      from public.community_discovery_requests r
     where r.requester_id = v_user
       and r.destination_community_id = p_destination
       and r.category_slug = p_category_slug
       and lower(r.requirement) = lower(v_requirement)
       and r.status = 'approved_for_matching'
       and r.grant_expires_at > now()
  ) then
    raise exception 'active_request_already_exists' using errcode = '23505';
  end if;
  if (
    select count(*)
      from public.community_discovery_requests r
     where r.requester_id = v_user
       and r.created_at > now() - interval '24 hours'
  ) >= 5 then
    raise exception 'request_limit_reached' using errcode = '54000';
  end if;

  insert into public.community_discovery_requests (
    requester_id,
    source_community_id,
    destination_community_id,
    requirement,
    category_slug,
    purpose,
    collaboration_details
  ) values (
    v_user,
    p_source,
    p_destination,
    v_requirement,
    p_category_slug,
    v_purpose,
    v_collaboration
  )
  returning id into v_request;

  return v_request;
end;
$$;
revoke all on function public.submit_community_discovery_request(uuid, uuid, text, text, text, text) from public, anon;
grant execute on function public.submit_community_discovery_request(uuid, uuid, text, text, text, text) to authenticated;

create function public.my_community_discovery_requests()
returns table (
  request_id uuid,
  destination_community_id uuid,
  destination_name text,
  requirement text,
  category_slug text,
  category_label text,
  purpose text,
  collaboration_details text,
  status public.discovery_request_status,
  response_note text,
  grant_expires_at timestamptz,
  destination_invite_code text,
  created_at timestamptz
)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  perform private.expire_community_discovery_requests();

  return query
    select r.id,
           r.destination_community_id,
           c.name,
           r.requirement,
           r.category_slug,
           cat.label,
           r.purpose,
           r.collaboration_details,
           r.status,
           r.response_note,
           r.grant_expires_at,
           case when r.status = 'invitation_offered' then c.invite_code else null end,
           r.created_at
      from public.community_discovery_requests r
      join public.communities c on c.id = r.destination_community_id
      join public.categories cat on cat.slug = r.category_slug
     where r.requester_id = auth.uid()
     order by r.created_at desc
     limit 50;
end;
$$;
revoke all on function public.my_community_discovery_requests() from public, anon;
grant execute on function public.my_community_discovery_requests() to authenticated;

create function public.revise_community_discovery_request(
  p_request uuid,
  p_requirement text,
  p_category_slug text,
  p_purpose text,
  p_collaboration_details text default null
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_request public.community_discovery_requests%rowtype;
  v_requirement text := regexp_replace(btrim(coalesce(p_requirement, '')), '\s+', ' ', 'g');
  v_purpose text := regexp_replace(btrim(coalesce(p_purpose, '')), '\s+', ' ', 'g');
  v_collaboration text := nullif(regexp_replace(btrim(coalesce(p_collaboration_details, '')), '\s+', ' ', 'g'), '');
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if char_length(v_requirement) not between 3 and 160
     or char_length(v_purpose) not between 10 and 500
     or char_length(coalesce(v_collaboration, '')) > 300 then
    raise exception 'invalid_request_details' using errcode = '22023';
  end if;
  if private.has_contact_info(concat_ws(' ', v_requirement, v_purpose, v_collaboration)) then
    raise exception 'request_contact_details' using errcode = '22023';
  end if;
  if not exists (select 1 from public.categories c where c.slug = p_category_slug) then
    raise exception 'invalid_category' using errcode = '22023';
  end if;

  perform 1 from public.profiles p where p.id = v_user for update;
  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request and r.requester_id = v_user
   for update;
  if not found then
    raise exception 'request_not_available' using errcode = '42501';
  end if;
  if v_request.status <> 'clarification_requested' then
    raise exception 'request_not_awaiting_clarification' using errcode = '22023';
  end if;
  if not private.is_member(v_request.source_community_id)
     or private.is_member(v_request.destination_community_id)
     or not exists (
       select 1 from public.communities c
        where c.id = v_request.destination_community_id
          and c.discovery_policy = 'opted_in'
          and c.is_sample = private.viewer_in_sample()
     ) then
    raise exception 'request_no_longer_eligible' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.community_discovery_requests r
     where r.requester_id = v_user
       and r.destination_community_id = v_request.destination_community_id
       and r.id <> p_request
       and r.status in ('pending', 'clarification_requested')
  ) then
    raise exception 'duplicate_pending_request' using errcode = '23505';
  end if;

  update public.community_discovery_requests
     set requirement = v_requirement,
         category_slug = p_category_slug,
         purpose = v_purpose,
         collaboration_details = v_collaboration,
         status = 'pending',
         grant_expires_at = null
   where id = p_request;
  return p_request;
end;
$$;
revoke all on function public.revise_community_discovery_request(uuid, text, text, text, text) from public, anon;
grant execute on function public.revise_community_discovery_request(uuid, text, text, text, text) to authenticated;

create function public.list_community_discovery_requests(p_destination uuid)
returns table (
  request_id uuid,
  requester_display_name text,
  requester_avatar_url text,
  requester_headline text,
  requester_locality text,
  requirement text,
  category_slug text,
  category_label text,
  purpose text,
  collaboration_details text,
  status public.discovery_request_status,
  response_note text,
  grant_expires_at timestamptz,
  created_at timestamptz
)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_community_admin(p_destination) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.communities c
     where c.id = p_destination and c.is_sample = private.viewer_in_sample()
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  perform private.expire_community_discovery_requests();

  return query
    select r.id,
           p.display_name,
           p.avatar_url,
           p.headline,
           p.locality,
           r.requirement,
           r.category_slug,
           cat.label,
           r.purpose,
           r.collaboration_details,
           r.status,
           r.response_note,
           r.grant_expires_at,
           r.created_at
      from public.community_discovery_requests r
      join public.profiles p on p.id = r.requester_id
      join public.categories cat on cat.slug = r.category_slug
     where r.destination_community_id = p_destination
       and not private.is_blocked_between(auth.uid(), r.requester_id)
     order by r.created_at desc
     limit 100;
end;
$$;
revoke all on function public.list_community_discovery_requests(uuid) from public, anon;
grant execute on function public.list_community_discovery_requests(uuid) to authenticated;

create function public.review_community_discovery_request(
  p_request uuid,
  p_decision text,
  p_response_note text default null
)
returns public.discovery_request_status
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_request public.community_discovery_requests%rowtype;
  v_note text := nullif(btrim(coalesce(p_response_note, '')), '');
  v_status public.discovery_request_status;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if char_length(coalesce(v_note, '')) > 500 then
    raise exception 'response_too_long' using errcode = '22023';
  end if;
  if private.has_contact_info(v_note) then
    raise exception 'response_contact_details' using errcode = '22023';
  end if;

  perform private.expire_community_discovery_requests();
  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request
   for update;
  if not found
     or not private.is_community_admin(v_request.destination_community_id)
     or v_request.requester_id = v_user
     or private.is_blocked_between(v_user, v_request.requester_id)
     or not exists (
       select 1 from public.communities c
        where c.id = v_request.destination_community_id
          and c.is_sample = private.viewer_in_sample()
     ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if v_request.status = 'pending' or v_request.status = 'clarification_requested' then
    if not private.is_member_of(v_request.source_community_id, v_request.requester_id)
       or private.is_member_of(v_request.destination_community_id, v_request.requester_id) then
      update public.community_discovery_requests
         set status = 'expired',
             response_note = 'This request is no longer eligible.'
       where id = p_request;
      return 'expired';
    end if;
    if p_decision is null or p_decision not in ('approve', 'invite', 'clarify', 'reject') then
      raise exception 'invalid_decision' using errcode = '22023';
    end if;
    if p_decision = 'approve' and not exists (
      select 1 from public.communities c
       where c.id = v_request.destination_community_id
         and c.discovery_policy = 'opted_in'
    ) then
      raise exception 'discovery_not_enabled' using errcode = '22023';
    end if;

    v_status := case p_decision
      when 'approve' then 'approved_for_matching'::public.discovery_request_status
      when 'invite' then 'invitation_offered'::public.discovery_request_status
      when 'clarify' then 'clarification_requested'::public.discovery_request_status
      else 'rejected'::public.discovery_request_status
    end;
    update public.community_discovery_requests
       set status = v_status,
           response_note = v_note,
           reviewed_by = v_user,
           reviewed_at = now(),
           grant_expires_at = case
             when p_decision = 'approve' then now() + interval '7 days'
             else null
           end
     where id = p_request;
    return v_status;
  end if;

  if p_decision = 'revoke' and v_request.status = 'approved_for_matching' then
    update public.community_discovery_requests
       set status = 'revoked',
           response_note = v_note,
           reviewed_by = v_user,
           reviewed_at = now(),
           grant_expires_at = null
     where id = p_request;
    return 'revoked';
  end if;

  raise exception 'request_not_reviewable' using errcode = '22023';
end;
$$;
revoke all on function public.review_community_discovery_request(uuid, text, text) from public, anon;
grant execute on function public.review_community_discovery_request(uuid, text, text) to authenticated;

create function private.can_use_community_discovery_grant(
  p_request uuid,
  p_requester uuid,
  p_source uuid,
  p_destination uuid,
  p_requirement text,
  p_category_slug text
)
returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() = p_requester
     and exists (
       select 1
         from public.community_discovery_requests r
         join public.communities src on src.id = r.source_community_id
         join public.communities dest on dest.id = r.destination_community_id
        where r.id = p_request
          and r.requester_id = p_requester
          and r.source_community_id = p_source
          and r.destination_community_id = p_destination
          and r.requirement = p_requirement
          and r.category_slug = p_category_slug
          and r.status = 'approved_for_matching'
          and r.grant_expires_at > now()
          and src.is_sample = dest.is_sample
          and dest.is_sample = private.viewer_in_sample()
          and dest.discovery_policy = 'opted_in'
          and private.is_member_of(p_source, p_requester)
          and not private.is_member_of(p_destination, p_requester)
     );
$$;
revoke all on function private.can_use_community_discovery_grant(uuid, uuid, uuid, uuid, text, text)
  from public, anon, authenticated;
