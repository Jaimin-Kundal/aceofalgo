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

-- Players' bots: every upload is a version; the code sits apart so lists stay small.
alter table league add column if not exists open_round int;
alter table league add column if not exists uploads_open boolean not null default true;
alter table players add column if not exists active_version int;

create table if not exists versions (
  id text primary key,
  player_id text not null references players (id) on delete cascade,
  number int not null,
  status text not null check (status in ('waiting', 'checking', 'passed', 'rejected')),
  size int not null,
  sha256 text not null,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  report jsonb,
  has_file boolean not null default true,
  unique (player_id, number)
);

create table if not exists bot_files (
  version_id text primary key references versions (id) on delete cascade,
  source text not null
);

-- Work for the match worker, and results waiting for the rest of their round.
create table if not exists jobs (
  id text primary key,
  kind text not null check (kind in ('check', 'match')),
  version_id text references versions (id) on delete cascade,
  plan jsonb,
  status text not null default 'waiting' check (status in ('waiting', 'running', 'done', 'failed')),
  attempts int not null default 0,
  worker text,
  lease_until timestamptz,
  error text,
  created_at timestamptz not null default now()
);

create table if not exists job_results (
  job_id text primary key references jobs (id) on delete cascade,
  data jsonb not null
);

create table if not exists workers (
  id text primary key,
  engine text not null,
  seen_at timestamptz not null,
  job_id text
);

-- What only the player sees: how their matches went, and messages from the league.
create table if not exists reports (
  id text primary key,
  player_id text not null references players (id) on delete cascade,
  played_at timestamptz not null,
  data jsonb not null
);
create index if not exists reports_player on reports (player_id, played_at desc);
create index if not exists reports_played_at on reports (played_at);

create table if not exists notices (
  id text primary key,
  player_id text not null references players (id) on delete cascade,
  at timestamptz not null,
  tone text not null,
  text text not null,
  read boolean not null default false
);
create index if not exists notices_player on notices (player_id, at desc);

alter table versions enable row level security;
alter table bot_files enable row level security;
alter table jobs enable row level security;
alter table job_results enable row level security;
alter table workers enable row level security;
alter table reports enable row level security;
alter table notices enable row level security;
alter table league enable row level security;
alter table players enable row level security;
alter table matches enable row level security;
alter table hands enable row level security;
alter table ratings enable row level security;
alter table log enable row level security;

revoke all on league, players, matches, hands, ratings, log, versions, bot_files, jobs, job_results, workers, reports, notices from anon, authenticated;
grant select, insert, update, delete on league, players, matches, hands, ratings, log, versions, bot_files, jobs, job_results, workers, reports, notices to service_role;
grant usage on all sequences in schema public to service_role;
