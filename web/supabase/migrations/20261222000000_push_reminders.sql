create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table if not exists public.push_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null,
  reminder_type text not null check (reminder_type in ('atEvent', 'oneDayBefore', 'oneWeekBefore')),
  event_title text not null,
  client_name text not null,
  location text not null default '',
  plan_name text not null,
  starts_at timestamptz not null,
  time_zone text not null,
  has_contract boolean not null default false,
  scheduled_at timestamptz not null,
  schedule_name text not null,
  schedule_created boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'cancelled')),
  sending_started_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, event_id, reminder_type)
);

create index if not exists push_reminders_user_status_idx
  on public.push_reminders (user_id, status);

alter table public.push_subscriptions enable row level security;
alter table public.push_reminders enable row level security;

revoke all on table public.push_subscriptions, public.push_reminders from public, anon, authenticated;
grant select, insert, update, delete on table public.push_subscriptions, public.push_reminders to service_role;
