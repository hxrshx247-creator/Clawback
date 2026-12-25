-- Accounts and saved cases (F12). Every table is locked first and opened only as far as the app needs,
-- so one user can never read or change another's rows, even if a check in the app is missed.

create table public.cases (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  schema_version integer not null default 1 check (schema_version = 1),
  title text not null check (char_length(title) between 1 and 120),
  state text not null check (state in (
    'draft', 'checked', 'letter-approved', 'sent', 'replied', 'no-reply', 'escalation-ready', 'closed'
  )),
  pack_id text not null check (char_length(pack_id) between 1 and 40),
  pack_version text not null check (char_length(pack_version) between 1 and 20),
  letter_sent_on date,
  -- Goes up by one with every save. A save that names an old revision is refused.
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cases_by_owner on public.cases (owner_id, updated_at desc);

create table public.case_facts (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  version integer not null check (version > 0),
  facts jsonb not null check (octet_length(facts::text) < 500000),
  confirmed_at timestamptz not null default now(),
  unique (case_id, version),
  unique (case_id, id)
);

create table public.check_reports (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  facts_id uuid not null,
  engine_version text not null check (char_length(engine_version) between 1 and 20),
  report jsonb not null check (octet_length(report::text) < 500000),
  created_at timestamptz not null default now(),
  unique (case_id, id),
  -- The facts must belong to the same case.
  foreign key (case_id, facts_id) references public.case_facts (case_id, id) on delete cascade
);
create index check_reports_by_facts on public.check_reports (case_id, facts_id);

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  report_id uuid not null unique,
  text text not null check (char_length(text) < 50000),
  approved_at timestamptz,
  foreign key (case_id, report_id) references public.check_reports (case_id, id) on delete cascade
);
create index letters_by_case on public.letters (case_id);

create table public.replies (
  case_id uuid not null references public.cases (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  received_on date not null,
  type text not null check (type in (
    'accepted', 'partly-accepted', 'rejected', 'documents-requested', 'no-decision'
  )),
  summary text not null check (char_length(summary) <= 500),
  confirmed_at timestamptz,
  primary key (case_id, id)
);

create table public.action_log (
  case_id uuid not null references public.cases (id) on delete cascade,
  position integer not null check (position between 1 and 5000),
  at timestamptz not null,
  actor text not null check (actor in ('user', 'system')),
  action text not null check (action ~ '^[a-z-]{1,40}$'),
  -- Ids only, never document text.
  affected_ids text[] not null check (
    array_to_string(affected_ids, ',', '?') ~ '^[A-Za-z0-9_,-]*$' and cardinality(affected_ids) <= 500
  ),
  primary key (case_id, position)
);

create table public.reading_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count integer not null check (count between 1 and 10),
  primary key (user_id, day)
);

-- Locks. Nothing is open to a visitor who is not signed in.
alter table public.cases enable row level security;
alter table public.case_facts enable row level security;
alter table public.check_reports enable row level security;
alter table public.letters enable row level security;
alter table public.replies enable row level security;
alter table public.action_log enable row level security;
alter table public.reading_usage enable row level security;

revoke all on public.cases, public.case_facts, public.check_reports, public.letters, public.replies,
  public.action_log, public.reading_usage from public, anon, authenticated;

-- The owner is never named by the app: it is always the signed-in user, and it can never be changed.
grant select, delete on public.cases to authenticated;
grant insert (id, title, state, pack_id, pack_version, letter_sent_on) on public.cases to authenticated;
grant update (title, state, pack_id, pack_version, letter_sent_on) on public.cases to authenticated;
-- Facts, reports and the log can be added to, but never changed.
grant select, insert on public.case_facts, public.check_reports, public.action_log to authenticated;
grant select, insert on public.letters, public.replies to authenticated;
grant delete on public.replies to authenticated;
grant update (text, approved_at) on public.letters to authenticated;
grant update (received_on, type, summary, confirmed_at) on public.replies to authenticated;
grant select on public.reading_usage to authenticated;

create policy "own cases" on public.cases for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "facts of own cases" on public.case_facts for all to authenticated
  using (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())));
create policy "reports of own cases" on public.check_reports for all to authenticated
  using (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())));
create policy "letters of own cases" on public.letters for all to authenticated
  using (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())));
create policy "replies of own cases" on public.replies for all to authenticated
  using (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())));
create policy "log of own cases" on public.action_log for all to authenticated
  using (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid())));
create policy "own reading count" on public.reading_usage for select to authenticated
  using (user_id = (select auth.uid()));

create function public.stamp_case() returns trigger language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end $$;
create trigger stamp_case before update on public.cases
  for each row execute function public.stamp_case();

-- An approval belongs to the exact text that was approved.
create function public.clear_letter_approval() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.text is distinct from old.text and new.approved_at is not distinct from old.approved_at then
    new.approved_at := null;
  end if;
  return new;
end $$;
create trigger clear_letter_approval before update on public.letters
  for each row execute function public.clear_letter_approval();

-- Saves a whole case in one step, so half a case is never stored. It runs with the rights of the
-- signed-in user, so the rules above apply inside it too. Revision 0 means a new case.
create function public.save_case(
  p_id uuid, p_revision integer, p_title text, p_state text, p_pack_id text, p_pack_version text,
  p_letter_sent_on date, p_facts jsonb, p_engine_version text, p_report jsonb,
  p_letter_text text, p_letter_approved_at timestamptz, p_replies jsonb, p_log jsonb
) returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_revision integer;
  v_facts public.case_facts;
  v_report_id uuid;
begin
  if p_revision = 0 then
    insert into public.cases (id, title, state, pack_id, pack_version, letter_sent_on)
      values (p_id, p_title, p_state, p_pack_id, p_pack_version, p_letter_sent_on)
      returning revision into v_revision;
  else
    update public.cases set title = p_title, state = p_state, pack_id = p_pack_id,
      pack_version = p_pack_version, letter_sent_on = p_letter_sent_on
      where id = p_id and revision = p_revision returning revision into v_revision;
    if v_revision is null then
      if exists (select 1 from public.cases where id = p_id) then
        raise exception 'case changed elsewhere' using errcode = 'CB409';
      end if;
      raise exception 'no such case' using errcode = 'CB404';
    end if;
  end if;

  select * into v_facts from public.case_facts where case_id = p_id order by version desc limit 1;
  -- Without a report the case waits for a new check, so an earlier report must not come back.
  if v_facts.id is null or v_facts.facts is distinct from p_facts or (p_report is null
    and exists (select 1 from public.check_reports where facts_id = v_facts.id)) then
    insert into public.case_facts (case_id, version, facts)
      values (p_id, coalesce(v_facts.version, 0) + 1, p_facts) returning * into v_facts;
  end if;

  if p_report is not null then
    select id into v_report_id from public.check_reports
      where case_id = p_id and facts_id = v_facts.id and report = p_report
        and engine_version = p_engine_version
      order by created_at desc limit 1;
    if v_report_id is null then
      insert into public.check_reports (case_id, facts_id, engine_version, report)
        values (p_id, v_facts.id, p_engine_version, p_report) returning id into v_report_id;
    end if;
    if p_letter_text is not null then
      insert into public.letters (case_id, report_id, text, approved_at)
        values (p_id, v_report_id, p_letter_text, p_letter_approved_at)
        on conflict (report_id) do update set text = excluded.text, approved_at = excluded.approved_at;
    else
      -- The user went back to editing, so the stored text is a draft again.
      update public.letters set approved_at = null where report_id = v_report_id;
    end if;
  end if;

  -- Replies are thrown away one by one, or all together when the case starts again. The log keeps
  -- the line that says each one was confirmed.
  delete from public.replies where case_id = p_id
    and id not in (select r ->> 'id' from jsonb_array_elements(p_replies) r);
  insert into public.replies (case_id, id, received_on, type, summary, confirmed_at)
    select p_id, r ->> 'id', (r ->> 'receivedOn')::date, r ->> 'type', r ->> 'summary',
      (r ->> 'confirmedAt')::timestamptz
    from jsonb_array_elements(p_replies) r
    on conflict (case_id, id) do update set received_on = excluded.received_on, type = excluded.type,
      summary = excluded.summary, confirmed_at = excluded.confirmed_at;

  -- Lines already stored are kept as they are. Only new ones are added.
  insert into public.action_log (case_id, position, at, actor, action, affected_ids)
    select p_id, l.position::integer, (l.entry ->> 'at')::timestamptz, l.entry ->> 'actor',
      l.entry ->> 'action', array(select jsonb_array_elements_text(l.entry -> 'affectedIds'))
    from jsonb_array_elements(p_log) with ordinality as l (entry, position)
    on conflict (case_id, position) do nothing;

  return v_revision;
end $$;

-- Times leave the database in one form, in UTC with milliseconds.
create function public.utc_text(p_at timestamptz) returns text language sql immutable
  set search_path = '' as $$
  select to_char(p_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

-- One whole case with its newest facts, and the report and letter that belong to those facts. Gives
-- nothing for a case that is not the user's own.
create function public.open_case(p_id uuid) returns jsonb language sql stable security invoker
  set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'schemaVersion', c.schema_version, 'revision', c.revision, 'title', c.title,
    'state', c.state, 'packId', c.pack_id, 'packVersion', c.pack_version,
    'letterSentOn', c.letter_sent_on, 'facts', f.facts, 'report', r.report,
    'letterText', case when l.approved_at is not null then l.text end,
    'letterApprovedAt', public.utc_text(l.approved_at),
    'letterDraft', case when l.approved_at is null then l.text end,
    'createdAt', public.utc_text(c.created_at), 'updatedAt', public.utc_text(c.updated_at),
    'replies', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'receivedOn', p.received_on, 'type', p.type,
        'summary', p.summary, 'confirmedAt', public.utc_text(p.confirmed_at))
        order by p.received_on, p.confirmed_at nulls last)
      from public.replies p where p.case_id = c.id), '[]'),
    'actionLog', coalesce((
      select jsonb_agg(jsonb_build_object('at', public.utc_text(a.at), 'actor', a.actor,
        'action', a.action, 'affectedIds', to_jsonb(a.affected_ids)) order by a.position)
      from public.action_log a where a.case_id = c.id), '[]'))
  from public.cases c
  join lateral (select * from public.case_facts x where x.case_id = c.id
    order by x.version desc limit 1) f on true
  left join lateral (select * from public.check_reports x where x.case_id = c.id and x.facts_id = f.id
    order by x.created_at desc limit 1) r on true
  left join public.letters l on l.report_id = r.id
  where c.id = p_id
$$;

create function public.list_cases() returns jsonb language sql stable security invoker
  set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'state', c.state,
    'packId', c.pack_id, 'letterSentOn', c.letter_sent_on, 'updatedAt', public.utc_text(c.updated_at),
    'replies', public.open_case(c.id) -> 'replies') order by c.updated_at desc), '[]')
  from public.cases c
$$;

create function public.delete_case(p_id uuid) returns boolean language plpgsql security invoker
  set search_path = '' as $$
begin
  delete from public.cases where id = p_id;
  return found;
end $$;

-- Counts one live reading for the signed-in user and says if it is allowed: 10 a day, in Indian time.
-- It runs with the owner's rights, because users may read their count but never change it.
create function public.take_reading() returns boolean language plpgsql security definer
  set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return false;
  end if;
  insert into public.reading_usage as u (user_id, day, count)
    values (v_user, (now() at time zone 'Asia/Kolkata')::date, 1)
    on conflict (user_id, day) do update set count = u.count + 1 where u.count < 10;
  return found;
end $$;

revoke all on function public.save_case, public.open_case, public.list_cases, public.delete_case,
  public.utc_text, public.take_reading, public.stamp_case,
  public.clear_letter_approval from public, anon, authenticated;
grant execute on function public.save_case, public.open_case, public.list_cases, public.delete_case,
  public.utc_text, public.take_reading to authenticated;
