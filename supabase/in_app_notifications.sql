-- Nexora Studios notifications
-- Run this AFTER supabase/schema.sql in Supabase Dashboard > SQL Editor.
-- This adds in-app notifications for new enquiries and new conversation messages.
-- It does not send email, SMS, or push notifications.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  enquiry_id uuid references public.enquiries(id) on delete cascade,
  message_id uuid references public.messages(id) on delete cascade,
  notification_type text not null
    check (notification_type in ('new_enquiry', 'new_message')),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;

alter table public.notifications enable row level security;

-- Users can see only notifications addressed to their own account.
drop policy if exists "Users can read own notifications" on public.notifications;
create policy "Users can read own notifications"
  on public.notifications
  for select
  to authenticated
  using (user_id = auth.uid());

-- Users can mark only their own notifications as read.
drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
  on public.notifications
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Notifications are created by trusted database triggers, not directly by browsers.
revoke insert, delete on public.notifications from anon, authenticated;
revoke update on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Create a notification for every admin when a new enquiry is submitted.
create or replace function public.notify_admins_of_new_enquiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (
    user_id,
    enquiry_id,
    notification_type,
    title,
    body
  )
  select
    p.id,
    new.id,
    'new_enquiry',
    'New client enquiry',
    'A new enquiry has been submitted by ' || coalesce(new.name, 'a client') || '.'
  from public.profiles p
  where p.role = 'admin';

  return new;
end;
$$;

drop trigger if exists on_enquiry_created_notify_admins on public.enquiries;
create trigger on_enquiry_created_notify_admins
  after insert on public.enquiries
  for each row
  execute function public.notify_admins_of_new_enquiry();

-- When a message is sent:
-- - notify the client if the sender is an admin;
-- - otherwise notify all admins.
create or replace function public.notify_conversation_participants()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  enquiry_client_id uuid;
  sender_is_admin boolean;
begin
  select e.client_id
    into enquiry_client_id
  from public.enquiries e
  where e.id = new.enquiry_id;

  select exists (
    select 1
    from public.profiles p
    where p.id = new.sender_id
      and p.role = 'admin'
  )
  into sender_is_admin;

  if sender_is_admin then
    if enquiry_client_id is not null
       and enquiry_client_id <> new.sender_id then
      insert into public.notifications (
        user_id,
        enquiry_id,
        message_id,
        notification_type,
        title,
        body
      )
      values (
        enquiry_client_id,
        new.enquiry_id,
        new.id,
        'new_message',
        'New message from Nexora Studios',
        'You have received a new message about your enquiry.'
      );
    end if;
  else
    insert into public.notifications (
      user_id,
      enquiry_id,
      message_id,
      notification_type,
      title,
      body
    )
    select
      p.id,
      new.enquiry_id,
      new.id,
      'new_message',
      'New client message',
      'A client has sent a new message about an enquiry.'
    from public.profiles p
    where p.role = 'admin'
      and p.id <> new.sender_id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_message_created_notify_participants on public.messages;
create trigger on_message_created_notify_participants
  after insert on public.messages
  for each row
  execute function public.notify_conversation_participants();

-- Optional verification:
-- select notification_type, title, created_at, read_at
-- from public.notifications
-- where user_id = auth.uid()
-- order by created_at desc;
