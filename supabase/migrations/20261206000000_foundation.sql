-- GRPLY foundation schema
-- ---------------------------------------------------------------------------
-- Privacy model (see docs/BLUEPRINT.md §13):
--   * Everything inside a community is visible to its members only.
--   * Contact details live in their own table and are readable only by the
--     owner and by people they have an accepted connection with.
--   * Cross-community discovery needs BOTH the community's permission
--     (discovery_policy = 'opted_in') AND the member's consent
--     (memberships.discoverable_externally), and only offerings marked
--     'external' are exposed. Outsiders never read profile rows directly:
--     they go through search_external_people(), which returns a limited card.
--   * Sample (demo) communities never mix with real ones.
--   * The anon role gets nothing except the invite preview function.
-- ---------------------------------------------------------------------------

create extension if not exists pg_trgm with schema extensions;

-- Helper and trigger functions live in `private`, which the Supabase API does
-- not expose, so they cannot be called directly as RPC endpoints (e.g. to
-- probe who belongs to which community). Policies can still use them.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Enums ----------------------------------------------------------------------

create type public.membership_role as enum ('admin', 'member');
create type public.discovery_policy as enum ('off', 'opted_in');
create type public.offering_kind as enum ('skill', 'service', 'product', 'interest');
create type public.offering_visibility as enum ('community', 'external', 'hidden');
create type public.request_status as enum ('open', 'solved');
create type public.reply_kind as enum ('answer', 'recommend', 'offer');
create type public.connection_status as enum ('pending', 'accepted', 'declined', 'withdrawn');
create type public.contact_method as enum ('whatsapp', 'phone', 'email');

-- Shared trigger: keep updated_at current -----------------------------------

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Categories (fixed product taxonomy, not sample data) ------------------------

create table public.categories (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  label text not null,
  icon text not null,           -- lucide icon name used by the UI
  sort_order smallint not null
);

insert into public.categories (slug, label, icon, sort_order) values
  ('tutors',        'Tutors & classes',     'graduation-cap', 1),
  ('home-repair',   'Home repair',          'wrench',         2),
  ('health',        'Health & doctors',     'stethoscope',    3),
  ('food',          'Food & tiffin',        'cooking-pot',    4),
  ('beauty',        'Beauty & wellness',    'sparkles',       5),
  ('creative',      'Design & creative',    'palette',        6),
  ('tech-help',     'Tech help',            'laptop',         7),
  ('vehicles',      'Vehicles',             'bike',           8),
  ('buy-sell',      'Buy, sell & lend',     'package',        9),
  ('kids-family',   'Kids & family',        'baby',          10),
  ('pets',          'Pets',                 'paw-print',     11),
  ('lost-found',    'Lost & found',         'search',        12),
  ('other',         'Other',                'circle-help',   99);

-- Profiles -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_url text,
  headline text check (char_length(headline) <= 80),
  bio text check (char_length(bio) <= 500),
  locality text check (char_length(locality) <= 60),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- Contact details are separate so row-level security can hide them completely.
create table public.profile_contacts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  method public.contact_method not null,
  value text not null check (char_length(value) between 3 and 120),
  updated_at timestamptz not null default now()
);

create trigger profile_contacts_updated_at before update on public.profile_contacts
  for each row execute function private.set_updated_at();

-- Create a profile automatically when someone signs up (Google or email link).
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'Neighbour'), '@', 1)
  );
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(v_name, 60),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Communities & memberships ---------------------------------------------------

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  name text not null check (char_length(name) between 3 and 80),
  description text check (char_length(description) <= 300),
  kind text not null default 'residential' check (kind in ('residential', 'interest', 'marketplace', 'professional')),
  locality text check (char_length(locality) <= 60),
  city text not null default 'Bengaluru',
  cover_url text,
  invite_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
    check (invite_code ~ '^[A-Z0-9]{6,12}$'),
  discovery_policy public.discovery_policy not null default 'off',
  allow_name_external boolean not null default false,
  is_sample boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.memberships (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.membership_role not null default 'member',
  discoverable_externally boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create index memberships_user_idx on public.memberships (user_id);

-- Offerings: skills, services, products, interests ----------------------------

create table public.offerings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.offering_kind not null,
  label text not null check (char_length(label) between 2 and 60),
  category_slug text references public.categories (slug),
  note text check (char_length(note) <= 200),
  service_area text check (char_length(service_area) <= 80),
  visibility public.offering_visibility not null default 'community',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    to_tsvector('english', label || ' ' || coalesce(note, ''))
  ) stored
);

create index offerings_user_idx on public.offerings (user_id);
create index offerings_search_idx on public.offerings using gin (search_vector);
create index offerings_label_trgm_idx on public.offerings using gin (label extensions.gin_trgm_ops);

-- Requests & replies ----------------------------------------------------------

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  -- Required so the Demand Pulse can count every request.
  category_slug text not null default 'other' references public.categories (slug),
  title text not null check (char_length(title) between 4 and 120),
  body text check (char_length(body) <= 2000),
  status public.request_status not null default 'open',
  solved_reply_id uuid,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    to_tsvector('english', title || ' ' || coalesce(body, ''))
  ) stored,
  -- A solving reply only makes sense on a solved request. (Solved without a
  -- reply is allowed: "sorted it offline".)
  check (solved_reply_id is null or status = 'solved')
);

create index requests_feed_idx on public.requests (community_id, created_at desc);
create index requests_search_idx on public.requests using gin (search_vector);
create index requests_title_trgm_idx on public.requests using gin (title extensions.gin_trgm_ops);

create trigger requests_updated_at before update on public.requests
  for each row execute function private.set_updated_at();

create table public.replies (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  kind public.reply_kind not null default 'answer',
  body text not null check (char_length(body) between 1 and 2000),
  -- 'recommend' points at a member, or at someone outside GRPLY (ext_*).
  -- ext_* details are community-only: replies are never searchable outside it.
  recommended_user_id uuid references public.profiles (id) on delete set null,
  ext_name text check (char_length(ext_name) <= 80),
  ext_trade text check (char_length(ext_trade) <= 80),
  ext_phone text check (char_length(ext_phone) <= 20),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    to_tsvector('english', body || ' ' || coalesce(ext_name, '') || ' ' || coalesce(ext_trade, ''))
  ) stored,
  unique (id, request_id),
  check (kind <> 'recommend' or recommended_user_id is not null or ext_name is not null)
);

create index replies_request_idx on public.replies (request_id, created_at);
create index replies_search_idx on public.replies using gin (search_vector);

-- The solving reply must belong to the same request.
alter table public.requests
  add constraint requests_solved_reply_fk
  foreign key (solved_reply_id, id) references public.replies (id, request_id)
  on delete set null (solved_reply_id);

create table public.helpful_votes (
  reply_id uuid not null references public.replies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (reply_id, user_id)
);

-- Connections (consent-based contact reveal; not chat) ------------------------

create table public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  context_community_id uuid references public.communities (id) on delete set null,
  note text check (char_length(note) <= 280),
  status public.connection_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_user <> to_user)
);

-- One live request per pair, whichever direction it was sent in.
create unique index connection_requests_one_open_idx
  on public.connection_requests (least(from_user, to_user), greatest(from_user, to_user))
  where status in ('pending', 'accepted');
create index connection_requests_to_idx on public.connection_requests (to_user, status);

-- Product events for pilot metrics (write-only for users) ---------------------

create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null default auth.uid(),
  community_id uuid references public.communities (id) on delete set null,
  name text not null check (name ~ '^[a-z][a-z0-9_.]{2,60}$'),
  entity_id uuid,
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 2048),
  created_at timestamptz not null default now()
);

create index events_name_time_idx on public.events (name, created_at);

-- Helper functions used by policies ------------------------------------------
-- security definer so policies can check membership without recursing
-- into the memberships policy itself.

create function private.is_member(p_community uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.community_id = p_community and m.user_id = auth.uid()
  );
$$;

create function private.is_community_admin(p_community uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.community_id = p_community and m.user_id = auth.uid() and m.role = 'admin'
  );
$$;

create function private.is_member_of(p_community uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.community_id = p_community and m.user_id = p_user
  );
$$;

create function private.shares_community(p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.memberships mine
    join public.memberships theirs on theirs.community_id = mine.community_id
    where mine.user_id = auth.uid() and theirs.user_id = p_other
  );
$$;

create function private.is_connected(p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.connection_requests c
    where c.status = 'accepted'
      and ((c.from_user = auth.uid() and c.to_user = p_other)
        or (c.to_user = auth.uid() and c.from_user = p_other))
  );
$$;

-- True when the viewer belongs to any sample community (the demo account).
create function private.viewer_in_sample() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    join public.communities c on c.id = m.community_id
    where m.user_id = auth.uid() and c.is_sample
  );
$$;

-- Both permissions are required: community allows it AND member consented.
-- Sample and real communities never discover each other.
create function private.can_discover_externally(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.memberships m
    join public.communities c on c.id = m.community_id
    where m.user_id = p_user
      and m.discoverable_externally
      and c.discovery_policy = 'opted_in'
      and c.is_sample = private.viewer_in_sample()
  );
$$;

-- Row level security ---------------------------------------------------------

alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_contacts enable row level security;
alter table public.communities enable row level security;
alter table public.memberships enable row level security;
alter table public.offerings enable row level security;
alter table public.requests enable row level security;
alter table public.replies enable row level security;
alter table public.helpful_votes enable row level security;
alter table public.connection_requests enable row level security;
alter table public.events enable row level security;

-- Supabase grants everything to anon/authenticated by default. Start from
-- nothing and grant only what the app needs, column by column for updates.
revoke all on all tables in schema public from anon, authenticated;

grant select on public.categories to authenticated;
create policy "categories are readable" on public.categories
  for select to authenticated using (true);

-- profiles
grant select on public.profiles to authenticated;
grant update (display_name, avatar_url, headline, bio, locality, onboarded_at)
  on public.profiles to authenticated;
create policy "see own profile, community members and connections" on public.profiles
  for select to authenticated
  using (id = auth.uid() or private.shares_community(id) or private.is_connected(id));
create policy "edit own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- profile_contacts
grant select, insert, delete on public.profile_contacts to authenticated;
grant update (method, value) on public.profile_contacts to authenticated;
create policy "see own contact or a connection's" on public.profile_contacts
  for select to authenticated
  using (user_id = auth.uid() or private.is_connected(user_id));
create policy "add own contact" on public.profile_contacts
  for insert to authenticated with check (user_id = auth.uid());
create policy "edit own contact" on public.profile_contacts
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "remove own contact" on public.profile_contacts
  for delete to authenticated using (user_id = auth.uid());

-- communities: created by the GRPLY team for the pilot (service role).
grant select on public.communities to authenticated;
grant update (name, description, locality, cover_url, discovery_policy, allow_name_external)
  on public.communities to authenticated;
create policy "members see their communities" on public.communities
  for select to authenticated using (private.is_member(id));
create policy "admins edit their community" on public.communities
  for update to authenticated
  using (private.is_community_admin(id)) with check (private.is_community_admin(id));

-- memberships: joining happens only through join_community().
grant select, delete on public.memberships to authenticated;
grant update (discoverable_externally) on public.memberships to authenticated;
create policy "members see fellow members" on public.memberships
  for select to authenticated using (private.is_member(community_id));
create policy "members set their own discovery consent" on public.memberships
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "leave, or admin removes" on public.memberships
  for delete to authenticated
  using (user_id = auth.uid() or private.is_community_admin(community_id));

-- offerings: outsiders never read this table; they use search_external_people().
grant select, insert, delete on public.offerings to authenticated;
grant update (kind, label, category_slug, note, service_area, visibility, is_active)
  on public.offerings to authenticated;
create policy "see own offerings and visible ones of community members" on public.offerings
  for select to authenticated
  using (
    user_id = auth.uid()
    or (visibility <> 'hidden' and is_active and private.shares_community(user_id))
  );
create policy "add own offering" on public.offerings
  for insert to authenticated with check (user_id = auth.uid());
create policy "edit own offering" on public.offerings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "remove own offering" on public.offerings
  for delete to authenticated using (user_id = auth.uid());

-- requests
grant select, insert, delete on public.requests to authenticated;
grant update (title, body, category_slug, status, solved_reply_id) on public.requests to authenticated;
create policy "members see community requests" on public.requests
  for select to authenticated
  using (
    private.is_member(community_id)
    and (not is_hidden or author_id = auth.uid() or private.is_community_admin(community_id))
  );
create policy "members post requests in their community" on public.requests
  for insert to authenticated
  with check (
    author_id = auth.uid() and private.is_member(community_id)
    and status = 'open' and solved_reply_id is null and not is_hidden
  );
create policy "authors edit their requests" on public.requests
  for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid() and private.is_member(community_id));
create policy "authors delete their requests" on public.requests
  for delete to authenticated using (author_id = auth.uid());

-- replies
grant select, insert, delete on public.replies to authenticated;
grant update (body, ext_name, ext_trade, ext_phone) on public.replies to authenticated;
-- Replies follow their request: the `exists` subquery runs under the
-- requests policy, so a hidden request also hides its replies.
create policy "members see replies on requests they can see" on public.replies
  for select to authenticated
  using (
    exists (select 1 from public.requests r where r.id = request_id)
    and (not is_hidden or author_id = auth.uid())
  );
create policy "members reply to requests they can see" on public.replies
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and not is_hidden
    and exists (
      select 1 from public.requests r
      where r.id = request_id
        and private.is_member(r.community_id)
        and (recommended_user_id is null or private.is_member_of(r.community_id, recommended_user_id))
    )
  );
create policy "authors edit their replies" on public.replies
  for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "authors delete their replies" on public.replies
  for delete to authenticated using (author_id = auth.uid());

-- helpful votes
grant select, insert, delete on public.helpful_votes to authenticated;
create policy "members see votes in their community" on public.helpful_votes
  for select to authenticated
  using (exists (select 1 from public.replies r where r.id = reply_id));
create policy "vote on others' replies in your community" on public.helpful_votes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.replies r
      where r.id = reply_id and r.author_id is distinct from auth.uid()
    )
  );
create policy "remove own vote" on public.helpful_votes
  for delete to authenticated using (user_id = auth.uid());

-- connection requests
grant select, insert on public.connection_requests to authenticated;
grant update (status, responded_at) on public.connection_requests to authenticated;
create policy "see requests you sent or received" on public.connection_requests
  for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());
create policy "ask to connect with someone you can discover" on public.connection_requests
  for insert to authenticated
  with check (
    from_user = auth.uid()
    and status = 'pending'
    and responded_at is null
    and (private.shares_community(to_user) or private.can_discover_externally(to_user))
    -- "Context" must be a community both people are actually in.
    and (context_community_id is null
         or (private.is_member(context_community_id) and private.is_member_of(context_community_id, to_user)))
  );
create policy "recipient answers, sender withdraws" on public.connection_requests
  for update to authenticated
  using (
    (to_user = auth.uid() and status = 'pending')
    or (from_user = auth.uid() and status in ('pending', 'accepted'))
  )
  with check (
    (to_user = auth.uid() and status in ('accepted', 'declined'))
    or (from_user = auth.uid() and status = 'withdrawn')
  );

-- events: users can record their own events but never read them back.
grant insert (community_id, name, entity_id, props) on public.events to authenticated;
create policy "record own events" on public.events
  for insert to authenticated
  with check (user_id = auth.uid() and (community_id is null or private.is_member(community_id)));

-- RPC functions ---------------------------------------------------------------

-- Invite preview: shown before sign-in, so anon may call it. Returns only
-- public-facing basics; never members or content. Sample communities excluded.
create function public.preview_community(p_code text)
returns table (name text, description text, locality text, city text, kind text, member_count bigint)
language sql stable security definer set search_path = '' as $$
  select c.name, c.description, c.locality, c.city, c.kind,
         (select count(*) from public.memberships m where m.community_id = c.id)
  from public.communities c
  where c.invite_code = upper(trim(p_code)) and not c.is_sample;
$$;

create function public.join_community(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_community uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a community' using errcode = '28000';
  end if;

  select c.id into v_community
  from public.communities c
  where c.invite_code = upper(trim(p_code)) and not c.is_sample;

  if v_community is null then
    raise exception 'That invite code is not valid' using errcode = 'P0002';
  end if;

  insert into public.memberships (community_id, user_id)
  values (v_community, auth.uid())
  on conflict do nothing;

  return v_community;
end;
$$;

-- Cross-community search: limited cards only (first name + initial, photo,
-- the matching offering, and the community name only if it allows that).
-- Excludes people the viewer already shares a community with.
create function public.search_external_people(p_query text)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  offering_id uuid,
  offering_kind public.offering_kind,
  offering_label text,
  community_name text
)
language sql stable security definer set search_path = '' as $$
  select
    p.id,
    split_part(p.display_name, ' ', 1)
      || case when split_part(p.display_name, ' ', 2) <> ''
              then ' ' || left(split_part(p.display_name, ' ', 2), 1) || '.' else '' end,
    p.avatar_url,
    o.id,
    o.kind,
    o.label,
    (select c.name
       from public.memberships m
       join public.communities c on c.id = m.community_id
      where m.user_id = p.id
        and m.discoverable_externally
        and c.discovery_policy = 'opted_in'
        and c.allow_name_external
        and c.is_sample = private.viewer_in_sample()
      order by c.name
      limit 1)
  from public.offerings o
  join public.profiles p on p.id = o.user_id
  where auth.uid() is not null
    and char_length(trim(p_query)) >= 2
    and o.visibility = 'external'
    and o.is_active
    and p.id <> auth.uid()
    and not private.shares_community(p.id)
    and private.can_discover_externally(p.id)
    and (
      o.search_vector @@ websearch_to_tsquery('english', p_query)
      or extensions.similarity(o.label, p_query) > 0.3
    )
  order by extensions.similarity(o.label, p_query) desc, o.created_at desc
  limit 20;
$$;

-- Function privileges ---------------------------------------------------------
-- Public RPCs: signed-in users may call join/search; anon only the preview.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;

-- Private helpers: executable by signed-in users only so policies can run,
-- but not reachable through the API because the schema is not exposed.
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
