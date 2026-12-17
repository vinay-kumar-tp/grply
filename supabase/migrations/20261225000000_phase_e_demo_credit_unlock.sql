create table private.discovery_credit_config (
  singleton boolean primary key default true check (singleton),
  unlock_price integer not null check (unlock_price > 0)
);

insert into private.discovery_credit_config (singleton, unlock_price)
values (true, 10);

create table private.discovery_credit_wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance integer not null check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table private.discovery_credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null check (amount <> 0),
  entry_type text not null check (entry_type in ('sample_grant', 'discovery_unlock')),
  request_id uuid references public.community_discovery_requests (id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((entry_type = 'sample_grant' and amount > 0 and request_id is null)
    or (entry_type = 'discovery_unlock' and amount < 0 and request_id is not null))
);

create unique index discovery_credit_ledger_one_sample_grant
  on private.discovery_credit_ledger (user_id)
  where entry_type = 'sample_grant';
create index discovery_credit_ledger_request_idx
  on private.discovery_credit_ledger (request_id, created_at desc)
  where entry_type = 'discovery_unlock';

create table private.discovery_credit_entitlements (
  request_id uuid primary key references public.community_discovery_requests (id) on delete cascade,
  requester_id uuid not null references auth.users (id) on delete cascade,
  destination_community_id uuid not null references public.communities (id) on delete cascade,
  credits_charged integer not null check (credits_charged > 0),
  unlocked_at timestamptz not null,
  expires_at timestamptz not null
);

alter table private.discovery_credit_config enable row level security;
alter table private.discovery_credit_wallets enable row level security;
alter table private.discovery_credit_ledger enable row level security;
alter table private.discovery_credit_entitlements enable row level security;

revoke all on private.discovery_credit_config,
  private.discovery_credit_wallets,
  private.discovery_credit_ledger,
  private.discovery_credit_entitlements
  from public, anon, authenticated;

create function private.ensure_discovery_credit_wallet(p_user uuid)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_created_user uuid;
  v_balance integer;
begin
  insert into private.discovery_credit_wallets (user_id, balance)
  values (p_user, 100)
  on conflict (user_id) do nothing
  returning user_id into v_created_user;

  if v_created_user is not null then
    insert into private.discovery_credit_ledger (user_id, amount, entry_type)
    values (p_user, 100, 'sample_grant');
  end if;

  select w.balance into v_balance
    from private.discovery_credit_wallets w
   where w.user_id = p_user
   for update;
  return v_balance;
end;
$$;
revoke all on function private.ensure_discovery_credit_wallet(uuid) from public, anon, authenticated;

create function public.get_discovery_unlock_quote(p_request uuid)
returns table (
  state text,
  match_available boolean,
  unlock_price integer,
  credit_balance integer,
  charged boolean,
  unlocked_until timestamptz
)
language plpgsql security definer set search_path = '' as $$
declare
  v_request public.community_discovery_requests%rowtype;
  v_price integer;
  v_balance integer;
  v_available boolean;
  v_entitlement private.discovery_credit_entitlements%rowtype;
  v_state text;
begin
  if auth.uid() is null then
    raise exception 'discovery_unlock_not_available' using errcode = '42501';
  end if;

  select c.unlock_price into v_price
    from private.discovery_credit_config c
   where c.singleton;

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
    return query select 'grant_unavailable'::text, false, v_price, null::integer, false, null::timestamptz;
    return;
  end if;

  if not (
    (select c.is_sample from public.communities c where c.id = v_request.destination_community_id)
    and private.is_synthetic_sample_user(auth.uid())
  ) then
    return query select 'demo_only'::text, false, v_price, null::integer, false, null::timestamptz;
    return;
  end if;

  v_balance := private.ensure_discovery_credit_wallet(auth.uid());
  select * into v_entitlement
    from private.discovery_credit_entitlements e
   where e.request_id = v_request.id
     and e.requester_id = auth.uid()
     and e.destination_community_id = v_request.destination_community_id;

  v_available := exists (
    select 1 from private.discovery_match_candidates(v_request.id)
  );

  if not v_available and v_entitlement.request_id is not null and v_entitlement.expires_at > now() then
    v_state := 'no_longer_available';
  elsif not v_available then
    v_state := 'no_matches';
  elsif v_entitlement.request_id is not null and v_entitlement.expires_at > now() then
    v_state := 'unlocked';
  elsif v_entitlement.request_id is not null then
    v_state := 'entitlement_expired';
  elsif v_balance < v_price then
    v_state := 'insufficient_credits';
  else
    v_state := 'available';
  end if;

  return query
    select v_state, v_available, v_price, v_balance, false, v_entitlement.expires_at;
end;
$$;
revoke all on function public.get_discovery_unlock_quote(uuid) from public, anon;
grant execute on function public.get_discovery_unlock_quote(uuid) to authenticated;

create function public.unlock_community_discovery_request(p_request uuid)
returns table (
  state text,
  match_available boolean,
  unlock_price integer,
  credit_balance integer,
  charged boolean,
  unlocked_until timestamptz
)
language plpgsql security definer set search_path = '' as $$
declare
  v_request public.community_discovery_requests%rowtype;
  v_price integer;
  v_balance integer;
  v_available boolean;
  v_entitlement private.discovery_credit_entitlements%rowtype;
  v_charged boolean := false;
begin
  if auth.uid() is null then
    raise exception 'discovery_unlock_not_available' using errcode = '42501';
  end if;

  select * into v_request
    from public.community_discovery_requests r
   where r.id = p_request
     and r.requester_id = auth.uid()
   for update;
  if not found or not private.can_use_community_discovery_grant(
    v_request.id,
    v_request.requester_id,
    v_request.source_community_id,
    v_request.destination_community_id,
    v_request.requirement,
    v_request.category_slug
  ) then
    return query select 'grant_unavailable'::text, false, null::integer, null::integer, false, null::timestamptz;
    return;
  end if;

  if not (
    (select c.is_sample from public.communities c where c.id = v_request.destination_community_id)
    and private.is_synthetic_sample_user(auth.uid())
  ) then
    return query select 'demo_only'::text, false, null::integer, null::integer, false, null::timestamptz;
    return;
  end if;

  select c.unlock_price into v_price
    from private.discovery_credit_config c
   where c.singleton;

  v_balance := private.ensure_discovery_credit_wallet(auth.uid());
  select * into v_entitlement
    from private.discovery_credit_entitlements e
   where e.request_id = v_request.id
     and e.requester_id = auth.uid()
     and e.destination_community_id = v_request.destination_community_id
   for update;

  v_available := exists (
    select 1 from private.discovery_match_candidates(v_request.id)
  );

  if not v_available then
    if v_entitlement.request_id is not null and v_entitlement.expires_at > now() then
      return query select 'no_longer_available'::text, false, v_price, v_balance, false, v_entitlement.expires_at;
    else
      return query select 'no_matches'::text, false, v_price, v_balance, false, v_entitlement.expires_at;
    end if;
    return;
  end if;

  if v_entitlement.request_id is not null and v_entitlement.expires_at > now() then
    return query select 'unlocked'::text, true, v_price, v_balance, false, v_entitlement.expires_at;
    return;
  end if;

  update private.discovery_credit_wallets w
     set balance = w.balance - v_price,
         updated_at = now()
   where w.user_id = auth.uid()
     and w.balance >= v_price
  returning w.balance into v_balance;

  if not found then
    select w.balance into v_balance
      from private.discovery_credit_wallets w
     where w.user_id = auth.uid();
    return query select 'insufficient_credits'::text, true, v_price, v_balance, false, v_entitlement.expires_at;
    return;
  end if;

  insert into private.discovery_credit_ledger (user_id, amount, entry_type, request_id)
  values (auth.uid(), -v_price, 'discovery_unlock', v_request.id);

  insert into private.discovery_credit_entitlements (
    request_id, requester_id, destination_community_id, credits_charged, unlocked_at, expires_at
  )
  values (
    v_request.id, auth.uid(), v_request.destination_community_id, v_price, now(), now() + interval '7 days'
  )
  on conflict (request_id) do update
    set requester_id = excluded.requester_id,
        destination_community_id = excluded.destination_community_id,
        credits_charged = excluded.credits_charged,
        unlocked_at = excluded.unlocked_at,
        expires_at = excluded.expires_at;

  v_charged := true;
  return query
    select 'unlocked'::text, true, v_price, v_balance, v_charged, now() + interval '7 days';
end;
$$;
revoke all on function public.unlock_community_discovery_request(uuid) from public, anon;
grant execute on function public.unlock_community_discovery_request(uuid) to authenticated;

create function public.get_unlocked_discovery_profiles(p_request uuid)
returns table (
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
