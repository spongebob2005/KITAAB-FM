-- Kitaab FM schema.
-- Every read and write goes through the server with the service role key, so row
-- level security is on with no policies: the public anon key can read nothing.

create table if not exists chapters (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null,
  title        text not null,
  source_url   text,                         -- link the chapter came from, if any
  source_paths text[] not null default '{}', -- uploaded files in the "uploads" bucket
  source_lang  text not null default 'en-IN',
  parse_job_id text,                         -- Document AI job
  status       text not null default 'uploading'
               check (status in ('uploading', 'parsing', 'ready', 'failed')),
  error        text,
  text         text not null default '',
  language     text,                         -- language of the latest episode
  created_at   timestamptz not null default now()
);
create index if not exists chapters_user on chapters (user_id, created_at desc);

create table if not exists episodes (
  id           uuid primary key default gen_random_uuid(),
  chapter_id   uuid not null references chapters on delete cascade,
  style        text not null check (style in ('classroom', 'chai', 'exam')),
  language     text not null,
  minutes      int  not null check (minutes in (5, 10, 15)),
  title        text,
  outline_json jsonb,
  status       text not null default 'outlining'
               check (status in ('outlining', 'scripting', 'voicing', 'ready', 'failed')),
  error        text,
  locked_until timestamptz,                  -- lease held by the running pipeline
  created_at   timestamptz not null default now()
);
create index if not exists episodes_chapter on episodes (chapter_id, created_at desc);
create index if not exists episodes_created on episodes (created_at desc);

-- idx is segment * 1000 + position, so segments can be written in any order.
create table if not exists lines (
  id          uuid primary key default gen_random_uuid(),
  episode_id  uuid not null references episodes on delete cascade,
  idx         int  not null,
  speaker     text not null check (speaker in ('A', 'B')),
  text        text not null,
  audio_url   text,                          -- path in the "audio" bucket
  duration_ms int,
  unique (episode_id, idx)
);

create table if not exists quiz_items (
  id         uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references chapters on delete cascade,
  idx        int  not null,
  idea       text not null,
  kind       text not null check (kind in ('explain', 'example', 'fact')),
  question   text not null,
  key_points text[] not null,
  language   text not null,
  speaker    text not null,                  -- Bulbul voice that asks the question
  audio_url  text,
  box        int  not null default 1 check (box between 1 and 4),
  next_due   timestamptz not null,
  created_at timestamptz not null default now(),
  unique (chapter_id, idx)
);
create index if not exists quiz_items_due on quiz_items (chapter_id, next_due);

create table if not exists attempts (
  id               uuid primary key default gen_random_uuid(),
  quiz_item_id     uuid not null references quiz_items on delete cascade,
  answer_audio_url text,
  transcript       text not null,
  score            int  not null check (score between 0 and 2),
  confidence       real,                     -- Sarvam Prism probability for the score
  feedback         text not null,
  box_before       int  not null,
  overridden       boolean not null default false,
  created_at       timestamptz not null default now()
);
create index if not exists attempts_item on attempts (quiz_item_id, created_at desc);

create table if not exists doubts (
  id               uuid primary key default gen_random_uuid(),
  episode_id       uuid not null references episodes on delete cascade,
  question_text    text not null,
  answer_text      text not null,
  answer_audio_url text,
  created_at       timestamptz not null default now()
);
create index if not exists doubts_episode on doubts (episode_id, created_at);

alter table chapters   enable row level security;
alter table episodes   enable row level security;
alter table lines      enable row level security;
alter table quiz_items enable row level security;
alter table attempts   enable row level security;
alter table doubts     enable row level security;

grant select, insert, update, delete
  on chapters, episodes, lines, quiz_items, attempts, doubts to service_role;

-- Takes the pipeline lease only if nobody else holds it.
create or replace function claim_episode(p_id uuid, p_seconds int)
returns boolean language sql set search_path = public as $$
  with claimed as (
    update episodes set locked_until = now() + make_interval(secs => p_seconds)
    where id = p_id
      and status in ('outlining', 'scripting', 'voicing')
      and (locked_until is null or locked_until < now())
    returning 1
  )
  select exists (select 1 from claimed);
$$;
revoke execute on function claim_episode(uuid, int) from public, anon, authenticated;
grant execute on function claim_episode(uuid, int) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('uploads', 'uploads', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png']),
  ('audio', 'audio', false, 10485760, null)
on conflict (id) do nothing;
