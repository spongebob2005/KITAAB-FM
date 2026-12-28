-- The name and face a listener picked. Nobody has to: a library works without one.
create table if not exists listeners (
  user_id    uuid primary key,
  name       text not null check (char_length(name) between 1 and 24),
  avatar     text not null,
  created_at timestamptz not null default now()
);

-- Tapes a listener kept from someone else's link. Holds the link and not the episode,
-- so when sharing stops the tape leaves the shelf, and sharing again doesn't bring it back.
create table if not exists kept (
  user_id    uuid not null,
  share_id   uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, share_id)
);

alter table listeners enable row level security;
alter table kept      enable row level security;
grant select, insert, update, delete on listeners, kept to service_role;

-- For the days a listener was here.
create index if not exists usage_user on usage (user_id, created_at desc);
