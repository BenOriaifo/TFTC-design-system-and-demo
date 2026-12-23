create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.competition_settings (
  id integer primary key,
  demo_phase text not null default 'registration',
  voting_frozen boolean not null default false,
  registration_frozen boolean not null default false,
  registration_limit_per_fingerprint integer not null default 3,
  updated_at timestamptz not null default now()
);

insert into public.competition_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.contestants (
  id uuid primary key default gen_random_uuid(),
  contestant_code text unique not null,
  stage_name text not null,
  city text not null,
  state text not null default '',
  category text not null,
  bio text not null default '',
  status text not null default 'approved',
  vote_total integer not null default 0,
  last_vote_at timestamptz,
  owner_user_id uuid,
  access_code_hash text,
  created_at timestamptz not null default now()
);

create table if not exists public.demo_access_codes (
  id uuid primary key default gen_random_uuid(),
  contestant_id uuid not null references public.contestants(id) on delete cascade,
  access_code_hash text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists public.vote_transactions (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  contestant_id uuid references public.contestants(id) on delete set null,
  votes integer not null,
  amount_naira integer not null,
  payment_status text not null,
  fingerprint_hash text,
  created_at timestamptz not null default now()
);

create table if not exists public.demo_profile_changes (
  id uuid primary key default gen_random_uuid(),
  contestant_id uuid not null references public.contestants(id) on delete cascade,
  changed_at timestamptz not null default now()
);

create table if not exists public.contestant_media (
  id uuid primary key default gen_random_uuid(),
  contestant_code text not null,
  title text not null,
  source_url text not null,
  source_kind text not null,
  youtube_id text,
  status text not null default 'pending',
  review_reason text,
  submitted_at timestamptz not null default now()
);

create table if not exists public.demo_registration_limits (
  fingerprint_hash text primary key,
  registration_count integer not null default 0,
  window_started_at timestamptz not null default now()
);

create table if not exists public.demo_vote_limits (
  fingerprint_hash text primary key,
  vote_count integer not null default 0,
  window_started_at timestamptz not null default now()
);

create table if not exists public.demo_activity (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.staff_access_codes (
  access_code_hash text primary key,
  created_at timestamptz not null default now()
);

alter table public.competition_settings enable row level security;
alter table public.contestants enable row level security;
alter table public.demo_access_codes enable row level security;
alter table public.vote_transactions enable row level security;
alter table public.demo_profile_changes enable row level security;
alter table public.contestant_media enable row level security;
alter table public.demo_registration_limits enable row level security;
alter table public.demo_vote_limits enable row level security;
alter table public.demo_activity enable row level security;
alter table public.staff_access_codes enable row level security;

create policy "public read approved contestants"
  on public.contestants for select
  to anon, authenticated
  using (status = 'approved');

create policy "public read settings"
  on public.competition_settings for select
  to anon, authenticated
  using (true);

create policy "public read approved media"
  on public.contestant_media for select
  to anon, authenticated
  using (status = 'approved');

grant select on public.contestants to anon, authenticated;
grant select on public.competition_settings to anon, authenticated;
grant select on public.contestant_media to anon, authenticated;
grant all on public.competition_settings, public.contestants, public.demo_access_codes,
  public.vote_transactions, public.demo_profile_changes, public.contestant_media,
  public.demo_registration_limits, public.demo_vote_limits, public.demo_activity,
  public.staff_access_codes to service_role;

create or replace function public.tftc_demo_registration_room(p_fingerprint text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  settings_row public.competition_settings%rowtype;
  limit_row public.demo_registration_limits%rowtype;
begin
  select * into settings_row from public.competition_settings where id = 1;
  if settings_row.registration_frozen then
    raise exception 'Demo registration is paused';
  end if;
  select * into limit_row from public.demo_registration_limits where fingerprint_hash = p_fingerprint;
  if limit_row.fingerprint_hash is null then
    insert into public.demo_registration_limits (fingerprint_hash) values (p_fingerprint);
    return true;
  end if;
  if limit_row.window_started_at < now() - interval '24 hours' then
    update public.demo_registration_limits
      set registration_count = 0, window_started_at = now()
      where fingerprint_hash = p_fingerprint;
  elsif limit_row.registration_count >= settings_row.registration_limit_per_fingerprint then
    raise exception 'Demo registration limit reached';
  end if;
  return true;
end;
$$;

create or replace function public.register_demo_contestant(
  p_reference text,
  p_access_token text,
  p_name text,
  p_city text,
  p_state text,
  p_category text,
  p_bio text,
  p_fingerprint_hash text,
  p_success boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_ref uuid;
  next_code text;
  contestant_id uuid;
  code_hash text;
begin
  select id into existing_ref from public.vote_transactions where reference = p_reference limit 1;
  if existing_ref is not null then
    raise exception 'Registration reference already used';
  end if;
  if not p_success then
    insert into public.demo_activity(kind, detail) values ('registration_failed', 'Simulated fictional registration failure');
    return jsonb_build_object('status', 'simulated_failure', 'reference', p_reference, 'simulated', true);
  end if;
  if p_name is null or length(trim(p_name)) < 2 or p_city is null or length(trim(p_city)) < 2
     or p_state is null or length(trim(p_state)) < 2 or p_category is null or length(p_category) > 60
     or p_bio is null or length(p_bio) > 280 then
    raise exception 'Invalid sample registration details';
  end if;
  select 'TFTC-' || lpad((coalesce(max(substring(contestant_code from '[0-9]+')::integer), 57) + 1)::text, 4, '0')
    into next_code
    from public.contestants;
  code_hash := encode(extensions.digest(p_access_token, 'sha256'), 'hex');
  insert into public.contestants(contestant_code, stage_name, city, state, category, bio, access_code_hash)
  values(next_code, trim(p_name), trim(p_city), trim(p_state), p_category, trim(p_bio), code_hash)
  returning id into contestant_id;
  insert into public.demo_access_codes(contestant_id, access_code_hash)
  values(contestant_id, code_hash);
  insert into public.vote_transactions(reference, contestant_id, votes, amount_naira, payment_status, fingerprint_hash)
  values(p_reference, contestant_id, 0, 2000, 'simulated_success', p_fingerprint_hash);
  insert into public.demo_activity(kind, detail)
  values('registration', 'Fictional contestant ' || next_code || ' registered');
  update public.demo_registration_limits
    set registration_count = registration_count + 1
    where fingerprint_hash = p_fingerprint_hash;
  return jsonb_build_object('code', next_code, 'status', 'simulated_success', 'reference', p_reference, 'simulated', true);
end;
$$;

create or replace function public.get_demo_contestant_account(p_access_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  code_hash text;
  row public.contestants%rowtype;
begin
  code_hash := encode(extensions.digest(p_access_token, 'sha256'), 'hex');
  select c.* into row
  from public.contestants c
  join public.demo_access_codes d on d.contestant_id = c.id
  where d.access_code_hash = code_hash
  limit 1;
  if row.id is null then
    raise exception 'Invalid or expired demo access code';
  end if;
  return jsonb_build_object(
    'code', row.contestant_code,
    'name', row.stage_name,
    'city', row.city,
    'state', row.state,
    'category', row.category,
    'bio', row.bio,
    'status', row.status,
    'votes', row.vote_total,
    'created_at', row.created_at
  );
end;
$$;

create or replace function public.update_demo_contestant_profile(
  p_access_token text,
  p_name text,
  p_city text,
  p_state text,
  p_category text,
  p_bio text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  code_hash text;
  row public.contestants%rowtype;
  recent_changes integer;
begin
  code_hash := encode(extensions.digest(p_access_token, 'sha256'), 'hex');
  select c.* into row
  from public.contestants c
  join public.demo_access_codes d on d.contestant_id = c.id
  where d.access_code_hash = code_hash
  limit 1;
  if row.id is null then
    raise exception 'Invalid or expired demo access code';
  end if;
  if row.status <> 'approved' then
    raise exception 'Contestant cannot be edited while inactive';
  end if;
  select count(*) into recent_changes
  from public.demo_profile_changes
  where contestant_id = row.id and changed_at >= now() - interval '24 hours';
  if recent_changes >= 20 then
    raise exception 'Demo profile edit limit reached';
  end if;
  if p_name is null or length(trim(p_name)) < 2 or p_city is null or length(trim(p_city)) < 2
     or p_state is null or length(trim(p_state)) < 2 or p_bio is null or length(p_bio) > 280 then
    raise exception 'Invalid fictional profile details';
  end if;
  update public.contestants
    set stage_name = trim(p_name), city = trim(p_city), state = trim(p_state),
        category = p_category, bio = trim(p_bio)
    where id = row.id;
  insert into public.demo_profile_changes(contestant_id) values(row.id);
  return jsonb_build_object('saved', true, 'code', row.contestant_code);
end;
$$;

create or replace function public.record_demo_vote(
  p_reference text,
  p_code text,
  p_votes integer,
  p_fingerprint_hash text,
  p_success boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  settings_row public.competition_settings%rowtype;
  contestant_row public.contestants%rowtype;
  existing public.vote_transactions%rowtype;
  amount integer;
  limit_row public.demo_vote_limits%rowtype;
begin
  select * into existing from public.vote_transactions where reference = p_reference limit 1;
  if existing.id is not null then
    if existing.contestant_id is not null and p_success then
      return jsonb_build_object('status', 'simulated_success', 'replayed', true,
        'votes', existing.votes, 'reference', p_reference);
    end if;
  end if;
  select * into settings_row from public.competition_settings where id = 1;
  if settings_row.demo_phase <> 'voting' or settings_row.voting_frozen then
    raise exception 'Demo voting is closed';
  end if;
  select * into contestant_row from public.contestants where contestant_code = p_code;
  if contestant_row.id is null or contestant_row.status <> 'approved' then
    raise exception 'Contestant is not eligible';
  end if;
  if p_votes not in (1,11,25,70,155,325) then
    raise exception 'Unsupported vote package';
  end if;
  select * into limit_row from public.demo_vote_limits where fingerprint_hash = p_fingerprint_hash;
  if limit_row.fingerprint_hash is null then
    insert into public.demo_vote_limits(fingerprint_hash) values(p_fingerprint_hash);
  elsif limit_row.window_started_at < now() - interval '24 hours' then
    update public.demo_vote_limits set vote_count = 0, window_started_at = now()
    where fingerprint_hash = p_fingerprint_hash;
  elsif limit_row.vote_count >= 100 then
    raise exception 'Demo voting rate limit reached';
  end if;
  amount := case p_votes
    when 1 then 50 when 11 then 500 when 25 then 1000
    when 70 then 2500 when 155 then 5000 when 325 then 10000 else 0 end;
  if p_success then
    update public.contestants
      set vote_total = vote_total + p_votes, last_vote_at = now()
      where id = contestant_row.id;
  end if;
  insert into public.vote_transactions(reference, contestant_id, votes, amount_naira, payment_status, fingerprint_hash)
  values(p_reference, contestant_row.id, p_votes, amount,
         case when p_success then 'simulated_success' else 'simulated_failure' end,
         p_fingerprint_hash);
  update public.demo_vote_limits
    set vote_count = vote_count + 1
    where fingerprint_hash = p_fingerprint_hash;
  return jsonb_build_object(
    'code', p_code,
    'status', case when p_success then 'simulated_success' else 'simulated_failure' end,
    'reference', p_reference,
    'votes', case when p_success then p_votes else 0 end,
    'replayed', false,
    'simulated', true
  );
end;
$$;

create or replace function public.submit_demo_media(p_access_token text, p_title text, p_url text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  code_hash text;
  row public.contestants%rowtype;
  media_count integer;
begin
  code_hash := encode(extensions.digest(p_access_token, 'sha256'), 'hex');
  select c.* into row
  from public.contestants c
  join public.demo_access_codes d on d.contestant_id = c.id
  where d.access_code_hash = code_hash
  limit 1;
  if row.id is null then
    raise exception 'Invalid or expired demo access code';
  end if;
  if row.status <> 'approved' then
    raise exception 'An approved fictional contestant access code is required';
  end if;
  select count(*) into media_count
  from public.contestant_media
  where contestant_code = row.contestant_code;
  if media_count >= 5 then
    raise exception 'This demo supports at most five media submissions';
  end if;
  if p_title is null or length(trim(p_title)) < 3 or p_url is null or length(p_url) > 300 then
    raise exception 'Enter a short title and an allowed external media URL';
  end if;
  if exists(select 1 from public.contestant_media where source_url = p_url) then
    raise exception 'This media URL has already been submitted';
  end if;
  insert into public.contestant_media(contestant_code, title, source_url, source_kind)
  values(row.contestant_code, trim(p_title), p_url, 'youtube');
  return jsonb_build_object('queued', true, 'code', row.contestant_code, 'status', 'pending');
end;
$$;

create or replace function public.list_my_demo_media(p_access_token text)
returns setof public.contestant_media
language sql
security definer
set search_path = public
as $$
  select m.*
  from public.contestant_media m
  join public.demo_access_codes d on d.contestant_id = (
    select c.id from public.contestants c
    where c.contestant_code = m.contestant_code
  )
  where d.access_code_hash = encode(extensions.digest(p_access_token, 'sha256'), 'hex')
  order by m.submitted_at desc;
$$;

create or replace function public.tftc_demo_self_withdraw(p_access_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  row public.contestants%rowtype;
begin
  select c.* into row
  from public.contestants c
  join public.demo_access_codes d on d.contestant_id = c.id
  where d.access_code_hash = encode(extensions.digest(p_access_token, 'sha256'), 'hex')
  limit 1;
  if row.id is null then
    raise exception 'Invalid or expired demo access code';
  end if;
  update public.contestants set status = 'withdrawn' where id = row.id;
  return jsonb_build_object('status', 'withdrawn', 'code', row.contestant_code);
end;
$$;

revoke execute on function public.tftc_demo_registration_room(text) from anon, authenticated, public;
revoke execute on function public.register_demo_contestant(text,text,text,text,text,text,text,text,boolean) from anon, authenticated, public;
revoke execute on function public.get_demo_contestant_account(text) from anon, authenticated, public;
revoke execute on function public.update_demo_contestant_profile(text,text,text,text,text,text) from anon, authenticated, public;
revoke execute on function public.record_demo_vote(text,text,integer,text,boolean) from anon, authenticated, public;
revoke execute on function public.submit_demo_media(text,text,text) from anon, authenticated, public;
revoke execute on function public.list_my_demo_media(text) from anon, authenticated, public;
revoke execute on function public.tftc_demo_self_withdraw(text) from anon, authenticated, public;
grant execute on function public.tftc_demo_registration_room(text) to service_role;
grant execute on function public.register_demo_contestant(text,text,text,text,text,text,text,text,boolean) to service_role;
grant execute on function public.get_demo_contestant_account(text) to service_role;
grant execute on function public.update_demo_contestant_profile(text,text,text,text,text,text) to service_role;
grant execute on function public.record_demo_vote(text,text,integer,text,boolean) to service_role;
grant execute on function public.submit_demo_media(text,text,text) to service_role;
grant execute on function public.list_my_demo_media(text) to service_role;
grant execute on function public.tftc_demo_self_withdraw(text) to service_role;

create or replace function public.tftc_demo_admin(p_access_code text, p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  code_hash text;
  contestant_row public.contestants%rowtype;
  v_contestant_code text;
  status_value text;
  phase_value text;
begin
  code_hash := encode(extensions.digest(p_access_code, 'sha256'), 'hex');
  if not exists(select 1 from public.staff_access_codes where access_code_hash = code_hash) then
    raise exception 'Invalid demo admin access code';
  end if;

  if p_action = 'overview' then
    return jsonb_build_object(
      'settings', (select row_to_json(s) from public.competition_settings s where id = 1),
      'contestants', (select count(*) from public.contestants),
      'approved', (select count(*) from public.contestants where status = 'approved'),
      'successful_transactions', (select count(*) from public.vote_transactions where payment_status = 'simulated_success')
    );
  elsif p_action = 'contestants' then
    return coalesce((select jsonb_agg(row_to_json(c)) from public.contestants c), '[]'::jsonb);
  elsif p_action = 'transactions' then
    return coalesce((select jsonb_agg(row_to_json(t)) from (
      select * from public.vote_transactions order by created_at desc limit 100
    ) t), '[]'::jsonb);
  elsif p_action = 'activity' then
    return coalesce((select jsonb_agg(row_to_json(a)) from (
      select * from public.demo_activity order by created_at desc limit 100
    ) a), '[]'::jsonb);
  elsif p_action = 'registrations' then
    return coalesce((select jsonb_agg(row_to_json(c)) from (
      select * from public.contestants order by created_at desc limit 100
    ) c), '[]'::jsonb);
  elsif p_action = 'reports' then
    return jsonb_build_object(
      'contestants', (select count(*) from public.contestants),
      'transactions', (select count(*) from public.vote_transactions),
      'successful_votes', (select coalesce(sum(votes), 0) from public.vote_transactions where payment_status = 'simulated_success')
    );
  elsif p_action = 'consents' then
    return '[]'::jsonb;
  elsif p_action = 'top20' then
    return coalesce((select jsonb_agg(row_to_json(c)) from (
      select contestant_code, stage_name, vote_total
      from public.contestants
      where status = 'approved'
      order by vote_total desc, last_vote_at asc nulls last, contestant_code asc
      limit 20
    ) c), '[]'::jsonb);
  elsif p_action = 'set_status' then
    v_contestant_code := p_payload->>'code';
    status_value := p_payload->>'status';
    if status_value not in ('approved', 'withdrawn', 'suspended', 'disqualified') then
      raise exception 'Invalid contestant status request';
    end if;
    update public.contestants as c set status = status_value where c.contestant_code = v_contestant_code
    returning * into contestant_row;
    if contestant_row.id is null then
      raise exception 'Contestant not found';
    end if;
    return jsonb_build_object('code', contestant_row.contestant_code, 'status', contestant_row.status);
  elsif p_action = 'set_phase' then
    phase_value := p_payload->>'phase';
    if phase_value not in ('registration', 'voting', 'finale') then
      raise exception 'Invalid demo competition phase';
    end if;
    update public.competition_settings
      set demo_phase = phase_value, updated_at = now()
      where id = 1;
    return jsonb_build_object('phase', phase_value);
  elsif p_action = 'set_frozen' or p_action = 'set_registration_frozen' then
    if p_payload->>'frozen' not in ('true', 'false') then
      raise exception 'Invalid freeze request';
    end if;
    if p_action = 'set_frozen' then
      update public.competition_settings
        set voting_frozen = (p_payload->>'frozen')::boolean, updated_at = now()
        where id = 1;
    else
      update public.competition_settings
        set registration_frozen = (p_payload->>'frozen')::boolean, updated_at = now()
        where id = 1;
    end if;
    return jsonb_build_object('saved', true);
  elsif p_action = 'edit_profile' then
    v_contestant_code := p_payload->>'code';
    update public.contestants as c
      set stage_name = coalesce(p_payload->>'stage_name', stage_name),
          city = coalesce(p_payload->>'city', city),
          state = coalesce(p_payload->>'state', state),
          category = coalesce(p_payload->>'category', category),
          bio = coalesce(p_payload->>'bio', bio)
      where c.contestant_code = v_contestant_code
      returning * into contestant_row;
    if contestant_row.id is null then
      raise exception 'Contestant not found';
    end if;
    return jsonb_build_object('saved', true, 'code', contestant_row.contestant_code);
  end if;

  raise exception 'Unknown admin action';
end;
$$;

create or replace function public.staff_demo_media(
  p_access_code text,
  p_action text,
  p_media_id text default null,
  p_status text default null,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  code_hash text;
  media_row public.contestant_media%rowtype;
begin
  code_hash := encode(extensions.digest(p_access_code, 'sha256'), 'hex');
  if not exists(select 1 from public.staff_access_codes where access_code_hash = code_hash) then
    raise exception 'Invalid demo admin access code';
  end if;
  if p_action = 'list' then
    return coalesce((select jsonb_agg(row_to_json(m)) from (
      select * from public.contestant_media order by submitted_at desc
    ) m), '[]'::jsonb);
  end if;
  if p_status not in ('approved', 'rejected') or coalesce(p_reason, '') = '' then
    raise exception 'A media decision and reason are required';
  end if;
  update public.contestant_media
    set status = p_status, review_reason = p_reason
    where id = p_media_id::uuid and status = 'pending'
    returning * into media_row;
  if media_row.id is null then
    raise exception 'This media item is no longer pending';
  end if;
  return jsonb_build_object('saved', true, 'id', media_row.id, 'status', media_row.status);
end;
$$;

revoke execute on function public.tftc_demo_admin(text,text,jsonb) from anon, authenticated, public;
revoke execute on function public.staff_demo_media(text,text,text,text,text) from anon, authenticated, public;
grant execute on function public.tftc_demo_admin(text,text,jsonb) to service_role;
grant execute on function public.staff_demo_media(text,text,text,text,text) to service_role;

notify pgrst, 'reload schema';
