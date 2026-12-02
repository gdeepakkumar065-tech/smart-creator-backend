-- Smart Creator — Supabase (Postgres) schema
-- Chalao: Supabase dashboard → SQL Editor → ye poora file paste karke Run.
-- Free tier me sab chalta hai. Koi sample/paise wala data nahi hai.

-- Users (customers + owner). Email unique hai.
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  name text,
  created_at timestamptz not null default now()
);

-- Subscriptions (Razorpay subscription ki copy).
-- status: created | authenticated | active | charged | cancelled | completed
create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users (id) on delete cascade,
  razorpay_subscription_id text unique not null,
  razorpay_plan_id text,
  status text not null default 'created',
  trial_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Orders (har successful charge ek order).
-- amount paise me hai (₹50 = 5000).
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users (id) on delete set null,
  razorpay_payment_id text,
  razorpay_order_id text,
  amount integer not null default 0,
  currency text not null default 'INR',
  status text not null default 'captured',
  product text not null default 'Smart Creator',
  created_at timestamptz not null default now()
);

-- Leads (lead magnet form: Free Guide ke liye name + email).
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  source text not null default 'free-guide',
  created_at timestamptz not null default now()
);

-- Email log (Resend se kya bheja, kab, kaam kiya ya nahi).
create table if not exists email_log (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  subject text not null,
  template text not null default 'custom',
  status text not null default 'sent',
  resend_id text,
  error text,
  created_at timestamptz not null default now()
);

-- updated_at apne aap badle (subscriptions ke liye).
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists subscriptions_updated_at on subscriptions;
create trigger subscriptions_updated_at
  before update on subscriptions
  for each row execute function set_updated_at();

-- Tez search ke liye indexes.
create index if not exists idx_subscriptions_user on subscriptions (user_id);
create index if not exists idx_subscriptions_status on subscriptions (status);
create index if not exists idx_orders_user on orders (user_id);
create index if not exists idx_leads_email on leads (email);
create index if not exists idx_email_log_created on email_log (created_at desc);
