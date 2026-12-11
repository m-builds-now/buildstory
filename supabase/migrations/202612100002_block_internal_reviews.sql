begin;

create function buildstory_private.has_approval_review(p_title text, p_description text, p_events jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1
    from (
      values (p_title), (p_description)
      union all
      select content
      from jsonb_array_elements(
        case when jsonb_typeof(p_events) = 'array' then p_events else '[]'::jsonb end
      ) as events(event)
      cross join lateral (values (event->>'title'), (event->>'body'), (event->>'detail')) as fields(content)
    ) as fields(content)
    where regexp_replace(content, '[[:space:]]+', ' ', 'g')
      ilike '%the following is the codex agent history whose request action you are assessing%'
  );
$$;
revoke all on function buildstory_private.has_approval_review(text, text, jsonb) from public, anon, authenticated;
grant execute on function buildstory_private.has_approval_review(text, text, jsonb) to authenticated;

-- Reuse the original validation and ownership policy inside the unexposed schema.
alter function public.buildstory_publish(text, text, jsonb, boolean) set schema buildstory_private;

create function public.buildstory_publish(p_title text, p_description text, p_events jsonb, p_confirmed boolean)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if buildstory_private.has_approval_review(p_title, p_description, p_events) then
    raise exception 'Internal Codex review content cannot be published' using errcode = '22023';
  end if;
  return buildstory_private.buildstory_publish(p_title, p_description, p_events, p_confirmed);
end;
$$;
revoke all on function public.buildstory_publish(text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.buildstory_publish(text, text, jsonb, boolean) to authenticated;

create or replace function public.buildstory_get(p_id uuid)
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
  where id = p_id
    and not buildstory_private.has_approval_review(title, description, events);
$$;

notify pgrst, 'reload schema';
commit;
