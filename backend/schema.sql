
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- BRANCHES (one portal, isolated office data)
-- ------------------------------------------------------------
create table if not exists branches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text not null unique,
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now()
);

insert into branches (name, code) values
  ('Faisalabad', 'fsd'),
  ('Karachi', 'khi')
on conflict (code) do nothing;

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
  status text not null default 'active' check (status in ('active','inactive','terminated')),
  session_version integer not null default 0,
  permissions jsonb not null default '{
    "dashboard": true, "tasks": true, "objections": true,
    "attendance": true, "leave": true, "payroll": true, "team_chat": true,
    "employees": false, "leads": false, "customers": false, "manage_logins": false,
    "mock_evaluations": false
  }'::jsonb,
  avatar_url text,
  last_seen timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Incremented whenever a password is changed or an account is disabled.
-- This invalidates every JWT issued before that change.
alter table users add column if not exists session_version integer not null default 0;
alter table users add column if not exists default_branch_id uuid references branches(id);

create table if not exists user_branch_access (
  user_id uuid not null references users(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, branch_id)
);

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
  status text not null default 'active' check (status in ('active','onleave','absent','resigned','terminated')),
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
  time time default current_time,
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
alter table employees add column if not exists branch_id uuid references branches(id);
alter table attendance add column if not exists branch_id uuid references branches(id);
alter table attendance alter column time drop not null;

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
alter table leaves add column if not exists branch_id uuid references branches(id);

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
alter table payroll add column if not exists branch_id uuid references branches(id);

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
alter table leads add column if not exists branch_id uuid references branches(id);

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
alter table customers add column if not exists branch_id uuid references branches(id);

-- ------------------------------------------------------------
-- SALES RECORDS (management/admin only; portal passwords encrypted by API)
-- ------------------------------------------------------------
create table if not exists sales_records (
  id uuid primary key default gen_random_uuid(),
  customer_name text,
  original_business_name text,
  applied_customer_name text,
  applied_business_name text,
  address text,
  phone text,
  email text,
  portal_password text,
  date_of_birth date,
  applied_home_address text,
  bank_name text,
  account_title text,
  sort_code text,
  account_number text,
  property_type text,
  fuel_type text,
  supplier text,
  supplier_account_number text,
  mpan_mprn text,
  live_date date,
  status text,
  remarks text,
  branch_id uuid references branches(id),
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sales_records_branch_created_idx
  on sales_records (branch_id, created_at desc);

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
  due_time time,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  status text not null default 'not_started' check (status in ('not_started','in_progress','completed')),
  notes text,
  reminder_sent boolean not null default false,
  overdue_notified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table tasks add column if not exists branch_id uuid references branches(id);
alter table tasks add column if not exists due_time time;
alter table tasks add column if not exists reminder_sent boolean not null default false;
alter table tasks add column if not exists overdue_notified boolean not null default false;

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
alter table objections add column if not exists branch_id uuid references branches(id);

-- ------------------------------------------------------------
-- CHAT — channels (Team Chat) + direct messages
-- ------------------------------------------------------------
create table if not exists chat_channels (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  name text not null,
  departments text[] not null default '{}' -- empty = everyone
);
alter table chat_channels add column if not exists branch_id uuid references branches(id);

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
alter table chat_groups add column if not exists branch_id uuid references branches(id);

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
alter table group_messages add column if not exists branch_id uuid references branches(id);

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
alter table channel_messages add column if not exists branch_id uuid references branches(id);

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
alter table direct_messages add column if not exists branch_id uuid references branches(id);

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
alter table notifications add column if not exists branch_id uuid references branches(id);

-- ------------------------------------------------------------
-- MOCK EVALUATIONS (HR/Salman management + Admin final decision)
-- ------------------------------------------------------------
create table if not exists mock_candidates (
  id uuid primary key default gen_random_uuid(),
  sr_number integer,
  date date,
  name text,
  mobile_number text,
  employee_salary_expectation numeric(12,2) default 0,
  hr_communication_skills text check (hr_communication_skills in ('Poor','Average','Good','Excellent')),
  hr_english_fluency text check (hr_english_fluency in ('Poor','Average','Good','Excellent')),
  hr_confidence_professionalism text check (hr_confidence_professionalism in ('Poor','Average','Good','Excellent')),
  hr_listening_understanding text check (hr_listening_understanding in ('Poor','Average','Good','Excellent')),
  hr_salary_suggestion numeric(12,2) default 0,
  hr_suggestion text check (hr_suggestion in ('Reject','Hold','Hire')),
  hr_remarks text,
  personality text check (personality in ('Poor','Average','Good','Excellent')),
  trainer_communication_skills text check (trainer_communication_skills in ('Poor','Average','Good','Excellent')),
  trainer_english_fluency text check (trainer_english_fluency in ('Poor','Average','Good','Excellent')),
  trainer_confidence_professionalism text check (trainer_confidence_professionalism in ('Poor','Average','Good','Excellent')),
  trainer_listening_understanding text check (trainer_listening_understanding in ('Poor','Average','Good','Excellent')),
  sales_attitude text check (sales_attitude in ('Poor','Average','Good','Excellent')),
  punctuality text check (punctuality in ('Poor','Average','Good','Excellent')),
  trainer_product_knowledge text check (trainer_product_knowledge in ('Poor','Average','Good','Excellent')),
  overall_performance text check (overall_performance in ('Poor','Average','Good','Excellent')),
  trainer_suggestion text check (trainer_suggestion in ('Reject','Hold','Hire')),
  trainer_salary_suggestion numeric(12,2) default 0,
  trainer_remarks text,
  opening_introduction text check (opening_introduction in ('Poor','Average','Good','Excellent')),
  communication_skills text check (communication_skills in ('Poor','Average','Good','Excellent')),
  english_fluency text check (english_fluency in ('Poor','Average','Good','Excellent')),
  confidence_professionalism text check (confidence_professionalism in ('Poor','Average','Good','Excellent')),
  listening_understanding text check (listening_understanding in ('Poor','Average','Good','Excellent')),
  sales_pitch text check (sales_pitch in ('Poor','Average','Good','Excellent')),
  customer_handling text check (customer_handling in ('Poor','Average','Good','Excellent')),
  product_knowledge text check (product_knowledge in ('Poor','Average','Good','Excellent')),
  closing_ability text check (closing_ability in ('Poor','Average','Good','Excellent')),
  director_decision text check (director_decision in ('Reject','Hold','Hire')),
  director_salary_suggestion numeric(12,2) default 0,
  director_remarks text,
  final_verdict text check (final_verdict in ('Reject','Hold','Hire')),
  final_suggested_salary numeric(12,2) default 0,
  final_remarks text,
  created_by uuid references users(id) on delete set null,
  branch_id uuid references branches(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table mock_candidates add column if not exists employee_salary_expectation numeric(12,2) default 0;
alter table mock_candidates add column if not exists hr_communication_skills text;
alter table mock_candidates add column if not exists hr_english_fluency text;
alter table mock_candidates add column if not exists hr_confidence_professionalism text;
alter table mock_candidates add column if not exists hr_listening_understanding text;
alter table mock_candidates add column if not exists hr_salary_suggestion numeric(12,2) default 0;
alter table mock_candidates add column if not exists hr_suggestion text;
alter table mock_candidates add column if not exists hr_remarks text;
alter table mock_candidates add column if not exists personality text;
alter table mock_candidates add column if not exists trainer_communication_skills text;
alter table mock_candidates add column if not exists trainer_english_fluency text;
alter table mock_candidates add column if not exists trainer_confidence_professionalism text;
alter table mock_candidates add column if not exists trainer_listening_understanding text;
alter table mock_candidates add column if not exists sales_attitude text;
alter table mock_candidates add column if not exists punctuality text;
alter table mock_candidates add column if not exists trainer_product_knowledge text;
alter table mock_candidates add column if not exists overall_performance text;
alter table mock_candidates add column if not exists trainer_suggestion text;
alter table mock_candidates add column if not exists trainer_salary_suggestion numeric(12,2) default 0;
alter table mock_candidates add column if not exists trainer_remarks text;

create index if not exists idx_mock_candidates_branch on mock_candidates(branch_id);
create index if not exists idx_mock_candidates_created_by on mock_candidates(created_by);

-- Existing records belong to the original Faisalabad office. New records
-- are always assigned by the backend from the authenticated branch context.
update employees set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update attendance set branch_id = (select id from employees where employees.id = attendance.employee_id) where branch_id is null;
update leaves set branch_id = (select id from employees where employees.id = leaves.employee_id) where branch_id is null;
update payroll set branch_id = (select id from employees where employees.id = payroll.employee_id) where branch_id is null;
update leads set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update customers set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update tasks set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update objections set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update chat_groups set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update group_messages set branch_id = (select id from chat_groups where chat_groups.id = group_messages.group_id) where branch_id is null;
update channel_messages set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update direct_messages set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update notifications set branch_id = (select id from branches where code = 'fsd') where branch_id is null;
update users set default_branch_id = (select id from branches where code = 'fsd') where default_branch_id is null;
insert into user_branch_access (user_id, branch_id)
select id, (select id from branches where code = 'fsd') from users
on conflict do nothing;
insert into user_branch_access (user_id, branch_id)
select id, (select id from branches where code = 'khi') from users where role = 'admin'
on conflict do nothing;

-- ------------------------------------------------------------
-- Helpful indexes
-- ------------------------------------------------------------
create index if not exists idx_attendance_employee_date on attendance(employee_id, date);
create index if not exists idx_leads_assigned on leads(assigned_to);
create index if not exists idx_customers_assigned on customers(assigned_to);
create index if not exists idx_tasks_assigned on tasks(assigned_to);
create index if not exists idx_dm_pair on direct_messages(sender_id, receiver_id);
create index if not exists idx_notifications_user on notifications(user_id, is_read);
create index if not exists idx_employees_branch on employees(branch_id);
create index if not exists idx_attendance_branch on attendance(branch_id);
create index if not exists idx_leaves_branch on leaves(branch_id);
create index if not exists idx_payroll_branch on payroll(branch_id);
create index if not exists idx_leads_branch on leads(branch_id);
create index if not exists idx_customers_branch on customers(branch_id);
create index if not exists idx_tasks_branch on tasks(branch_id);
create index if not exists idx_objections_branch on objections(branch_id);
create index if not exists idx_notifications_branch on notifications(branch_id);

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
