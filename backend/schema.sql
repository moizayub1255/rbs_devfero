-- ============================================================
-- Business Portal — Supabase (PostgreSQL) Schema
-- Run this entire file once in Supabase SQL Editor.
-- Auth is fully custom (bcrypt + JWT) so Supabase Auth is NOT used.
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- USERS (login accounts, roles, permissions)
-- ------------------------------------------------------------
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text unique not null,
  password_hash text not null,
  role text not null default 'employee' check (role in ('admin','manager','employee')),
  department text not null default 'General',
  status text not null default 'active' check (status in ('active','inactive')),
  session_version integer not null default 0,
  permissions jsonb not null default '{
    "dashboard": true, "tasks": true, "objections": true,
    "attendance": true, "leave": true, "payroll": true, "team_chat": true,
    "employees": false, "leads": false, "customers": false, "manage_logins": false
  }'::jsonb,
  avatar_url text,
  last_seen timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Incremented whenever a password is changed or an account is disabled.
-- This invalidates every JWT issued before that change.
alter table users add column if not exists session_version integer not null default 0;

-- ------------------------------------------------------------
-- EMPLOYEES (HR profile — separate from login so a profile can
-- exist before/without a login account)
-- ------------------------------------------------------------
create table if not exists employees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  name text not null,
  designation text,
  role text,
  department text not null default 'General',
  primary_phone text,
  secondary_phone text,
  email text,
  address text,
  cnic_number text,
  joining_date date,
  salary numeric(12,2) default 0,
  bank_name text,
  bank_account_number text,
  account_title text,
  status text not null default 'active' check (status in ('active','onleave','absent','resigned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- ATTENDANCE
-- ------------------------------------------------------------
create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  date date not null default current_date,
  time time not null default current_time,
  check_in_time time,
  check_out_time time,
  status text not null check (status in ('present','late','absent','onleave')),
  deduction_percent numeric(5,2) not null default 0,
  notes text,
  marked_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (employee_id, date)
);

alter table attendance add column if not exists deduction_percent numeric(5,2) not null default 0;
alter table attendance add column if not exists check_in_time time;
alter table attendance add column if not exists check_out_time time;

-- ------------------------------------------------------------
-- LEAVES
-- ------------------------------------------------------------
create table if not exists leaves (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  requested_by uuid references users(id) on delete set null,
  leave_type text not null default 'annual' check (leave_type in ('annual','sick','casual','unpaid','emergency')),
  start_date date not null,
  end_date date not null,
  reason text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now()
);

-- Keep existing databases in sync when the emergency leave option is introduced.
alter table leaves drop constraint if exists leaves_leave_type_check;
alter table leaves add constraint leaves_leave_type_check check (leave_type in ('annual','sick','casual','unpaid','emergency'));

-- ------------------------------------------------------------
-- PAYROLL
-- ------------------------------------------------------------
create table if not exists payroll (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  month text not null, -- payroll month e.g. '2026-07'
  period_start date,
  period_end date,
  transfer_date date,
  base numeric(12,2) not null default 0,
  bonus numeric(12,2) not null default 0,
  commission numeric(12,2) not null default 0,
  commission_month text, -- month when commission was earned, can be paid in next payroll month
  deduction numeric(12,2) not null default 0,
  net_pay numeric(12,2) generated always as (base + bonus + commission - deduction) stored,
  status text not null default 'pending' check (status in ('pending','hold','paid')),
  admin_note text,
  employee_note text,
  created_at timestamptz not null default now(),
  unique (employee_id, month)
);

-- ------------------------------------------------------------
-- LEADS
-- ------------------------------------------------------------
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  business text,
  type text,
  fuel text check (fuel in ('electric_only','gas_only','water_only','elec_and_gas','elec_and_water','elec_gas_and_water')),
  stage text not null default 'new' check (stage in ('new','contacted','quoted','negotiating','lost','no_stage')),
  date date default current_date,
  assigned_to uuid references users(id) on delete set null,
  created_by uuid references users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- CUSTOMERS
-- ------------------------------------------------------------
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  business_name text,
  address text,
  phone text,
  email text,
  account_type text check (account_type in ('commercial','domestic')),
  fuel_type text,
  supplier text,
  assigned_to uuid references users(id) on delete set null,
  lead_created_by uuid references users(id) on delete set null,
  monthly_value numeric(12,2) default 0,
  notes text,
  status text not null default 'active' check (status in ('active','lost')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- TASKS
-- ------------------------------------------------------------
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  description text not null,
  assigned_to uuid references users(id) on delete set null,
  assigned_by uuid references users(id) on delete set null,
  team text,
  due_date date,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  status text not null default 'not_started' check (status in ('not_started','in_progress','completed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- OBJECTIONS
-- ------------------------------------------------------------
create table if not exists objections (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id) on delete set null,
  customer_name text,
  objection text not null,
  type text,
  assigned_to uuid references users(id) on delete set null,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- CHAT — channels (Team Chat) + direct messages
-- ------------------------------------------------------------
create table if not exists chat_channels (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  name text not null,
  departments text[] not null default '{}' -- empty = everyone
);

insert into chat_channels (key, name, departments) values
  ('general', 'General', '{}'),
  ('hr', 'HR', '{HR}'),
  ('sales', 'Sales', '{Sales}'),
  ('objections', 'Objections', '{Objections}'),
  ('management', 'Management', '{Management}')
on conflict (key) do nothing;

create table if not exists chat_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists chat_group_members (
  group_id uuid not null references chat_groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  primary key (group_id, user_id)
);

create table if not exists group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references chat_groups(id) on delete cascade,
  sender_id uuid references users(id) on delete set null,
  content text,
  image_url text,
  file_url text,
  file_name text,
  edited boolean not null default false,
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists group_reads (
  user_id uuid not null references users(id) on delete cascade,
  group_id uuid not null references chat_groups(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, group_id)
);

create table if not exists channel_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references chat_channels(id) on delete cascade,
  sender_id uuid references users(id) on delete set null,
  content text,
  image_url text,
  file_url text,
  file_name text,
  created_at timestamptz not null default now()
);

create table if not exists direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references users(id) on delete set null,
  receiver_id uuid references users(id) on delete set null,
  content text,
  image_url text,
  file_url text,
  file_name text,
  call_event text check (call_event in ('incoming','started','ended','missed')),
  call_type text check (call_type in ('audio','video')),
  call_session_id text,
  status text not null default 'sent' check (status in ('sent','delivered','seen')),
  created_at timestamptz not null default now()
);

alter table direct_messages add column if not exists call_session_id text;
alter table channel_messages add column if not exists file_url text;
alter table channel_messages add column if not exists file_name text;
alter table group_messages add column if not exists file_url text;
alter table group_messages add column if not exists file_name text;
alter table direct_messages add column if not exists file_url text;
alter table direct_messages add column if not exists file_name text;

-- ------------------------------------------------------------
-- NOTIFICATIONS
-- ------------------------------------------------------------
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null,
  title text not null,
  message text,
  related_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Helpful indexes
-- ------------------------------------------------------------
create index if not exists idx_attendance_employee_date on attendance(employee_id, date);
create index if not exists idx_leads_assigned on leads(assigned_to);
create index if not exists idx_customers_assigned on customers(assigned_to);
create index if not exists idx_tasks_assigned on tasks(assigned_to);
create index if not exists idx_dm_pair on direct_messages(sender_id, receiver_id);
create index if not exists idx_notifications_user on notifications(user_id, is_read);

-- Existing databases created before the delete-safe foreign keys above need
-- these constraint updates applied once as well.
alter table chat_groups alter column created_by drop not null;
alter table group_messages alter column sender_id drop not null;
alter table channel_messages alter column sender_id drop not null;
alter table direct_messages alter column sender_id drop not null;
alter table direct_messages alter column receiver_id drop not null;

alter table attendance drop constraint if exists attendance_marked_by_fkey;
alter table attendance add constraint attendance_marked_by_fkey
  foreign key (marked_by) references users(id) on delete set null;
alter table leaves drop constraint if exists leaves_requested_by_fkey;
alter table leaves add constraint leaves_requested_by_fkey
  foreign key (requested_by) references users(id) on delete set null;
alter table leads drop constraint if exists leads_assigned_to_fkey;
alter table leads add constraint leads_assigned_to_fkey
  foreign key (assigned_to) references users(id) on delete set null;
alter table leads drop constraint if exists leads_created_by_fkey;
alter table leads add constraint leads_created_by_fkey
  foreign key (created_by) references users(id) on delete set null;
alter table customers drop constraint if exists customers_assigned_to_fkey;
alter table customers add constraint customers_assigned_to_fkey
  foreign key (assigned_to) references users(id) on delete set null;
alter table customers drop constraint if exists customers_lead_created_by_fkey;
alter table customers add constraint customers_lead_created_by_fkey
  foreign key (lead_created_by) references users(id) on delete set null;
alter table tasks drop constraint if exists tasks_assigned_to_fkey;
alter table tasks add constraint tasks_assigned_to_fkey
  foreign key (assigned_to) references users(id) on delete set null;
alter table tasks drop constraint if exists tasks_assigned_by_fkey;
alter table tasks add constraint tasks_assigned_by_fkey
  foreign key (assigned_by) references users(id) on delete set null;
alter table objections drop constraint if exists objections_assigned_to_fkey;
alter table objections add constraint objections_assigned_to_fkey
  foreign key (assigned_to) references users(id) on delete set null;
alter table chat_groups drop constraint if exists chat_groups_created_by_fkey;
alter table chat_groups add constraint chat_groups_created_by_fkey
  foreign key (created_by) references users(id) on delete set null;
alter table group_messages drop constraint if exists group_messages_sender_id_fkey;
alter table group_messages add constraint group_messages_sender_id_fkey
  foreign key (sender_id) references users(id) on delete set null;
alter table channel_messages drop constraint if exists channel_messages_sender_id_fkey;
alter table channel_messages add constraint channel_messages_sender_id_fkey
  foreign key (sender_id) references users(id) on delete set null;
alter table direct_messages drop constraint if exists direct_messages_sender_id_fkey;
alter table direct_messages add constraint direct_messages_sender_id_fkey
  foreign key (sender_id) references users(id) on delete set null;
alter table direct_messages drop constraint if exists direct_messages_receiver_id_fkey;
alter table direct_messages add constraint direct_messages_receiver_id_fkey
  foreign key (receiver_id) references users(id) on delete set null;

create or replace function delete_user_account(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from users where id = target_user_id;
  if not found then
    raise exception 'User not found';
  end if;
end;
$$;
revoke execute on function delete_user_account(uuid) from public;
grant execute on function delete_user_account(uuid) to service_role;

-- Note: Row Level Security is intentionally left OFF because all
-- access goes through the Express backend using the Supabase
-- SERVICE ROLE key, which bypasses RLS. Never expose the service
-- role key to the frontend.
