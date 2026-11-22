-- Extend Site Media to support service galleries and campaign video.
-- This is a draft migration. It has NOT been applied to any database.

alter type public.site_media_placement_enum add value if not exists 'logo';
alter type public.site_media_placement_enum add value if not exists 'footer_logo';
alter type public.site_media_placement_enum add value if not exists 'repair_promo';
alter type public.site_media_placement_enum add value if not exists 'location';
alter type public.site_media_placement_enum add value if not exists 'promotions';

alter table public.site_media
  add column if not exists media_type text not null default 'image',
  add column if not exists mime_type text,
  add column if not exists file_size_bytes bigint;

alter table public.site_media
  add constraint site_media_media_type_check
  check (media_type in ('image', 'video'));

alter table public.site_media
  add constraint site_media_file_size_nonnegative_check
  check (file_size_bytes is null or file_size_bytes >= 0);

update storage.buckets
set
  file_size_limit = 104857600,
  allowed_mime_types = array[
    'image/jpeg', 'image/png', 'image/webp',
    'video/mp4', 'video/webm'
  ]
where id = 'site-media';

create table public.site_promotions (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.site_media(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  description text,
  cta_label text,
  cta_url text,
  starts_at timestamptz,
  ends_at timestamptz,
  display_order integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_promotions_date_window_check
    check (starts_at is null or ends_at is null or ends_at > starts_at),
  constraint site_promotions_cta_pair_check
    check (
      (cta_label is null and cta_url is null)
      or
      (nullif(trim(cta_label), '') is not null and nullif(trim(cta_url), '') is not null)
    ),
  constraint site_promotions_cta_url_check
    check (
      cta_url is null
      or (
        position(chr(92) in cta_url) = 0
        and (
          (cta_url like '/%' and cta_url not like '//%')
          or cta_url ~* '^https?://'
        )
      )
    ),
  constraint site_promotions_cta_label_length_check
    check (cta_label is null or char_length(trim(cta_label)) <= 40),
  constraint site_promotions_description_length_check
    check (description is null or char_length(trim(description)) <= 500),
  constraint site_promotions_display_order_check
    check (display_order >= 0)
);

create index site_promotions_public_schedule_idx
  on public.site_promotions (is_active, starts_at, ends_at, display_order);

create trigger set_site_promotions_updated_at
  before update on public.site_promotions
  for each row execute function public.set_updated_at();

alter table public.site_promotions enable row level security;

create policy "active scheduled promotions readable by everyone"
  on public.site_promotions
  for select to anon, authenticated
  using (
    is_active
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  );

create policy "settings.write can read all promotions"
  on public.site_promotions
  for select to authenticated
  using (public.has_permission(auth.uid(), 'settings.write'));

create policy "settings.write manages promotions"
  on public.site_promotions
  for insert to authenticated
  with check (public.has_permission(auth.uid(), 'settings.write'));

create policy "settings.write updates promotions"
  on public.site_promotions
  for update to authenticated
  using (public.has_permission(auth.uid(), 'settings.write'))
  with check (public.has_permission(auth.uid(), 'settings.write'));

create policy "settings.write deletes promotions"
  on public.site_promotions
  for delete to authenticated
  using (public.has_permission(auth.uid(), 'settings.write'));

grant select, insert, update, delete on public.site_promotions to authenticated;
grant select on public.site_promotions to anon;
