begin;

create schema buildstory_private;
revoke all on schema buildstory_private from public, anon, authenticated;
grant usage on schema buildstory_private to authenticated;

create table buildstory_private.stories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null check (length(description) <= 500),
  events jsonb not null check (
    jsonb_typeof(events) = 'array' and octet_length(events::text) <= 196608
  ),
  duration_seconds integer not null default 30 check (duration_seconds = 30),
  created_at timestamptz not null default now()
);

create index stories_owner_idx on buildstory_private.stories(owner_id);
alter table buildstory_private.stories enable row level security;

revoke all on table buildstory_private.stories from public, anon, authenticated;
grant select (id, owner_id), insert (owner_id, title, description, events), delete
  on buildstory_private.stories to authenticated;

create policy stories_owner_select on buildstory_private.stories for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy stories_owner_insert on buildstory_private.stories for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy stories_owner_delete on buildstory_private.stories for delete to authenticated
  using ((select auth.uid()) = owner_id);

create function public.buildstory_publish(p_title text, p_description text, p_events jsonb, p_confirmed boolean)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  story_id uuid;
  event jsonb;
  event_ids text[] := '{}';
begin
  if caller is null then
    raise exception 'Creator authentication required' using errcode = '42501';
  end if;
  if p_confirmed is distinct from true
    or p_title is null or length(btrim(p_title)) not between 1 and 120
    or p_description is null or length(p_description) > 500
    or jsonb_typeof(p_events) is distinct from 'array'
    or octet_length(p_events::text) > 196608
  then
    raise exception 'Invalid story' using errcode = '22023';
  end if;
  if jsonb_array_length(p_events) not between 1 and 12 then
    raise exception 'Invalid event count' using errcode = '22023';
  end if;
  for event in select value from jsonb_array_elements(p_events) loop
    if jsonb_typeof(event) is distinct from 'object' then
      raise exception 'Invalid story event' using errcode = '22023';
    end if;
    if (event - array['id', 'kind', 'title', 'body', 'detail', 'timestamp']) <> '{}'::jsonb
      or jsonb_typeof(event->'id') is distinct from 'string'
      or (event->>'id') !~ '^[a-zA-Z0-9_-]{1,64}$'
      or (event->>'id') = any(event_ids)
      or jsonb_typeof(event->'kind') is distinct from 'string'
      or (event->>'kind') not in ('prompt', 'change', 'code', 'command', 'failure', 'verification', 'completion')
      or jsonb_typeof(event->'title') is distinct from 'string'
      or length(btrim(event->>'title')) not between 1 and 120
      or jsonb_typeof(event->'body') is distinct from 'string'
      or length(event->>'body') > 4000
      or (event ? 'detail' and (jsonb_typeof(event->'detail') is distinct from 'string' or length(event->>'detail') > 8000))
      or (event ? 'timestamp' and (
        jsonb_typeof(event->'timestamp') is distinct from 'string'
        or length(event->>'timestamp') > 40
        or (event->>'timestamp') !~ '^\d{4}-\d{2}-\d{2}T'
      ))
    then
      raise exception 'Invalid story event' using errcode = '22023';
    end if;
    if event ? 'timestamp' then
      perform (event->>'timestamp')::timestamptz;
    end if;
    event_ids := array_append(event_ids, event->>'id');
  end loop;

  insert into buildstory_private.stories(owner_id, title, description, events)
  values (caller, btrim(p_title), p_description, p_events)
  returning id into story_id;
  return story_id;
end;
$$;

-- Table access remains private. This function exposes one story specified by UUID.
create function public.buildstory_get(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', title, 'description', description, 'events', events,
    'duration', duration_seconds, 'createdAt', created_at
  )
  from buildstory_private.stories
  where id = p_id;
$$;

create function public.buildstory_delete(p_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  with removed as (
    delete from buildstory_private.stories
    where id = p_id and owner_id = (select auth.uid())
    returning id
  )
  select exists(select 1 from removed);
$$;

revoke all on function public.buildstory_publish(text, text, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.buildstory_get(uuid) from public, anon, authenticated;
revoke all on function public.buildstory_delete(uuid) from public, anon, authenticated;
grant execute on function public.buildstory_publish(text, text, jsonb, boolean) to authenticated;
grant execute on function public.buildstory_get(uuid) to anon, authenticated;
grant execute on function public.buildstory_delete(uuid) to authenticated;

commit;
