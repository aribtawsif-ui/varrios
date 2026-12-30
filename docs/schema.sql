-- VARRIOS target schema for PostgreSQL / Supabase.
-- The demo app stores the same entities in data/db.json so it runs with zero setup.
-- Use this file when you move to a real database. Row-level security is sketched at the bottom.
create extension if not exists vector;

create table users (id uuid primary key default gen_random_uuid(), role text not null default 'customer' check (role in ('customer','seller','admin')), name text, email text unique, phone text unique, created_at timestamptz default now());
create table user_profiles (user_id uuid primary key references users on delete cascade, height numeric, weight numeric, chest numeric, waist numeric, hips numeric, shoulder numeric, inseam numeric, shoe_eu numeric, fit text default 'regular' check (fit in ('slim','regular','oversized')));
create table addresses (id uuid primary key default gen_random_uuid(), user_id uuid references users on delete cascade, name text, phone text, line text, area text, city text);
create table stores (id serial primary key, owner_id uuid references users, name text not null, area text, kind text check (kind in ('physical','online brand','independent')), status text default 'pending' check (status in ('pending','approved','suspended')), commission numeric default 10);
create table seller_verifications (store_id int references stores on delete cascade, nid text, trade_licence text, bank_account text, reviewed_by uuid, reviewed_at timestamptz);
create table product_categories (id serial primary key, slug text unique, name text);
create table products (id text primary key, store_id int references stores, category_id int references product_categories, type text, name text not null, description text, price int not null check (price > 0), discount int default 0, colour_name text, colour_hex text, colour_group text, gender text, tags text[], status text default 'pending', created_at timestamptz default now());
create table product_images (id serial primary key, product_id text references products on delete cascade, url text not null, embedding vector(512));  -- pgvector for visual search
create index on product_images using ivfflat (embedding vector_cosine_ops);
create table product_variants (product_id text references products on delete cascade, size text, primary key (product_id, size));
create table inventory (product_id text, size text, qty int not null check (qty >= 0), primary key (product_id, size), foreign key (product_id, size) references product_variants);
create table size_charts (product_id text references products on delete cascade, size text, measure text, min_cm numeric, max_cm numeric, primary key (product_id, size, measure));
create table carts (id uuid primary key default gen_random_uuid(), user_id uuid references users);
create table cart_items (cart_id uuid references carts on delete cascade, product_id text, size text, qty int check (qty between 1 and 10), bundle int);
create table orders (id text primary key, user_id uuid references users, subtotal int, delivery int, total int, same_day boolean, status text, created_at timestamptz default now());
create table seller_orders (id text, order_id text references orders on delete cascade, store_id int references stores, status text, subtotal int, delivery_share int, commission int, primary key (order_id, id));
create table order_items (order_id text, seller_order_id text, product_id text references products, size text, qty int, unit_price int);
create table payments (id uuid primary key default gen_random_uuid(), order_id text references orders, method text, status text, txn_id text unique, amount int, raw jsonb);  -- unique txn_id = idempotency
create table refunds (id uuid primary key default gen_random_uuid(), order_id text references orders, amount int, status text, created_at timestamptz default now());
create table shipments (id uuid primary key default gen_random_uuid(), order_id text, seller_order_id text, mode text check (mode in ('single','hub-consolidated','separate-subsidised')), courier text, tracking_id text, status text);
create table reviews (id serial primary key, product_id text references products, user_id uuid references users, rating int check (rating between 1 and 5), body text, created_at timestamptz default now());
create table wishlists (user_id uuid references users on delete cascade, product_id text references products on delete cascade, primary key (user_id, product_id));
create table promotions (id serial primary key, name text, percent int, starts_at timestamptz, ends_at timestamptz);
create table coupons (code text primary key, percent int, max_uses int, used int default 0, expires_at timestamptz);
create table ai_search_history (id serial primary key, user_id uuid, kind text, mode text, created_at timestamptz default now());  -- never store photos
create table ai_recommendations (id serial primary key, user_id uuid, kind text, payload jsonb, created_at timestamptz default now());
create table chat_sessions (id uuid primary key default gen_random_uuid(), user_id uuid, created_at timestamptz default now());
create table notifications (id serial primary key, user_id uuid references users on delete cascade, body text, read boolean default false);
create table audit_logs (id bigserial primary key, actor text, action text, detail text, created_at timestamptz default now());

-- Row-level security sketch (Supabase)
alter table user_profiles enable row level security;  create policy own_profile on user_profiles using (user_id = auth.uid());
alter table orders enable row level security;         create policy own_orders  on orders using (user_id = auth.uid());
alter table wishlists enable row level security;      create policy own_wishes  on wishlists using (user_id = auth.uid());
alter table products enable row level security;       create policy public_read on products for select using (status = 'approved');
