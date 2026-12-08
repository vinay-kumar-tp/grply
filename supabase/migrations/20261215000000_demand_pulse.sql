-- Phase 4B: Community Demand Pulse
-- ---------------------------------------------------------------------------
-- What neighbours in one community have been asking for, as aggregates only:
-- never titles, descriptions, links, names, photos, replies or contacts.
--
-- A qualifying request (documented in docs/BLUEPRINT.md):
--   * in the community, created within the window (7, 30 or 90 days),
--   * not hidden by moderation,
--   * written by a signed-up person: guests' demo requests never count, and a
--     request whose author account is gone can't establish a distinct author,
--   * deleted requests are gone, so they no longer count,
--   * its current category and status count (a reopened request is open again),
--   * replies and helpful votes never count as demand.
-- Requests are never simulated (only demo replies and votes are), and sample
-- communities only ever contain sample people and guests, so a sample
-- community's pulse is sample data and a real community's is real data.
--
-- Privacy:
--   * Each statistic appears only when at least 5 distinct authors contributed
--     to exactly that statistic (requests in the category; open requests in
--     the category). Below that the category is absent: no row, no rank gap,
--     no total, no "fewer than five".
--   * Counts are bands (5-9, 10-19, 20-49, 50-99, 100+), never exact, and only
--     three fixed windows exist. This limits, but does not eliminate, what
--     comparing periods can reveal: for example, a topic shown for 90 days but
--     not for 30 tells a member that fewer than five different people asked
--     about it in the last 30 days, and a band changing between periods shows
--     a rough difference. No title, author or exact count is ever returned.
--   * "Keeps coming up": over the last 90 days the category meets the
--     threshold and has at least one qualifying request in each of the three
--     30-day blocks. A recurrence, not a trend claim.
--   * Runs with the caller's own permissions and requires membership; a
--     non-member, an unknown community and a bad window all get the same
--     empty answer. Signed-out callers can't run it at all.
-- ---------------------------------------------------------------------------

create function private.pulse_band(p_n bigint) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_n >= 100 then '100+'
    when p_n >= 50 then '50-99'
    when p_n >= 20 then '20-49'
    when p_n >= 10 then '10-19'
    else '5-9'
  end;
$$;

create function public.demand_pulse(p_community uuid, p_days integer)
returns table (section text, rank integer, category_slug text, category_label text, band text)
language sql stable security invoker set search_path = '' as $$
  with allowed as (
    select 1 where auth.uid() is not null
      and p_days in (7, 30, 90)
      and private.is_member(p_community)
  ),
  qualifying as (
    select r.id, r.author_id, r.category_slug, r.status, r.created_at
    from public.requests r
    where exists (select 1 from allowed)
      and r.community_id = p_community
      and not r.is_hidden
      and r.author_id is not null
      and not private.is_guest(r.author_id)
      and r.created_at > now() - interval '90 days'
      and r.created_at <= now()
  ),
  in_window as (
    select * from qualifying where created_at > now() - make_interval(days => p_days)
  ),
  top as (
    select category_slug, count(*) as n
    from in_window
    group by category_slug
    having count(distinct author_id) >= 5
  ),
  still_open as (
    select category_slug, count(*) as n
    from in_window
    where status = 'open'
    group by category_slug
    having count(distinct author_id) >= 5
  ),
  recurring as (
    select category_slug, count(*) as n
    from qualifying
    group by category_slug
    having count(distinct author_id) >= 5
      and bool_or(created_at > now() - interval '30 days')
      and bool_or(created_at <= now() - interval '30 days' and created_at > now() - interval '60 days')
      and bool_or(created_at <= now() - interval '60 days')
  ),
  sections as (
    select 'top' as section, category_slug, n from top
    union all select 'open', category_slug, n from still_open
    union all select 'recurring', category_slug, n from recurring
  )
  select s.section,
    (row_number() over (partition by s.section order by s.n desc, c.sort_order, c.slug))::integer,
    c.slug, c.label, private.pulse_band(s.n)
  from sections s
  join public.categories c on c.slug = s.category_slug
  order by s.section, 2;
$$;

-- Privileges ----------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
