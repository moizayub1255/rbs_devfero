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