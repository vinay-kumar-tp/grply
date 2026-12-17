-- Minimal stand-in for the parts of Supabase the migrations rely on, so the
-- schema and its row-level security can be tested in an in-memory Postgres
-- (PGlite). Mirrors Supabase defaults: roles, auth.users, auth.uid(), the
-- extensions schema, and default grants to anon/authenticated.

create schema auth;
create schema extensions;

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

grant usage on schema public, extensions to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_app_meta_data jsonb not null default '{}'::jsonb,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create function auth.uid() returns uuid
language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;

grant execute on function auth.uid() to anon, authenticated, service_role;

-- Supabase grants new public objects to these roles by default.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- Anonymous sign-ins (used by the guest demo) and auth.jwt().
alter table auth.users add column is_anonymous boolean not null default false;

create function auth.jwt() returns jsonb
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

grant execute on function auth.jwt() to anon, authenticated, service_role;
