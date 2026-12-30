-- ALKAN EXPRESS: initial database schema
-- Run this file in Supabase Dashboard > SQL Editor.
-- Do not disable RLS and do not put secret/service_role keys in the frontend.

create extension if not exists pgcrypto;

create type public.user_role as enum ('customer', 'admin');
create type public.order_status as enum (
  'submitted',
  'under_review',
  'approved',
  'courier_assigned',
  'collecting',
  'delivering',
  'completed',
  'rejected',
  'needs_information'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.couriers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default (
    'ALK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
  ),
  customer_id uuid not null references public.profiles(id),
  customer_name text not null,
  customer_phone text not null,
  category text not null check (category in (
    'documents', 'shopping', 'parcels', 'products', 'auto_parts', 'other'
  )),
  description text not null,
  pickup_address text not null,
  destination_address text not null,
  stops jsonb not null default '[]'::jsonb,
  observations text,
  attachment_paths text[] not null default '{}',
  status public.order_status not null default 'submitted',
  price numeric(12,2) check (price is null or price >= 0),
  currency text not null default 'AOA',
  courier_id uuid references public.couriers(id) on delete set null,
  internal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  changed_by uuid references public.profiles(id),
  previous_status public.order_status,
  new_status public.order_status not null,
  note text,
  created_at timestamptz not null default now()
);

create index orders_customer_created_idx on public.orders(customer_id, created_at desc);
create index orders_status_created_idx on public.orders(status, created_at desc);
create index order_history_order_created_idx on public.order_status_history(order_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- Create a customer profile automatically after sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Record the initial status and every subsequent status change.
create or replace function public.record_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, changed_by, new_status)
    values (new.id, new.customer_id, new.status);
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (
      order_id, changed_by, previous_status, new_status
    ) values (
      new.id, auth.uid(), old.status, new.status
    );
  end if;
  return new;
end;
$$;

create trigger orders_record_status
after insert or update of status on public.orders
for each row execute function public.record_order_status_change();

alter table public.profiles enable row level security;
alter table public.couriers enable row level security;
alter table public.orders enable row level security;
alter table public.order_status_history enable row level security;

-- Profiles: users can read/update their own basic profile.
create policy "Users read own profile"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "Users update own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()) and role = 'customer');

-- Admin check uses the protected profile role.
create policy "Admins read all profiles"
on public.profiles for select
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

-- Orders: customers create and read only their own orders.
create policy "Customers create own orders"
on public.orders for insert
to authenticated
with check (
  customer_id = (select auth.uid())
  and status = 'submitted'
  and price is null
  and courier_id is null
  and internal_notes is null
);

create policy "Customers read own orders"
on public.orders for select
to authenticated
using (customer_id = (select auth.uid()));

create policy "Admins manage orders"
on public.orders for all
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

-- Couriers and status history are only visible to administrators,
-- except customers can read the history of their own orders.
create policy "Admins manage couriers"
on public.couriers for all
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

create policy "Customers read own order history"
on public.order_status_history for select
to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.customer_id = (select auth.uid())
  )
);

create policy "Admins manage order history"
on public.order_status_history for all
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

-- NOTE: promote the first trusted administrator manually after creating
-- their account, using the SQL Editor:
-- update public.profiles set role = 'admin' where id = 'AUTH_USER_UUID';
