-- Run this in your Supabase SQL Editor

-- 1. Create Tables (if they don't exist)
create table if not exists food_entries (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  timestamp bigint not null,
  date_str text not null,
  original_input text,
  food_name text not null,
  copper_amount float not null,
  confidence text not null,
  reasoning text,
  is_manual_override boolean default false,
  created_at timestamptz default now()
);

create table if not exists user_settings (
  user_id uuid primary key references auth.users(id),
  daily_limit float default 1.0,
  show_disclaimer boolean default true
);

-- Medications Table
create table if not exists medications (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  name text not null,
  dosage text,
  instructions text,
  wait_minutes_before_food int default 60,
  wait_minutes_after_food int default 120,
  created_at timestamptz default now()
);

-- Medication Logs (History of doses)
create table if not exists medication_logs (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  medication_id uuid references medications(id) on delete set null,
  medication_name text,
  timestamp bigint not null,
  wait_minutes_before_food int not null,
  created_at timestamptz default now()
);

-- 2. Safely Add New Columns
do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'food_entries' and column_name = 'calories') then
    alter table food_entries add column calories float default 0;
  end if;

  if not exists (select 1 from information_schema.columns where table_name = 'user_settings' and column_name = 'calorie_limit') then
    alter table user_settings add column calorie_limit float default 2000.0;
  end if;

  -- New Risk Level Column
  if not exists (select 1 from information_schema.columns where table_name = 'food_entries' and column_name = 'risk_level') then
    alter table food_entries add column risk_level text default 'safe';
  end if;
end $$;

-- 3. Enable Security (RLS)
alter table food_entries enable row level security;
alter table user_settings enable row level security;
alter table medications enable row level security;
alter table medication_logs enable row level security;

-- 4. Reset Policies
drop policy if exists "Users can view their own entries" on food_entries;
drop policy if exists "Users can insert their own entries" on food_entries;
drop policy if exists "Users can update their own entries" on food_entries;
drop policy if exists "Users can delete their own entries" on food_entries;

drop policy if exists "Users can view their own settings" on user_settings;
drop policy if exists "Users can insert/update their own settings" on user_settings;
drop policy if exists "Users can update settings" on user_settings;

drop policy if exists "Users can manage medications" on medications;
drop policy if exists "Users can manage medication logs" on medication_logs;

-- 5. Create Policies
create policy "Users can view their own entries"
  on food_entries for select using (auth.uid() = user_id);

create policy "Users can insert their own entries"
  on food_entries for insert with check (auth.uid() = user_id);

create policy "Users can update their own entries"
  on food_entries for update using (auth.uid() = user_id);

create policy "Users can delete their own entries"
  on food_entries for delete using (auth.uid() = user_id);

create policy "Users can view their own settings"
  on user_settings for select using (auth.uid() = user_id);

create policy "Users can insert/update their own settings"
  on user_settings for insert with check (auth.uid() = user_id);
  
create policy "Users can update settings"
  on user_settings for update using (auth.uid() = user_id);

-- Unified policies for meds
create policy "Users can manage medications"
  on medications for all using (auth.uid() = user_id);

create policy "Users can manage medication logs"
  on medication_logs for all using (auth.uid() = user_id);