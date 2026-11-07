-- Pre-programmed schema for when a database is enabled (not applied today).
-- Mirrors src/lib/persistence.ts STORE_KEYS and src/lib/agents.ts Operation.
create table if not exists paper_operations (
  id text primary key,
  user_id uuid not null,
  symbol text not null,
  side text not null check (side in ('LONG','SHORT')),
  status text not null check (status in ('open','closed')),
  entry numeric not null,
  exit numeric,
  quantity numeric not null,
  agent_id text not null,
  simulated boolean not null default true,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);
create table if not exists risk_limits (
  user_id uuid primary key,
  max_order_usd numeric not null default 1000,
  max_daily_loss_usd numeric not null default 200,
  kill_switch boolean not null default false,
  updated_at timestamptz not null default now()
);
-- Shared server cache for community feeds (survives restarts; replaces the in-memory Reddit cache).
create table if not exists feed_cache (
  source text primary key,
  payload jsonb not null,
  fetched_at timestamptz not null,
  next_allowed_at timestamptz not null,
  failures int not null default 0
);
-- Enable row level security and per-user policies on paper_operations and risk_limits when activating.
