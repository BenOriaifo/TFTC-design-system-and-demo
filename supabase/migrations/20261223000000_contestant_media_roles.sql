alter table public.contestant_media
  add column if not exists media_role text not null default 'additional'
    check (media_role in ('official_audition', 'additional', 'other')),
  add column if not exists official_by text,
  add column if not exists official_at timestamptz,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by text;

create unique index if not exists contestant_media_one_official_audition
  on public.contestant_media(contestant_code)
  where media_role = 'official_audition' and status = 'approved';

create index if not exists contestant_media_public_lookup
  on public.contestant_media(contestant_code, status, media_role);
