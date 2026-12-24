# The database

Supabase (Postgres) holds everything a hosted league needs. On one computer the site uses files in `web/.data/` instead, so you can skip this page.

```mermaid
erDiagram
  players ||--o{ versions : uploads
  players |o--o| versions : "active_version plays"
  versions ||--o| bot_files : "code"
  versions ||--o{ jobs : "is checked by"
  jobs ||--o| job_results : "result, until the round is saved"
  players ||--o{ reports : "own match reports"
  players ||--o{ notices : messages
  matches ||--o| hands : "hand log"
  players { text id PK
    text email UK
    text bot_name UK
    int active_version FK }
  versions { text id PK
    text player_id FK
    int number
    text status }
  jobs { text id PK
    text kind "check or match"
    text status
    timestamptz lease_until }
  matches { text id PK
    timestamptz played_at
    jsonb data }
  ratings { text bot_id PK
    jsonb data }
  league { int id PK "always 1"
    text state
    int round
    int open_round }
```

| Table | Holds | Kept |
| --- | --- | --- |
| `league` | One row: state, round, timing. Also the lock that stops two servers playing the same round | always |
| `players` | Name, mail address, bot name, avatar, which version plays | until deleted |
| `versions` | Every upload and what its check said | with the player |
| `bot_files` | The code itself, apart so that lists stay small | the newest 5, and the one that plays |
| `jobs`, `job_results` | Work for the match computer | until the check or round is saved |
| `workers` | When each match computer was last seen | always |
| `matches` | Result of every match, about 2 KB each | until results are cleared |
| `hands` | Every hand of a match, about 50 KB each | newest 1,000 matches |
| `ratings` | One row per bot, house bots too | until results are cleared |
| `reports` | A player's strikes, slowest decision and errors | 3 days |
| `notices` | Messages to a player | with the player |
| `log` | What organisers did, and problems | always |

`ratings.bot_id` and the bots inside `matches` are not foreign keys on purpose: house bots have no row in `players`, and matches stay when a player is deleted.

**Who can read it:** only the website's server, with the secret key. Row level security is on for every table, with no policies, and the public key has no rights at all. The match computer never gets a key.

## Set up or update

You need the [Supabase CLI](https://supabase.com/docs/guides/cli), version 3 or newer. From the top folder of the repository:

```
supabase login
supabase link --project-ref YOUR-PROJECT
supabase db push --remote --dry-run      # shows what would run
supabase db push --remote
```

It remembers what already ran, so running it again changes nothing. Without the CLI, paste the files in `migrations/` into the SQL Editor one at a time, oldest first. They are safe to run twice.

Update the database **before** the website: the new website may need what a migration adds.

## Change the database

1. `supabase migration new what_it_does` makes an empty file in `migrations/`.
2. Write the SQL. Make it safe to run twice (`if not exists`, `create or replace`). A new table also needs `enable row level security`, `revoke all ... from anon, authenticated` and a `grant` to `service_role`; the test fails if you forget.
3. If the site reads or writes it, update `web/lib/server/supabaseStore.ts` **and** `fileStore.ts`, and the privacy page if it is about people.
4. `./supabase/test.sh` runs every migration on a throwaway database that already has a player, then plays a league on it. GitHub runs it on every pull request.

- **Never edit a migration that has run anywhere.** To undo one, write a new one.
- **Removing or renaming a column takes two releases:** first a website that no longer uses it, then the migration that drops it. Otherwise the running site breaks in between.

## Back up and restore

Back up before every update, and daily while a league runs: do not rely on the free plan for backups.

```
supabase db dump --remote --data-only --use-copy --schema public -f ~/aceofalgo-backup.sql
```

**The file holds mail addresses and every player's code.** Keep it out of the repository and off shared drives.

To restore into a new, empty project: push the migrations, run `truncate league cascade;` in the SQL Editor (they add the first row, and the backup has its own), then:

```
psql "YOUR-CONNECTION-STRING" -v ON_ERROR_STOP=1 -f ~/aceofalgo-backup.sql
```
