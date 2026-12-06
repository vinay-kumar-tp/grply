-- Phase 2D: knowledge search (requests and replies)
-- ---------------------------------------------------------------------------
-- search_knowledge() finds requests whose title, description or replies
-- match a set of term groups. It runs with the CALLER's permissions
-- (security invoker), so row-level security decides everything it can see:
-- membership, hidden posts, guest isolation, sample vs real. A search can
-- never reveal, count or rank anything the viewer couldn't open directly.
--
-- The app turns the typed query into term groups first (filler words
-- dropped, synonyms added): e.g. "AC servicing" -> {'ac|air conditioner|aircon',
-- 'servicing|service'}. Each group matches if any alternative matches.
-- A term matches a text by English word matching (stemmed: "tutors" ~
-- "tutor"), or, for terms of 5+ letters, by close spelling (trigram word
-- similarity >= 0.6, so "electrican" finds "electrician").
-- The function returns which groups matched in which field; the app ranks.
-- ---------------------------------------------------------------------------

create function private.term_matches(p_term text, p_text text) returns boolean
language sql stable set search_path = '' as $$
  -- Terms are 2–40 characters: nothing longer is a real word, and very long
  -- repetitive strings would otherwise fuzzy-match by their letter triples.
  select p_text is not null and p_term is not null and char_length(trim(p_term)) between 2 and 40 and (
    to_tsvector('english', p_text) @@ phraseto_tsquery('english', p_term)
    or (char_length(p_term) >= 5 and extensions.word_similarity(p_term, p_text) >= 0.6)
  );
$$;

create function public.search_knowledge(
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
    -- Only requests the caller can see (RLS applies here).
    select r.id, r.author_id, r.title, r.body, r.category_slug, r.status, r.created_at, r.community_id, r.solved_reply_id
    from public.requests r
    where (p_community is null or r.community_id = p_community)
      and (p_exclude is null or r.id <> p_exclude)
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
    ) x
    where cardinality(x.terms) > 0
    order by x.request_id, cardinality(x.terms) desc, x.is_solution desc, x.created_at, x.id
  )
  select
    f.id, f.author_id, f.title, f.body, f.category_slug, f.status, f.created_at, f.community_id,
    co.name, co.is_sample,
    (select count(*)::integer from public.replies a where a.request_id = f.id),
    f.t_terms, f.b_terms, coalesce(rh.terms, '{}'::text[]),
    rh.id, rh.body, rh.author_name, coalesce(rh.is_solution, false)
  from field_hits f
  join public.communities co on co.id = f.community_id
  left join reply_hits rh on rh.request_id = f.id
  where cardinality(f.t_terms) > 0 or cardinality(f.b_terms) > 0 or rh.request_id is not null
  order by cardinality(f.t_terms) desc, cardinality(f.b_terms) desc, f.created_at desc, f.id
  limit greatest(1, least(coalesce(p_limit, 50), 50));
$$;

-- Privileges ----------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.preview_community(text) to anon;
grant execute on function public.preview_request(uuid) to anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
