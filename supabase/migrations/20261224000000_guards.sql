-- Constraints, whole uploads and hand cleanup. Changes no data. Run it before updating the website, which calls these functions.
-- To undo: a new migration that drops the two functions, the three constraints and the index, after going back to the older website.
set lock_timeout = '5s';     -- give up instead of making the live site wait

-- Rules the tables keep by themselves. Dropped and added again, so a change here takes effect.
alter table players drop constraint if exists players_active_version;
alter table players add constraint players_active_version
  foreign key (id, active_version) references versions (player_id, number) on delete set null (active_version);
alter table jobs drop constraint if exists jobs_shape;
alter table jobs add constraint jobs_shape
  check (case kind when 'check' then version_id is not null else plan is not null end);
alter table notices drop constraint if exists notices_tone;
alter table notices add constraint notices_tone check (tone in ('good', 'bad', 'info'));
create index if not exists jobs_version on jobs (version_id);

-- An upload is saved whole or not at all: the version, its code and the job that checks it.
create or replace function add_version(version jsonb, source text, job jsonb) returns void
language sql set search_path = '' as $$
  insert into public.versions select * from jsonb_populate_record(null::public.versions, version);
  insert into public.bot_files (version_id, source) values (version ->> 'id', source);
  insert into public.jobs select * from jsonb_populate_record(null::public.jobs, job);
$$;

-- Hand logs are the bulky part: only the newest matches keep theirs.
create or replace function prune_hands(keep int) returns void
language sql set search_path = '' as $$
  delete from public.hands where match_id in
    (select match_id from public.hands order by created_at desc, match_id desc offset keep);
$$;

revoke all on function add_version(jsonb, text, jsonb), prune_hands(int) from public, anon, authenticated;
grant execute on function add_version(jsonb, text, jsonb), prune_hands(int) to service_role;

-- Supabase opens new sequences to the public key; nothing here needs that.
revoke all on all sequences in schema public from anon, authenticated;

reset lock_timeout;
