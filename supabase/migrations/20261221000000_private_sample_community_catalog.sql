create table if not exists private.sample_community_catalog (
  community_id uuid primary key references public.communities (id) on delete cascade,
  category text not null check (char_length(btrim(category)) between 2 and 60)
);

create index if not exists sample_community_catalog_category_idx
  on private.sample_community_catalog (category, community_id);

revoke all on private.sample_community_catalog from public, anon, authenticated;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'communities'
      and column_name = 'sample_category'
  ) then
    execute '
      insert into private.sample_community_catalog (community_id, category)
      select id, sample_category
      from public.communities
      where is_sample and sample_category is not null
      on conflict (community_id) do update set category = excluded.category
    ';
    execute 'alter table public.communities drop column sample_category';
  end if;
end;
$$;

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
