-- Set while a tape can be heard by anyone with its link; empty again when sharing stops.
alter table episodes add column if not exists share_id uuid unique;
