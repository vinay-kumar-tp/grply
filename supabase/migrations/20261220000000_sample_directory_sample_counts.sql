create or replace function public.sample_community_directory(
  p_query text default null,
  p_category text default null
)
returns table (
  community_id uuid,
  slug text,
  name text,
  description text,
  category text,
  locality text,
  invite_code text,
  member_count bigint
)
language sql stable security definer set search_path = '' as $$
  select
    c.id,
    c.slug,
    c.name,
    c.description,
    sc.category,
    c.locality,
    c.invite_code,
    count(m.user_id) filter (where u.raw_app_meta_data ->> 'sample' = 'true')::bigint
  from public.communities c
  join private.sample_community_catalog sc on sc.community_id = c.id
  left join public.memberships m on m.community_id = c.id
  left join auth.users u on u.id = m.user_id
  where auth.uid() is not null
    and private.is_guest(auth.uid())
    and c.is_sample
    and (nullif(btrim(coalesce(p_category, '')), '') is null or sc.category = btrim(p_category))
    and (
      nullif(btrim(coalesce(p_query, '')), '') is null
      or strpos(
        lower(concat_ws(' ', c.name, c.description, sc.category, c.locality)),
        lower(left(btrim(p_query), 80))
      ) > 0
    )
  group by c.id, sc.category
  order by sc.category, c.name;
$$;
