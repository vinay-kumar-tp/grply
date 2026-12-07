-- Phase 3C: a distinct status for a connection that one person removed.
-- On its own because Postgres can't use a new enum value in the same
-- transaction that adds it; 20261213000100 uses it.
alter type public.connection_status add value if not exists 'removed';
