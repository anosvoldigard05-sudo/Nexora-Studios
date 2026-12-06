-- Run this after schema.sql to enable secure enquiry email notifications.
-- This migration stores delivery state only; it does not expose notification tables to clients.

create table if not exists public.enquiry_email_notifications (
  enquiry_id uuid primary key references public.enquiries(id) on delete cascade,
  status text not null check (status in ('processing', 'sent', 'failed')),
  attempt_count integer not null default 1 check (attempt_count >= 1),
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz
);

alter table public.enquiry_email_notifications enable row level security;
revoke all on table public.enquiry_email_notifications from anon, authenticated;
grant all on table public.enquiry_email_notifications to service_role;

create table if not exists public.enquiry_email_rate_limits (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  email_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists enquiry_email_rate_limits_ip_created_idx
  on public.enquiry_email_rate_limits (ip_hash, created_at);
create index if not exists enquiry_email_rate_limits_email_created_idx
  on public.enquiry_email_rate_limits (email_hash, created_at);

alter table public.enquiry_email_rate_limits enable row level security;
revoke all on table public.enquiry_email_rate_limits from anon, authenticated;
grant all on table public.enquiry_email_rate_limits to service_role;

-- All rate-limit inputs are SHA-256 hashes; raw visitor IP/email values are not stored.
create or replace function public.claim_enquiry_email_rate_limit(
  p_ip_hash text,
  p_email_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  ip_count integer;
  email_count integer;
begin
  if p_ip_hash is null or p_email_hash is null
     or length(p_ip_hash) <> 64 or length(p_email_hash) <> 64 then
    return false;
  end if;

  -- Serialize attempts for the same IP and email to avoid race-condition bypasses.
  perform pg_advisory_xact_lock(hashtext('ip:' || p_ip_hash)::bigint);
  perform pg_advisory_xact_lock(hashtext('email:' || p_email_hash)::bigint);

  delete from public.enquiry_email_rate_limits
  where created_at < now() - interval '24 hours';

  select count(*) into ip_count
  from public.enquiry_email_rate_limits
  where ip_hash = p_ip_hash and created_at >= now() - interval '24 hours';

  select count(*) into email_count
  from public.enquiry_email_rate_limits
  where email_hash = p_email_hash and created_at >= now() - interval '24 hours';

  if ip_count >= 5 or email_count >= 3 then
    return false;
  end if;

  insert into public.enquiry_email_rate_limits (ip_hash, email_hash)
  values (p_ip_hash, p_email_hash);

  return true;
end;
$$;

revoke all on function public.claim_enquiry_email_rate_limit(text, text) from public, anon, authenticated;
grant execute on function public.claim_enquiry_email_rate_limit(text, text) to service_role;

-- Atomic idempotency guard: one notification can be sent for an enquiry.
-- A failed/stale attempt can be retried, but a sent or recent processing row cannot.
create or replace function public.claim_enquiry_email_delivery(p_enquiry_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
  current_updated_at timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('delivery:' || p_enquiry_id::text)::bigint);

  select status, updated_at
    into current_status, current_updated_at
  from public.enquiry_email_notifications
  where enquiry_id = p_enquiry_id
  for update;

  if current_status = 'sent' then
    return false;
  end if;

  if current_status = 'processing'
     and current_updated_at > now() - interval '10 minutes' then
    return false;
  end if;

  if current_status is null then
    insert into public.enquiry_email_notifications (enquiry_id, status, attempt_count)
    values (p_enquiry_id, 'processing', 1);
  else
    update public.enquiry_email_notifications
    set status = 'processing',
        attempt_count = attempt_count + 1,
        updated_at = now(),
        last_error = null
    where enquiry_id = p_enquiry_id;
  end if;

  return true;
end;
$$;

revoke all on function public.claim_enquiry_email_delivery(uuid) from public, anon, authenticated;
grant execute on function public.claim_enquiry_email_delivery(uuid) to service_role;

-- Public-safe form submission: return only the newly created enquiry ID.
-- auth.uid() is attached automatically for signed-in clients; guest enquiries stay unlinked.
create or replace function public.create_project_enquiry(
  p_name text,
  p_email text,
  p_service text,
  p_budget text,
  p_details text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  created_id uuid;
  current_user_id uuid := auth.uid();
begin
  if p_name is null or length(trim(p_name)) < 1 or length(trim(p_name)) > 120 then
    raise exception 'Please provide a name between 1 and 120 characters.';
  end if;

  if p_email is null or length(trim(p_email)) > 254
     or trim(p_email) !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+
    raise exception 'Please provide a valid email address.';
  end if;

  if p_service is null or length(trim(p_service)) < 1 or length(trim(p_service)) > 120 then
    raise exception 'Please choose a valid service.';
  end if;

  if p_budget is not null and length(trim(p_budget)) > 100 then
    raise exception 'The budget field is too long.';
  end if;

  if p_details is null or length(trim(p_details)) < 1 or length(p_details) > 5000 then
    raise exception 'Please provide project details of up to 5000 characters.';
  end if;

  insert into public.enquiries (
    client_id, name, email, service, budget, details, status
  )
  values (
    current_user_id,
    trim(p_name),
    lower(trim(p_email)),
    trim(p_service),
    nullif(trim(coalesce(p_budget, '')), ''),
    trim(p_details),
    'new'
  )
  returning id into created_id;

  return created_id;
end;
$$;

revoke all on function public.create_project_enquiry(text, text, text, text, text) from public;
grant execute on function public.create_project_enquiry(text, text, text, text, text) to anon, authenticated;

 then
    raise exception 'Please provide a valid email address.';
  end if;

  if p_service is null or length(trim(p_service)) < 1 or length(trim(p_service)) > 120 then
    raise exception 'Please choose a valid service.';
  end if;

  if p_budget is not null and length(trim(p_budget)) > 100 then
    raise exception 'The budget field is too long.';
  end if;

  if p_details is null or length(trim(p_details)) < 1 or length(p_details) > 5000 then
    raise exception 'Please provide project details of up to 5000 characters.';
  end if;

  insert into public.enquiries (
    client_id, name, email, service, budget, details, status
  )
  values (
    current_user_id,
    trim(p_name),
    lower(trim(p_email)),
    trim(p_service),
    nullif(trim(coalesce(p_budget, '')), ''),
    trim(p_details),
    'new'
  )
  returning id into created_id;

  return created_id;
end;
$$;

revoke all on function public.create_project_enquiry(text, text, text, text, text) from public;
grant execute on function public.create_project_enquiry(text, text, text, text, text) to anon, authenticated;

