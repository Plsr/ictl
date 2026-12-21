create table public.articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null,
  title text not null,
  author text,
  site_name text,
  content_html text,
  excerpt text,
  word_count integer check (word_count is null or word_count >= 0),
  reading_time_minutes integer check (reading_time_minutes is null or reading_time_minutes >= 1),
  status text not null default 'unread' check (status in ('unread', 'archived')),
  notes text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, url)
);
create index articles_user_status_created_idx on public.articles (user_id, status, created_at desc);

create table public.highlights (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  quote text not null,
  note text,
  start_offset integer not null check (start_offset >= 0),
  end_offset integer not null check (end_offset > start_offset),
  prefix text,
  suffix text,
  created_at timestamptz not null default now()
);
create index highlights_article_user_idx on public.highlights (article_id, user_id, start_offset);
create index highlights_user_created_idx on public.highlights (user_id, created_at desc);

alter table public.articles enable row level security;
alter table public.highlights enable row level security;

create policy "articles_select_own" on public.articles for select to authenticated using ((select auth.uid()) = user_id);
create policy "articles_insert_own" on public.articles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "articles_update_own" on public.articles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "articles_delete_own" on public.articles for delete to authenticated using ((select auth.uid()) = user_id);

create policy "highlights_select_own" on public.highlights for select to authenticated using ((select auth.uid()) = user_id);
create policy "highlights_insert_own" on public.highlights for insert to authenticated with check ((select auth.uid()) = user_id and exists (select 1 from public.articles a where a.id = article_id and a.user_id = (select auth.uid())));
create policy "highlights_update_own" on public.highlights for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and exists (select 1 from public.articles a where a.id = article_id and a.user_id = (select auth.uid())));
create policy "highlights_delete_own" on public.highlights for delete to authenticated using ((select auth.uid()) = user_id);
