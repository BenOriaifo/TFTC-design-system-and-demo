create table if not exists public.paystack_registration_payments (
  reference text primary key,
  email text not null,
  amount_kobo integer not null default 200000 check (amount_kobo = 200000),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'pending'
    check (status in ('pending', 'provider_paid', 'registered', 'failed')),
  fingerprint_hash text not null,
  provider_transaction_id bigint,
  contestant_id uuid references public.contestants(id),
  owner_user_id uuid,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  registered_at timestamptz
);

alter table public.paystack_registration_payments enable row level security;
grant all on public.paystack_registration_payments to service_role;

create table if not exists public.contestant_registration_private (
  contestant_id uuid primary key references public.contestants(id) on delete cascade,
  legal_name text not null,
  date_of_birth date not null,
  phone text not null,
  consent_version text not null,
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.contestant_registration_private enable row level security;
grant all on public.contestant_registration_private to service_role;

create or replace function public.init_paystack_registration(
  p_reference text,
  p_email text,
  p_fingerprint_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  settings_row public.competition_settings%rowtype;
  recent_attempts integer;
begin
  select * into settings_row from public.competition_settings where id = 1 for update;
  if settings_row.registration_frozen then
    raise exception 'Registration is paused';
  end if;
  select count(*) into recent_attempts
    from public.paystack_registration_payments
    where fingerprint_hash = p_fingerprint_hash and created_at >= now() - interval '24 hours';
  if recent_attempts >= settings_row.registration_limit_per_fingerprint then
    raise exception 'Registration attempt limit reached';
  end if;
  insert into public.paystack_registration_payments(reference, email, fingerprint_hash)
    values (p_reference, lower(trim(p_email)), p_fingerprint_hash);
  return jsonb_build_object('reference', p_reference, 'status', 'pending');
end;
$$;

create or replace function public.get_paystack_registration_payment(p_reference text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  payment_row public.paystack_registration_payments%rowtype;
  contestant_code text;
begin
  select * into payment_row
    from public.paystack_registration_payments
    where reference = p_reference;
  if payment_row.reference is null then
    raise exception 'Registration payment not found';
  end if;
  if payment_row.contestant_id is not null then
    select c.contestant_code into contestant_code
      from public.contestants c where c.id = payment_row.contestant_id;
  end if;
  return jsonb_build_object(
    'reference', payment_row.reference,
    'email', payment_row.email,
    'amount_kobo', payment_row.amount_kobo,
    'currency', payment_row.currency,
    'status', payment_row.status,
    'code', contestant_code,
    'owner_user_id', payment_row.owner_user_id
  );
end;
$$;

create or replace function public.mark_paystack_registration_paid(
  p_reference text,
  p_email text,
  p_amount_kobo integer,
  p_currency text,
  p_transaction_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  payment_row public.paystack_registration_payments%rowtype;
begin
  select * into payment_row
    from public.paystack_registration_payments
    where reference = p_reference
    for update;
  if payment_row.reference is null
     or lower(payment_row.email) <> lower(p_email)
     or payment_row.amount_kobo <> p_amount_kobo
     or payment_row.currency <> p_currency then
    raise exception 'Verified payment does not match the registration';
  end if;
  if payment_row.status = 'registered' then
    return jsonb_build_object('status', payment_row.status, 'reference', p_reference);
  end if;
  if payment_row.status not in ('pending', 'provider_paid') then
    raise exception 'Registration payment is not available';
  end if;
  update public.paystack_registration_payments
    set status = 'provider_paid',
        provider_transaction_id = coalesce(p_transaction_id, provider_transaction_id),
        paid_at = coalesce(paid_at, now())
    where reference = p_reference;
  return jsonb_build_object('status', 'provider_paid', 'reference', p_reference);
end;
$$;

create or replace function public.register_paystack_test_contestant(
  p_reference text,
  p_owner_user_id uuid,
  p_legal_name text,
  p_date_of_birth date,
  p_phone text,
  p_name text,
  p_city text,
  p_state text,
  p_category text,
  p_bio text,
  p_consent_version text,
  p_fingerprint_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  payment_row public.paystack_registration_payments%rowtype;
  settings_row public.competition_settings%rowtype;
  next_code text;
  new_contestant_id uuid;
  existing_contestant public.contestants%rowtype;
  registered_count integer;
begin
  select * into payment_row
    from public.paystack_registration_payments
    where reference = p_reference
    for update;
  if payment_row.reference is null
     or payment_row.status not in ('provider_paid', 'registered')
     or payment_row.amount_kobo <> 200000
     or payment_row.currency <> 'NGN' then
    raise exception 'A verified Paystack test payment is required';
  end if;
  if payment_row.status = 'registered' then
    if payment_row.owner_user_id is distinct from p_owner_user_id then
      raise exception 'Registration payment is already linked to another account';
    end if;
    select c.* into existing_contestant
      from public.contestants c where c.id = payment_row.contestant_id;
    return jsonb_build_object(
      'code', existing_contestant.contestant_code,
      'status', 'paystack_test_success',
      'reference', p_reference,
      'replayed', true
    );
  end if;
  if not exists (
    select 1 from auth.users
      where id = p_owner_user_id and lower(email) = lower(payment_row.email)
  ) then
    raise exception 'Payment email must match the contestant account';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_owner_user_id::text));
  if exists (select 1 from public.contestants where owner_user_id = p_owner_user_id) then
    raise exception 'This email already owns a contestant account';
  end if;
  if p_legal_name is null or length(trim(p_legal_name)) < 2 or length(p_legal_name) > 120
     or p_date_of_birth is null
     or p_date_of_birth > (current_date - interval '18 years')::date
     or p_date_of_birth < (current_date - interval '110 years')::date
     or p_phone is null or length(trim(p_phone)) < 7 or length(p_phone) > 25
     or p_consent_version is distinct from 'TFTC-2027-v3'
     or p_name is null or length(trim(p_name)) < 2 or length(p_name) > 64
     or p_city is null or length(trim(p_city)) < 2 or length(p_city) > 60
     or p_state is null or length(trim(p_state)) < 2 or length(p_state) > 60
     or p_category is null or p_category not in ('Worship vocalist', 'Gospel songwriter', 'Praise vocalist',
       'Contemporary worship', 'Inspirational vocalist')
     or p_bio is null or length(p_bio) > 280 then
    raise exception 'Invalid registration details';
  end if;
  select * into settings_row from public.competition_settings where id = 1 for update;
  if settings_row.registration_frozen then
    raise exception 'Registration is paused';
  end if;
  select count(*) into registered_count
    from public.paystack_registration_payments where status = 'registered';
  if registered_count >= 2000 then
    raise exception 'Registration capacity has been reached';
  end if;

  perform pg_advisory_xact_lock(hashtext('tftc_registration_code_sequence'));
  select 'TFTC-' || lpad((coalesce(max(substring(contestant_code from '[0-9]+')::integer), 57) + 1)::text, 4, '0')
    into next_code
    from public.contestants;
  insert into public.contestants(
    contestant_code, stage_name, city, state, category, bio, owner_user_id, status
  ) values (
    next_code, trim(p_name), trim(p_city), trim(p_state), p_category, trim(p_bio), p_owner_user_id, 'pending'
  ) returning id into new_contestant_id;
  insert into public.contestant_registration_private(
    contestant_id, legal_name, date_of_birth, phone, consent_version
  ) values (
    new_contestant_id, trim(p_legal_name), p_date_of_birth, trim(p_phone), p_consent_version
  );
  insert into public.vote_transactions(
    reference, contestant_id, votes, amount_naira, payment_status, fingerprint_hash
  ) values (
    p_reference, new_contestant_id, 0, 2000, 'paystack_test_success', p_fingerprint_hash
  );
  insert into public.demo_activity(kind, detail)
    values ('registration', 'Paystack test registration ' || next_code);
  update public.paystack_registration_payments
    set status = 'registered', contestant_id = new_contestant_id,
        owner_user_id = p_owner_user_id, registered_at = now()
    where reference = p_reference;
  return jsonb_build_object(
    'code', next_code,
    'status', 'paystack_test_success',
    'reference', p_reference,
    'replayed', false
  );
end;
$$;

revoke execute on function public.init_paystack_registration(text, text, text) from anon, authenticated, public;
revoke execute on function public.get_paystack_registration_payment(text) from anon, authenticated, public;
revoke execute on function public.mark_paystack_registration_paid(text, text, integer, text, bigint) from anon, authenticated, public;
revoke execute on function public.register_paystack_test_contestant(text, uuid, text, date, text, text, text, text, text, text, text, text) from anon, authenticated, public;
grant execute on function public.init_paystack_registration(text, text, text) to service_role;
grant execute on function public.get_paystack_registration_payment(text) to service_role;
grant execute on function public.mark_paystack_registration_paid(text, text, integer, text, bigint) to service_role;
grant execute on function public.register_paystack_test_contestant(text, uuid, text, date, text, text, text, text, text, text, text, text) to service_role;
