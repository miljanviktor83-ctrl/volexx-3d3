-- VOLEX 3D starter schema for Supabase
-- Run in Supabase Dashboard > SQL Editor. Review with your parent/guardian before launch.
create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  price_cents integer not null check (price_cents >= 0),
  active boolean not null default true,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded')),
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'EUR',
  provider text check (provider in ('stripe','paypal')),
  provider_order_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id),
  product_name text not null,
  unit_price_cents integer not null,
  quantity integer not null check (quantity > 0)
);

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Anyone can view active products" on public.products;
create policy "Anyone can view active products" on public.products for select using (active = true);
drop policy if exists "Users view own orders" on public.orders;
create policy "Users view own orders" on public.orders for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users view own order items" on public.order_items;
create policy "Users view own order items" on public.order_items for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- Sample catalog rows (demo products only; replace with your real catalogue).
insert into public.products(slug,name,description,price_cents,image_url) values
('aether-sentinel','Aether Sentinel','Futuristic character collectible concept.',1000,'https://images.unsplash.com/photo-1618005198919-d3d4b5a92ead'),
('nexus-core','Nexus Core','Luminous abstract energy artefact.',750,'https://images.unsplash.com/photo-1634986666676-ec8fd927c23d'),
('obsidian-relic','Obsidian Relic','Metallic artifact concept.',1200,'https://images.unsplash.com/photo-1614728263952-84ea256f9679')
on conflict(slug) do nothing;
