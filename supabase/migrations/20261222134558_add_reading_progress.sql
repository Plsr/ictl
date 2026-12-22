alter table public.articles
  add column if not exists reading_progress smallint not null default 0
    constraint articles_reading_progress_range check (reading_progress >= 0 and reading_progress <= 100),
  add column if not exists last_read_at timestamptz;
