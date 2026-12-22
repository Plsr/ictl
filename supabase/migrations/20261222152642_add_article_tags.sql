alter table public.articles
  add column if not exists tags text[] not null default '{}';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'articles_tags_max_count'
      and conrelid = 'public.articles'::regclass
  ) then
    alter table public.articles
      add constraint articles_tags_max_count
      check (cardinality(tags) <= 20);
  end if;
end $$;

create index if not exists articles_tags_gin_idx
  on public.articles
  using gin (tags);
