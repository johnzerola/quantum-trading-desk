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

-- Banco de contexto das IAs e de assets de design (pré-programado, não aplicado)
create table if not exists ai_handoffs (
  id uuid primary key default gen_random_uuid(),
  agent text not null check (agent in ('codex','claude-code','hermes','lovable','humano')),
  title text not null,
  status text not null default 'done' check (status in ('done','partial','blocked')),
  body text not null,
  files text[] not null default '{}',
  created_at timestamptz not null default now()
);
create table if not exists design_assets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null,
  kind text not null check (kind in ('image','icon','font','video','other')),
  used_in text,
  created_at timestamptz not null default now()
);
create table if not exists context_entries (
  key text primary key,
  content text not null,
  updated_at timestamptz not null default now()
);

-- Estratégias nomeadas (manuais e IA) e vínculos por agente — espelha src/lib/strategy-migration.ts
create table if not exists trading_strategies (
  id text primary key,
  user_id uuid,
  name text not null check (char_length(name) between 2 and 60),
  origin text not null check (origin in ('manual','ai')),
  kind text not null check (kind in ('sma','rsi','breakout')),
  side text not null check (side in ('LONG','SHORT')),
  fast int not null, slow int not null,
  rsi_period int not null, rsi_entry numeric not null, rsi_exit numeric not null,
  breakout_entry int not null, breakout_exit int not null,
  notional_usdt numeric not null check (notional_usdt > 0),
  stop_loss_pct numeric not null check (stop_loss_pct between 0.05 and 10),
  take_profit_pct numeric not null check (take_profit_pct between 0.05 and 20),
  max_minutes int not null check (max_minutes between 1 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists agent_strategy_assignments (
  agent_id text primary key,
  strategy_id text not null references trading_strategies(id) on delete cascade,
  updated_at timestamptz not null default now()
);
-- Vincular uma estratégia nunca liga automação; ao ativar, adicione RLS por user_id.
