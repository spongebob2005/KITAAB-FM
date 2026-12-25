-- One row per request that costs Sarvam credits. Kept apart from the content,
-- so deleting a chapter doesn't hand its allowance back.
create table if not exists usage (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('chapters', 'episodes', 'doubts', 'answers')),
  user_id    uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists usage_recent on usage (kind, created_at);
alter table usage enable row level security;
grant select, insert, delete on usage to service_role;

-- Counts and records in one step, one caller at a time, so a burst can't slip past the limit.
-- Returns 'ok', or whose limit was reached: 'mine' or 'everyone'.
create or replace function spend(p_kind text, p_user uuid, p_mine int, p_everyone int)
returns text language plpgsql set search_path = public as $$
declare
  mine int;
  everyone int;
begin
  perform pg_advisory_xact_lock(hashtext('usage:' || p_kind));
  select count(*) filter (where user_id = p_user), count(*) into mine, everyone
  from usage where kind = p_kind and created_at > now() - interval '1 day';
  if mine >= p_mine then return 'mine'; end if;
  if everyone >= p_everyone then return 'everyone'; end if;
  insert into usage (kind, user_id) values (p_kind, p_user);
  return 'ok';
end;
$$;
revoke execute on function spend(text, uuid, int, int) from public, anon, authenticated;
grant execute on function spend(text, uuid, int, int) to service_role;
