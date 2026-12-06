-- Phase 2: community knowledge hub (requests, replies, helpful votes)
-- ---------------------------------------------------------------------------
-- 1. Guest isolation extends to knowledge: guests never see other guests'
--    requests, replies or helpful votes, so every demo run starts clean and
--    demo votes never inflate counts on shared sample answers.
-- 2. No personal contact details in community posts: outside recommendations
--    keep only name, trade and general area; phone numbers and email
--    addresses are rejected in requests and replies.
-- 3. Simulated demo activity is always marked (is_simulated / is_demo) and
--    can't be set by users, so it is never reported as real engagement.
-- 4. Requests can be deleted only while nobody has replied.
-- 5. preview_request(): the only thing a non-member learns from a shared
--    link is the community name and category. Never the title or text.
-- ---------------------------------------------------------------------------

-- Categories: community events were missing --------------------------------

insert into public.categories (slug, label, icon, sort_order)
values ('events', 'Events & activities', 'party-popper', 13)
on conflict (slug) do nothing;

-- Contact-detail guard ------------------------------------------------------

-- True when text contains an Indian mobile/landline-like number or an email.
-- Spaces, dots, brackets and hyphens are ignored, so "98450 12345" and
-- "+91-98450-12345" are both caught. Prices like "₹68,000" are not.
create function private.has_contact_info(p_text text) returns boolean
language sql immutable set search_path = '' as $$
  select p_text is not null and (
    regexp_replace(p_text, '[\s().\-]', '', 'g') ~ '(^|[^0-9])(\+?91|0)?[6-9][0-9]{9}([^0-9]|$)'
    or p_text ~* '[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}'
  );
$$;

alter table public.requests
  add constraint requests_no_contact_info
  check (not private.has_contact_info(title) and not private.has_contact_info(body));

-- Replies: drop the outside phone number, add a general area instead.
alter table public.replies drop column ext_phone;
alter table public.replies
  add column ext_area text check (char_length(ext_area) <= 60),
  add column edited_at timestamptz,
  add column is_simulated boolean not null default false,
  add constraint replies_no_contact_info check (
    not private.has_contact_info(body)
    and not private.has_contact_info(ext_name)
    and not private.has_contact_info(ext_trade)
    and not private.has_contact_info(ext_area)
  );

alter table public.requests add column edited_at timestamptz;
alter table public.helpful_votes add column is_simulated boolean not null default false;

-- "Edited" markers: only content changes count (not solving or reopening).
create function private.mark_request_edited() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.title, new.body, new.category_slug) is distinct from (old.title, old.body, old.category_slug) then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
create trigger requests_mark_edited before update on public.requests
  for each row execute function private.mark_request_edited();

create function private.mark_reply_edited() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.body, new.ext_name, new.ext_trade, new.ext_area)
     is distinct from (old.body, old.ext_name, old.ext_trade, old.ext_area) then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
create trigger replies_mark_edited before update on public.replies
  for each row execute function private.mark_reply_edited();

-- Column privileges: users may never set is_simulated or edited_at.
revoke insert, update on public.replies from authenticated;
grant insert (request_id, author_id, kind, body, recommended_user_id, ext_name, ext_trade, ext_area)
  on public.replies to authenticated;
grant update (body, ext_name, ext_trade, ext_area) on public.replies to authenticated;

revoke insert on public.helpful_votes from authenticated;
grant insert (reply_id, user_id) on public.helpful_votes to authenticated;

-- Helpers -------------------------------------------------------------------

create function private.request_has_replies(p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.replies r where r.request_id = p_request);
$$;

-- Visibility: requests ------------------------------------------------------

drop policy "members see community requests" on public.requests;
create policy "members see community requests" on public.requests
  for select to authenticated
  using (
    private.is_member(community_id)
    and (not is_hidden or author_id = auth.uid() or private.is_community_admin(community_id))
    -- Guests never see other guests' requests.
    and (author_id is null or author_id = auth.uid() or not private.is_guest(author_id))
  );

drop policy "authors delete their requests" on public.requests;
create policy "authors delete their requests while unanswered" on public.requests
  for delete to authenticated
  using (author_id = auth.uid() and not private.request_has_replies(id));

-- Visibility: replies -------------------------------------------------------

drop policy "members see replies on requests they can see" on public.replies;
create policy "members see replies on requests they can see" on public.replies
  for select to authenticated
  using (
    exists (select 1 from public.requests r where r.id = request_id)
    and (not is_hidden or author_id = auth.uid())
    and (author_id is null or author_id = auth.uid() or not private.is_guest(author_id))
  );

drop policy "members reply to requests they can see" on public.replies;
create policy "members reply to requests they can see" on public.replies
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and not is_hidden
    and not is_simulated
    and exists (
      select 1 from public.requests r
      where r.id = request_id
        and private.is_member(r.community_id)
        and (recommended_user_id is null or private.is_member_of(r.community_id, recommended_user_id))
    )
  );

-- Visibility: helpful votes -------------------------------------------------

drop policy "members see votes in their community" on public.helpful_votes;
create policy "members see votes in their community" on public.helpful_votes
  for select to authenticated
  using (
    exists (select 1 from public.replies r where r.id = reply_id)
    -- Count real members' votes and your own; never other guests'.
    and (user_id = auth.uid() or not private.is_guest(user_id))
  );

drop policy "vote on others' replies in your community" on public.helpful_votes;
create policy "vote on others' replies in your community" on public.helpful_votes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not is_simulated
    and exists (
      select 1 from public.replies r
      where r.id = reply_id and r.author_id is distinct from auth.uid()
    )
  );

-- Events: demo vs real ------------------------------------------------------

alter table public.events add column is_demo boolean not null default false;

-- Set by the database, never by the client: anything a guest does, or that
-- happens in a sample community, is demo activity.
create function private.classify_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.is_demo := new.name like 'demo.%'
    or private.is_guest(new.user_id)
    or exists (select 1 from public.communities c where c.id = new.community_id and c.is_sample);
  return new;
end;
$$;
create trigger events_classify before insert on public.events
  for each row execute function private.classify_event();

-- Share-link preview --------------------------------------------------------

-- What anyone holding a request link may learn: the community's name, the
-- category, and whether it is a demo. Nothing the asker wrote.
create function public.preview_request(p_request uuid)
returns table (community_name text, category_slug text, is_sample boolean)
language sql stable security definer set search_path = '' as $$
  select c.name, r.category_slug, c.is_sample
  from public.requests r
  join public.communities c on c.id = r.community_id
  where r.id = p_request and not r.is_hidden;
$$;

-- Privileges ----------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
