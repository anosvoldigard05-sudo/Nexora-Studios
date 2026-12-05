-- Nexora Studios database setup for Supabase.
-- Run this entire file in Supabase Dashboard > SQL Editor.
-- After creating your account, promote your own user to admin using the SQL
-- statement at the bottom. Do not expose a service_role key in the browser.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'client' check (role in ('client', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  service text not null,
  budget text,
  details text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'completed')),
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists enquiries_client_id_idx on public.enquiries(client_id);
create index if not exists messages_enquiry_id_idx on public.messages(enquiry_id);

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.enquiries enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "Admins can update profiles" on public.profiles;
create policy "Admins can update profiles" on public.profiles
for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Anyone can submit an enquiry" on public.enquiries;
create policy "Anyone can submit an enquiry" on public.enquiries
for insert to anon, authenticated
with check (
  (client_id is null and auth.uid() is null)
  or (client_id = auth.uid())
);

drop policy if exists "Clients and admins can read enquiries" on public.enquiries;
create policy "Clients and admins can read enquiries" on public.enquiries
for select to authenticated
using (client_id = auth.uid() or public.is_admin());

drop policy if exists "Admins can update enquiries" on public.enquiries;
create policy "Admins can update enquiries" on public.enquiries
for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Conversation participants can read messages" on public.messages;
create policy "Conversation participants can read messages" on public.messages
for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.enquiries e
    where e.id = enquiry_id and e.client_id = auth.uid()
  )
);

drop policy if exists "Conversation participants can send messages" on public.messages;
create policy "Conversation participants can send messages" on public.messages
for insert to authenticated
with check (
  sender_id = auth.uid()
  and (
    public.is_admin()
    or exists (
      select 1 from public.enquiries e
      where e.id = enquiry_id and e.client_id = auth.uid()
    )
  )
);

-- IMPORTANT: After you create your own account, find its UUID in
-- Supabase Dashboard > Authentication > Users, then run:
-- update public.profiles set role = 'admin' where id = 'PASTE-YOUR-USER-UUID-HERE';
--
-- Admin role changes should only be performed by the project owner in SQL Editor.
