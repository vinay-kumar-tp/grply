-- Phase 5B (Stage B): reporting, moderation, safer member removal, and
-- hidden content kept out of every discovery path.
-- ---------------------------------------------------------------------------
-- 1. Reports. A signed-up member (never a guest, never in a sample
--    community) can report a request, a reply or a member profile they can
--    see, with one of six reasons and an optional note (500 characters, no
--    phone numbers or emails). Not their own; profiles only within a shared
--    community; one open report per reporter and target; 10 a day. Anything
--    they can't see reads exactly like something that doesn't exist.
--    Nobody reads the reports table directly. Admins of the community read
--    them through community_reports(), which never returns who reported.
--    The team can see the reporter only with database-level access.
-- 2. Moderation, only through functions that check the caller is an admin of
--    that (real) community: hide/unhide a request or reply, resolve/dismiss a
--    report, remove an ordinary member (never an admin, never yourself).
--    Every action is logged in moderation_actions (who, what, when), which
--    admins of that community read through community_moderation_log().
-- 3. Membership. Members can delete only their own membership (leaving);
--    admins no longer delete memberships directly. A removed member is
--    recorded in private.community_removals and join_community() refuses
--    them, whatever invite code they use, until the team reinstates them with
--    private.reinstate_member() from the database console (not callable
--    through the API or by any signed-in user).
--    (Last-admin protection arrives with Stage C.)
--    Removal also ends what the removed person had with that community's
--    members: accepted connections end and pending requests in either
--    direction are cancelled (contact access stops at once), and while the
--    removal stands neither side can find (across communities) or ask to
--    connect with the other, by any route. This covers everyone who is a
--    member there, even someone they also know from another community.
--    Connections with people outside that community are untouched.
--    Reinstatement lifts the barrier but restores nothing.
-- 4. Hidden content: search and Ask suggestions (search_knowledge), reply
--    counts and "Helped N neighbours" ignore hidden requests and replies for
--    everyone. Direct reads stay as before: the author and community admins
--    can open a hidden request; others can't see it at all.
-- 5. Admins never get precise times for reports: community_reports() and the
--    moderation log give only Today / Yesterday / This week / Earlier (India
--    time), and reports are ordered by things unrelated to when they were
--    sent. Precise times stay in the database for the team.
-- 6. community_hidden_content(): admins of that community can list what is
--    hidden there, in full, to review or unhide it. Nobody else can.
-- ---------------------------------------------------------------------------

-- Reports ---------------------------------------------------------------------------

create type public.report_target as enum ('request', 'reply', 'profile');
create type public.report_reason as enum ('spam', 'harassment', 'private_info', 'scam', 'inappropriate', 'other');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type public.report_target not null,
  target_id uuid not null,
  reason public.report_reason not null,
  details text check (details is null or (char_length(details) between 1 and 500 and not private.has_contact_info(details))),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  check ((status = 'open') = (resolved_at is null))
);
create unique index reports_one_open_idx on public.reports (reporter_id, target_type, target_id) where status = 'open';
create index reports_community_idx on public.reports (community_id, status, created_at desc);
create index reports_reporter_time_idx on public.reports (reporter_id, created_at);

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
-- No policies: nobody reads or writes reports directly through the API.

-- Moderation log --------------------------------------------------------------------

create table public.moderation_actions (
  id bigint generated always as identity primary key,
  community_id uuid not null references public.communities (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in (
    'hide_request', 'unhide_request', 'hide_reply', 'unhide_reply',
    'resolve_report', 'dismiss_report', 'remove_member', 'end_connections')),
  target_type public.report_target not null,
  target_id uuid not null,
  created_at timestamptz not null default now()
);
create index moderation_actions_community_idx on public.moderation_actions (community_id, created_at desc);

alter table public.moderation_actions enable row level security;
revoke all on public.moderation_actions from anon, authenticated;
-- No direct reads: admins read it through community_moderation_log(), which
-- gives coarse times only. Precise times stay for the team.

-- Removed members -------------------------------------------------------------------
-- In the private schema: not reachable through the API at all.

create table private.community_removals (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  removed_by uuid references public.profiles (id) on delete set null,
  removed_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
alter table private.community_removals enable row level security;
revoke all on private.community_removals from public, anon, authenticated;

-- Membership: leaving only. Admin removal goes through remove_member().
drop policy "leave, or admin removes" on public.memberships;
create policy "leave your own membership" on public.memberships
  for delete to authenticated using (user_id = auth.uid());

-- Helpers ---------------------------------------------------------------------------

-- An admin of this community, and it's a real one (sample communities have
-- no real admins and no moderation).
create function private.is_real_community_admin(p_community uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_community_admin(p_community)
    and exists (select 1 from public.communities c where c.id = p_community and not c.is_sample);
$$;

-- "Today", "Yesterday", "This week" or "Earlier", in India time. Never a precise time.
create function private.when_label(p_at timestamptz) returns text
language sql stable set search_path = '' as $$
  select case
    when p_at is null then null
    when (p_at at time zone 'Asia/Kolkata')::date >= (now() at time zone 'Asia/Kolkata')::date then 'Today'
    when (p_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date - 1 then 'Yesterday'
    when (p_at at time zone 'Asia/Kolkata')::date > (now() at time zone 'Asia/Kolkata')::date - 7 then 'This week'
    else 'Earlier'
  end;
$$;

-- One of the two was removed from a community the other is still a member
-- of: while that removal stands they can't find each other across
-- communities or ask to connect, by any route. Other communities don't count.
create function private.removal_barrier(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.community_removals r
    join public.memberships m on m.community_id = r.community_id
    where (r.user_id = p_a and m.user_id = p_b) or (r.user_id = p_b and m.user_id = p_a)
  );
$$;

-- Reporting -------------------------------------------------------------------------
-- Raises (P0001) with a short code: not_allowed, not_found, own, bad_reason,
-- details_too_long, details_contact, already_reported, report_limit.

create function public.report_content(
  p_type text,
  p_target uuid,
  p_reason text,
  p_details text default null,
  p_community uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_details text := nullif(btrim(coalesce(p_details, '')), '');
  v_reason public.report_reason;
  v_type public.report_target;
  v_community uuid;
  v_owner uuid;
  v_hidden boolean;
  v_request_hidden boolean;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if private.is_guest(v_me) then raise exception 'not_allowed'; end if;

  begin
    v_type := p_type::public.report_target;
    v_reason := p_reason::public.report_reason;
  exception when invalid_text_representation then
    raise exception 'bad_reason';
  end;
  if char_length(v_details) > 500 then raise exception 'details_too_long'; end if;
  if private.has_contact_info(v_details) then raise exception 'details_contact'; end if;

  -- What is being reported, where, and whether the reporter can see it. Not
  -- visible reads the same as not existing.
  if v_type = 'request' then
    select r.community_id, r.author_id, r.is_hidden into v_community, v_owner, v_hidden
    from public.requests r where r.id = p_target;
    if v_community is null or not private.is_member(v_community)
       or (v_hidden and v_owner is distinct from v_me) then
      raise exception 'not_found';
    end if;
  elsif v_type = 'reply' then
    select r.community_id, a.author_id, a.is_hidden, r.is_hidden
    into v_community, v_owner, v_hidden, v_request_hidden
    from public.replies a join public.requests r on r.id = a.request_id
    where a.id = p_target;
    if v_community is null or not private.is_member(v_community)
       or (v_hidden and v_owner is distinct from v_me)
       or (v_request_hidden and not private.is_community_admin(v_community)) then
      raise exception 'not_found';
    end if;
  else
    -- A profile: someone you share a (real) community with, reported in one of those.
    v_owner := p_target;
    select m.community_id into v_community
    from public.memberships m
    join public.memberships theirs on theirs.community_id = m.community_id and theirs.user_id = p_target
    join public.communities c on c.id = m.community_id and not c.is_sample
    where m.user_id = v_me
    order by (m.community_id = p_community) desc nulls last, m.joined_at
    limit 1;
    if v_community is null or private.is_guest(p_target) then raise exception 'not_found'; end if;
  end if;

  if v_owner = v_me then raise exception 'own'; end if;
  if exists (select 1 from public.communities c where c.id = v_community and c.is_sample) then
    raise exception 'not_allowed';
  end if;
  if exists (select 1 from public.reports r
             where r.reporter_id = v_me and r.target_type = v_type and r.target_id = p_target and r.status = 'open') then
    raise exception 'already_reported';
  end if;
  if (select count(*) from public.reports r
      where r.reporter_id = v_me and r.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'report_limit';
  end if;

  insert into public.reports (community_id, reporter_id, target_type, target_id, reason, details)
  values (v_community, v_me, v_type, p_target, v_reason, v_details);
end;
$$;

-- Admins: reading reports -----------------------------------------------------------
-- Never the reporter. A short preview of what was reported (admins can read
-- all content of their community, hidden included, to moderate it).

create function public.community_reports(p_community uuid, p_open boolean default true)
returns table (
  report_id uuid,
  target_type public.report_target,
  target_id uuid,
  reason public.report_reason,
  details text,
  status public.report_status,
  reported_when text,
  closed_when text,
  open_reports_on_target integer,
  target_title text,
  target_excerpt text,
  target_request_id uuid,
  target_hidden boolean,
  target_person_id uuid,
  target_person_name text,
  target_person_is_admin boolean,
  target_person_is_member boolean
)
language sql stable security definer set search_path = '' as $$
  with listed as (
    select rp.*,
      (select count(*)::integer from public.reports o
        where o.community_id = rp.community_id and o.target_type = rp.target_type
          and o.target_id = rp.target_id and o.status = 'open') as open_count
    from public.reports rp
    where private.is_real_community_admin(p_community)
      and rp.community_id = p_community
      and (case when p_open then rp.status = 'open' else rp.status <> 'open' end)
  )
  select
    rp.id, rp.target_type, rp.target_id, rp.reason, rp.details, rp.status,
    -- Coarse labels only: a precise time could point to who reported.
    private.when_label(rp.created_at),
    private.when_label(rp.resolved_at),
    rp.open_count,
    coalesce(rq.title, rq2.title),
    left(coalesce(rq.body, a.body), 160),
    coalesce(rq.id, rq2.id),
    coalesce(rq.is_hidden, a.is_hidden, false),
    person.id,
    person.display_name,
    coalesce(m.role = 'admin', false),
    m.user_id is not null
  from listed rp
  left join public.requests rq on rp.target_type = 'request' and rq.id = rp.target_id and rq.community_id = rp.community_id
  left join public.replies a on rp.target_type = 'reply' and a.id = rp.target_id
  left join public.requests rq2 on rq2.id = a.request_id and rq2.community_id = rp.community_id
  left join public.profiles person on person.id = case rp.target_type
      when 'request' then rq.author_id
      when 'reply' then a.author_id
      else rp.target_id end
  left join public.memberships m on m.community_id = rp.community_id and m.user_id = person.id
  -- Ordered by things unrelated to when reports were sent: most-reported
  -- first, then type, target and reason, then the random report id.
  order by rp.open_count desc, rp.target_type, rp.target_id, rp.reason, rp.id
  limit 100;
$$;

-- Admins: the moderation log, with coarse times ---------------------------------------

create function public.community_moderation_log(p_community uuid)
returns table (action text, target_type public.report_target, actor_name text, when_label text)
language sql stable security definer set search_path = '' as $$
  select ma.action, ma.target_type, p.display_name, private.when_label(ma.created_at)
  from public.moderation_actions ma
  left join public.profiles p on p.id = ma.actor_id
  where private.is_real_community_admin(p_community)
    and ma.community_id = p_community
  order by ma.id desc
  limit 20;
$$;

-- Admins: hidden content, in full ------------------------------------------------------
-- Everything hidden in the community, so admins can review and unhide it even
-- without a report or a link. Hidden replies stay out of request threads for
-- everyone (admins included); this is where admins see them.

create function public.community_hidden_content(p_community uuid)
returns table (
  content_type public.report_target,
  content_id uuid,
  request_id uuid,
  request_title text,
  request_hidden boolean,
  body text,
  reply_kind public.reply_kind,
  author_name text
)
language sql stable security definer set search_path = '' as $$
  select 'request'::public.report_target, r.id, r.id, r.title, true, r.body, null::public.reply_kind, p.display_name
  from public.requests r
  left join public.profiles p on p.id = r.author_id
  where private.is_real_community_admin(p_community) and r.community_id = p_community and r.is_hidden
  union all
  select 'reply'::public.report_target, a.id, r.id, r.title, r.is_hidden, a.body, a.kind, p.display_name
  from public.replies a
  join public.requests r on r.id = a.request_id
  left join public.profiles p on p.id = a.author_id
  where private.is_real_community_admin(p_community) and r.community_id = p_community and a.is_hidden
  order by 1, 4, 2
  limit 200;
$$;

-- Admins: acting ---------------------------------------------------------------------
-- Raise not_found for anything outside an admin's own real community.

create function public.set_content_hidden(p_type text, p_target uuid, p_hidden boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_community uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_hidden is null then raise exception 'not_found'; end if;
  if p_type = 'request' then
    select community_id into v_community from public.requests where id = p_target;
  elsif p_type = 'reply' then
    select r.community_id into v_community from public.replies a join public.requests r on r.id = a.request_id where a.id = p_target;
  end if;
  if v_community is null or not private.is_real_community_admin(v_community) then
    raise exception 'not_found';
  end if;

  if p_type = 'request' then
    update public.requests set is_hidden = p_hidden where id = p_target;
  else
    update public.replies set is_hidden = p_hidden where id = p_target;
  end if;

  insert into public.moderation_actions (community_id, actor_id, action, target_type, target_id)
  values (v_community, auth.uid(),
          (case when p_hidden then 'hide_' else 'unhide_' end) || p_type,
          p_type::public.report_target, p_target);
end;
$$;

create function public.resolve_report(p_report uuid, p_dismiss boolean default false)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.reports;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select * into v_row from public.reports where id = p_report for update;
  if not found or not private.is_real_community_admin(v_row.community_id) then raise exception 'not_found'; end if;
  if v_row.status <> 'open' then raise exception 'not_open'; end if;

  update public.reports
  set status = case when p_dismiss then 'dismissed'::public.report_status else 'resolved'::public.report_status end,
      resolved_at = now(), resolved_by = auth.uid()
  where id = p_report;

  insert into public.moderation_actions (community_id, actor_id, action, target_type, target_id)
  values (v_row.community_id, auth.uid(), case when p_dismiss then 'dismiss_report' else 'resolve_report' end,
          v_row.target_type, v_row.target_id);
end;
$$;

-- Remove an ordinary member. Never an admin, never yourself. They can't
-- rejoin with any invite code until the team reinstates them.
create function public.remove_member(p_community uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_role public.membership_role;
  v_ended integer;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.is_real_community_admin(p_community) then raise exception 'not_found'; end if;
  if p_user is null or p_user = auth.uid() then raise exception 'self'; end if;

  select role into v_role from public.memberships where community_id = p_community and user_id = p_user;
  if v_role is null then raise exception 'not_found'; end if;
  if v_role = 'admin' then raise exception 'is_admin'; end if;

  delete from public.memberships where community_id = p_community and user_id = p_user;
  insert into private.community_removals (community_id, user_id, removed_by)
  values (p_community, p_user, auth.uid())
  on conflict (community_id, user_id) do update set removed_by = excluded.removed_by, removed_at = now();

  insert into public.moderation_actions (community_id, actor_id, action, target_type, target_id)
  values (p_community, auth.uid(), 'remove_member', 'profile', p_user);

  -- End what they had with this community's members: accepted connections
  -- end and pending requests (either way) are cancelled, so shared contacts
  -- stop at once and nothing can be accepted later. Recorded as 'withdrawn'
  -- by the system (no cooldown for either side); never restored.
  update public.connection_requests c
  set status = 'withdrawn', responded_at = now()
  where c.status in ('pending', 'accepted')
    and ((c.from_user = p_user and c.to_user in (select m.user_id from public.memberships m where m.community_id = p_community))
      or (c.to_user = p_user and c.from_user in (select m.user_id from public.memberships m where m.community_id = p_community)));
  get diagnostics v_ended = row_count;
  if v_ended > 0 then
    insert into public.moderation_actions (community_id, actor_id, action, target_type, target_id)
    values (p_community, auth.uid(), 'end_connections', 'profile', p_user);
  end if;
end;
$$;

-- Team only: lets a removed member join again. Run from the database console
-- (no signed-in user); refused for every API or app caller.
create function private.reinstate_member(p_community uuid, p_user uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null or current_user in ('authenticated', 'anon') then
    raise exception 'team only' using errcode = '42501';
  end if;
  delete from private.community_removals where community_id = p_community and user_id = p_user;
  return found;
end;
$$;

-- Joining: refuses anyone removed from that community -------------------------------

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
  -- Removed by an admin: no invite code lets them back in.
  if exists (select 1 from private.community_removals r where r.community_id = v_community and r.user_id = auth.uid()) then
    raise exception 'You can''t join this community. Please contact its admin.' using errcode = 'GRP04';
  end if;

  insert into public.memberships (community_id, user_id)
  values (v_community, auth.uid())
  on conflict do nothing;

  return v_community;
end;
$$;

-- Hidden content out of every discovery path -----------------------------------------

create or replace function public.helped_neighbours(p_user uuid) returns integer
language sql stable security invoker set search_path = '' as $$
  select count(distinct r.author_id)::integer
  from public.requests r
  join public.replies a on a.id = r.solved_reply_id and a.request_id = r.id
  where r.status = 'solved'
    and a.author_id = p_user
    and not a.is_simulated
    and not a.is_hidden
    and not r.is_hidden
    and r.author_id is not null
    and r.author_id <> p_user;
$$;

create or replace function public.search_knowledge(
  p_groups text[],
  p_community uuid default null,
  p_exclude uuid default null,
  p_limit integer default 50
)
returns table (
  request_id uuid,
  author_id uuid,
  title text,
  body text,
  category_slug text,
  status public.request_status,
  created_at timestamptz,
  community_id uuid,
  community_name text,
  is_sample boolean,
  reply_count integer,
  title_terms text[],
  body_terms text[],
  reply_terms text[],
  reply_id uuid,
  reply_body text,
  reply_author text,
  reply_is_solution boolean
)
language sql stable security invoker set search_path = '' as $$
  with groups as (
    -- At most 8 groups of at most 4 alternatives, each trimmed and bounded.
    select u.ord, string_to_array(left(lower(trim(u.g)), 80), '|') as alts
    from unnest(coalesce(p_groups, '{}'::text[])) with ordinality as u(g, ord)
    where char_length(trim(u.g)) >= 2
    order by u.ord
    limit 8
  ),
  candidates as (
    -- Only requests the caller can see (RLS applies here), never hidden ones,
    -- not even for their author or an admin (Phase 5B).
    select r.id, r.author_id, r.title, r.body, r.category_slug, r.status, r.created_at, r.community_id, r.solved_reply_id
    from public.requests r
    where (p_community is null or r.community_id = p_community)
      and (p_exclude is null or r.id <> p_exclude)
      and not r.is_hidden
  ),
  field_hits as (
    select
      c.*,
      array(
        select g.alts[1] from groups g
        where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, c.title))
        order by g.ord
      ) as t_terms,
      array(
        select g.alts[1] from groups g
        where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, c.body))
        order by g.ord
      ) as b_terms
    from candidates c
  ),
  reply_hits as (
    -- The best matching visible reply per request (RLS applies to replies too):
    -- most groups matched, then the chosen solution, then the earliest.
    select distinct on (x.request_id)
      x.request_id, x.id, x.body, x.author_name, x.is_solution, x.terms
    from (
      select
        a.request_id, a.id, a.body, p.display_name as author_name,
        (a.id = c.solved_reply_id) as is_solution, a.created_at,
        array(
          select g.alts[1] from groups g
          where exists (
            select 1 from unnest(g.alts[1:4]) t
            where private.term_matches(t, concat_ws(' ', a.body, a.ext_name, a.ext_trade))
          )
          order by g.ord
        ) as terms
      from public.replies a
      join candidates c on c.id = a.request_id
      left join public.profiles p on p.id = a.author_id
      where not a.is_hidden
    ) x
    where cardinality(x.terms) > 0
    order by x.request_id, cardinality(x.terms) desc, x.is_solution desc, x.created_at, x.id
  )
  select
    f.id, f.author_id, f.title, f.body, f.category_slug, f.status, f.created_at, f.community_id,
    co.name, co.is_sample,
    (select count(*)::integer from public.replies a where a.request_id = f.id and not a.is_hidden),
    f.t_terms, f.b_terms, coalesce(rh.terms, '{}'::text[]),
    rh.id, rh.body, rh.author_name, coalesce(rh.is_solution, false)
  from field_hits f
  join public.communities co on co.id = f.community_id
  left join reply_hits rh on rh.request_id = f.id
  where cardinality(f.t_terms) > 0 or cardinality(f.b_terms) > 0 or rh.request_id is not null
  order by cardinality(f.t_terms) desc, cardinality(f.b_terms) desc, f.created_at desc, f.id
  limit greatest(1, least(coalesce(p_limit, 50), 50));
$$;

-- Removal barrier on every route to connect or be found across communities ------------

create or replace function public.send_connection_request(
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
  v_cross boolean;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_to is null or p_to = v_me then raise exception 'self'; end if;
  if char_length(v_note) > 280 then raise exception 'note_too_long'; end if;
  if private.has_contact_info(v_note) then raise exception 'note_contact'; end if;

  perform private.lock_pair(v_me, p_to);

  -- Same community, or (Phase 4A) across communities when both communities
  -- and both people have said yes. The same message for every refusal, so
  -- nothing about the other person (or a block) is revealed.
  v_cross := not private.shares_community(p_to);
  if private.is_guest(p_to)
     or (v_cross and not private.can_connect_across(v_me, p_to))
     or not coalesce((select p.discoverable from public.profiles p where p.id = p_to), false)
     or private.is_blocked_between(v_me, p_to)
     -- Phase 5B: one was removed from a community the other belongs to.
     or private.removal_barrier(v_me, p_to) then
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

  -- Across communities, only an offering they chose to show other communities.
  select o.id into v_offering
  from public.offerings o
  where o.id = p_offering and o.user_id = p_to and o.is_active
    and (case when v_cross then o.visibility = 'external' else o.visibility <> 'hidden' end);

  insert into public.connection_requests
    (from_user, to_user, context_community_id, context_offering_id, context_request_id, context_reply_id, note, scope)
  values (v_me, p_to, v_community, v_offering, p_request, p_reply, v_note,
          case when v_cross then 'cross_community' else 'community' end)
  returning id into v_id;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_community, 'connection.requested', v_id);

  return query select v_id, 'sent'::text;
end;
$$;

create or replace function public.search_people_external(p_groups text[], p_limit integer default 30)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  community_name text,
  name_terms text[],
  offering_terms text[],
  offering_id uuid,
  offering_kind public.offering_kind,
  offering_label text,
  other_offerings text[]
)
language sql stable security definer set search_path = '' as $$
  with groups as (
    select u.ord, string_to_array(left(lower(trim(u.g)), 80), '|') as alts
    from unnest(coalesce(p_groups, '{}'::text[])) with ordinality as u(g, ord)
    where char_length(trim(u.g)) >= 2
    order by u.ord
    limit 8
  ),
  me as (select auth.uid() as id, private.viewer_in_sample() as sample),
  -- Reciprocity: the searcher belongs to a community that takes part.
  searcher_allowed as (
    select 1
    from me
    join public.memberships m on m.user_id = me.id
    join public.communities c on c.id = m.community_id
    where c.discovery_policy = 'opted_in' and c.is_sample = me.sample
    limit 1
  ),
  people as (
    select p.id, p.display_name, p.avatar_url
    from public.profiles p, me
    where me.id is not null
      and exists (select 1 from searcher_allowed)
      and p.id <> me.id
      and p.discoverable
      and not private.is_guest(p.id)
      and not private.shares_community(p.id)
      and not private.is_blocked_between(me.id, p.id)
      -- Phase 5B: never across a community removal, in either direction.
      and not private.removal_barrier(me.id, p.id)
      and me.sample in (select private.external_realms(p.id))
  ),
  shown as (
    -- Offerings they chose to show other communities.
    select o.id, o.user_id, o.kind, o.label, o.created_at
    from public.offerings o
    join people pe on pe.id = o.user_id
    where o.is_active and o.visibility = 'external'
  ),
  offering_hits as (
    select distinct on (x.user_id) x.user_id, x.id, x.kind, x.label, x.terms
    from (
      select s.*,
        array(select g.alts[1] from groups g
              where exists (select 1 from unnest(g.alts[1:4]) a where private.term_matches(a, s.label))
              order by g.ord) as terms
      from shown s
    ) x
    where cardinality(x.terms) > 0
    order by x.user_id, cardinality(x.terms) desc, x.created_at, x.id
  ),
  person_hits as (
    select pe.*,
      -- First name only: the part of the name shown to other communities.
      array(select g.alts[1] from groups g
            where exists (select 1 from unnest(g.alts[1:4]) a
                          where private.term_matches(a, split_part(pe.display_name, ' ', 1)))
            order by g.ord) as n_terms
    from people pe
    where exists (select 1 from shown s where s.user_id = pe.id)
  )
  select
    h.id,
    split_part(h.display_name, ' ', 1)
      || case when split_part(h.display_name, ' ', 2) <> ''
              then ' ' || left(split_part(h.display_name, ' ', 2), 1) || '.' else '' end,
    h.avatar_url,
    (select c.name
       from public.memberships m
       join public.communities c on c.id = m.community_id, me
      where m.user_id = h.id and m.discoverable_externally
        and c.discovery_policy = 'opted_in' and c.allow_name_external and c.is_sample = me.sample
      order by c.name
      limit 1),
    h.n_terms,
    coalesce(oh.terms, '{}'::text[]),
    coalesce(oh.id, (select s.id from shown s where s.user_id = h.id order by s.created_at, s.id limit 1)),
    coalesce(oh.kind, (select s.kind from shown s where s.user_id = h.id order by s.created_at, s.id limit 1)),
    coalesce(oh.label, (select s.label from shown s where s.user_id = h.id order by s.created_at, s.id limit 1)),
    array(select s.label from shown s
          where s.user_id = h.id and s.id is distinct from oh.id
          order by s.created_at, s.id limit 3)
  from person_hits h
  left join offering_hits oh on oh.user_id = h.id
  where cardinality(h.n_terms) > 0 or oh.user_id is not null
  order by cardinality(h.n_terms) desc, cardinality(coalesce(oh.terms, '{}')) desc, h.display_name, h.id
  limit greatest(1, least(coalesce(p_limit, 30), 30));
$$;

-- A pending request can't be accepted across a community removal either (for
-- example, one that was sent before the other person joined that community).
create or replace function public.respond_connection_request(p_request uuid, p_accept boolean)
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
  if p_accept and (private.is_blocked_between(v_row.from_user, v_me)
                   or private.removal_barrier(v_row.from_user, v_me)) then
    raise exception 'not_pending';
  end if;

  update public.connection_requests
  set status = v_status, responded_at = now()
  where id = p_request;

  insert into public.events (user_id, community_id, name, entity_id)
  values (v_me, v_row.context_community_id,
          case when p_accept then 'connection.accepted' else 'connection.declined' end, p_request);

  return v_status;
end;
$$;

-- Privileges --------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
-- The team's reinstatement is never callable by a signed-in user.
revoke execute on function private.reinstate_member(uuid, uuid) from authenticated;
