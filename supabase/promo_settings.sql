-- ALKAN EXPRESS: public advertising slot price
-- Run once in Supabase Dashboard > SQL Editor.

create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  promo_price numeric(12,2) not null default 200.00 check (promo_price >= 0),
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, promo_price)
values (1, 200.00)
on conflict (id) do nothing;

alter table public.site_settings enable row level security;

grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;

drop policy if exists "Public can read advertising price" on public.site_settings;
create policy "Public can read advertising price"
on public.site_settings for select
to anon, authenticated
using (true);

drop policy if exists "Supervisors manage advertising price" on public.site_settings;
create policy "Supervisors manage advertising price"
on public.site_settings for update
to authenticated
using (public.is_admin())
with check (public.is_admin());
