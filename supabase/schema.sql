-- Ace of Algo tables. Paste into Supabase → SQL Editor → Run. Safe to run again.
-- Only the site's server (secret key) can read or write them: row level security
-- is on with no policies, so the public key sees nothing.

create table if not exists league (
  id int primary key default 1 check (id = 1),
  state text not null default 'stopped' check (state in ('stopped', 'running', 'ended')),
  season int not null default 1,
  round int not null default 0,
  round_minutes int not null default 15,
  next_round_at timestamptz,
  last_round_at timestamptz,
  busy_until timestamptz not null default 'epoch'
);
insert into league (id) values (1) on conflict do nothing;

create table if not exists players (
  id text primary key,
  email text not null unique,
  name text not null,
  bot_name text not null,
  style text not null default '',
  avatar jsonb not null,
  in_pool boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists players_bot_name on players (lower(bot_name));

create table if not exists matches (
  id text primary key,
  played_at timestamptz not null,
  data jsonb not null
);
create index if not exists matches_played_at on matches (played_at desc);

create table if not exists hands (
  match_id text primary key references matches (id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists hands_created_at on hands (created_at desc);

create table if not exists ratings (
  bot_id text primary key,
  data jsonb not null
);

create table if not exists log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  who text not null,
  text text not null
);

alter table league enable row level security;
alter table players enable row level security;
alter table matches enable row level security;
alter table hands enable row level security;
alter table ratings enable row level security;
alter table log enable row level security;

revoke all on league, players, matches, hands, ratings, log from anon, authenticated;
grant select, insert, update, delete on league, players, matches, hands, ratings, log to service_role;
grant usage on all sequences in schema public to service_role;
